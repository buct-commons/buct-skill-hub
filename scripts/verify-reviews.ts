import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { check, readSkills } from './validate.ts';
import { readReviews, readRevocations } from './build-registry.ts';
import { exportSkill } from './check-pr.ts';
import { projectConfig } from './project.ts';

const repo = process.env.GITHUB_REPOSITORY;
const token = process.env.GITHUB_TOKEN;
const project = projectConfig(JSON.parse(readFileSync('release/project.json', 'utf8')));
check(repo && project.repository?.toLowerCase() === repo.toLowerCase() && token, 'Set trusted project repository; CI needs a scoped GitHub token');
check(project.origin && project.contributorRef, 'Provide the verified HTTPS origin and pinned contributor tooling before a production candidate');
const reviews = readReviews('release/reviews.json');
const revoked = readRevocations('release/revocations.json');
const eligible = readSkills('skills').flatMap((skill) => {
  const review = reviews.find((row) => row.name === skill.name && row.version === skill.version);
  return review && !revoked.some((row) => row.name === skill.name && row.version === skill.version) ? [{ skill, review }] : [];
});
check(eligible.length > 0 || reviews.some((review) => revoked.some((row) => row.name === review.name && row.version === review.version)), 'No eligible reviewed content or approved withdrawal');
const request = async (path: string) => {
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  check(response.ok, `GitHub review request failed (${response.status})`);
  return { body: await response.json(), more: (response.headers.get('link') ?? '').includes('rel="next"') };
};
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const sha = /^[0-9a-f]{40}$/u;
for (const { skill, review } of eligible) {
  const key = `${skill.name}@${skill.version}`;
  check(skill.contentDigest === review.contentDigest, `${key}: recorded content differs`);
  if (review.approval) {
    console.log(`${key}: maintainer self-review recorded (not independently verified by GitHub)`);
    continue;
  }
  const pull = review.pullRequest;
  check(typeof pull === 'string', `${key}: missing GitHub pull request review`);
  const [owner, name, , id] = new URL(pull).pathname.slice(1).split('/');
  check(`${owner}/${name}`.toLowerCase() === repo.toLowerCase(), `${key}: review must be from the upstream repository`);
  const { body: pr } = await request(`pulls/${id}`);
  check(pr.merged && pr.base?.ref === 'main' && sha.test(pr.head?.sha) && sha.test(pr.merge_commit_sha), `${key}: no verified merged PR into main`);
  git('merge-base', '--is-ancestor', pr.merge_commit_sha, 'HEAD');
  const approvers = new Map<string, { submitted_at: string; state: string; commit_id: string; author_association: string }>();
  for (let page = 1; page <= 10; page++) {
    const { body, more } = await request(`pulls/${id}/reviews?per_page=100&page=${page}`);
    check(Array.isArray(body), `${key}: review list response invalid`);
    for (const row of body) if (row.user?.login && ['APPROVED', 'DISMISSED', 'CHANGES_REQUESTED'].includes(row.state)) approvers.set(row.user.login, row);
    if (!more) break;
    check(page < 10, `${key}: review history exceeds audit limit`);
  }
  const hasWriteAccess = async (login: string) => {
    const response = await fetch(`https://api.github.com/repos/${repo}/collaborators/${login}/permission`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    // Private organization membership can surface as CONTRIBUTOR to the Actions token; confirm current repository access instead.
    if (response.status === 404) return false;
    check(response.ok, `${key}: GitHub permission request failed (${response.status})`);
    const { permission } = await response.json();
    return permission === 'admin' || permission === 'write';
  };
  let approved = false;
  for (const [login, row] of approvers) {
    if (login === pr.user?.login || row.commit_id !== pr.head.sha || row.state !== 'APPROVED' || row.submitted_at !== review.reviewedAt) continue;
    if (['OWNER', 'MEMBER', 'COLLABORATOR'].includes(row.author_association) || await hasWriteAccess(login)) { approved = true; break; }
  }
  check(approved, `${key}: no current non-author approval on the reviewed commit and timestamp`);
  git('fetch', '--no-tags', 'origin', `refs/pull/${id}/head`);
  check(git('rev-parse', 'FETCH_HEAD') === pr.head.sha, `${key}: PR head changed`);
  const scratch = mkdtempSync(join(tmpdir(), 'buct-review-check-'));
  try { check(exportSkill(pr.head.sha, skill.name, scratch)?.contentDigest === skill.contentDigest, `${key}: released files differ from reviewed files`); }
  finally { rmSync(scratch, { recursive: true, force: true }); }
  console.log(`${key}: reviewed bytes verified`);
}
