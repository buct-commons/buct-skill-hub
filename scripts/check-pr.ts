import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { check, isScriptPath, isSkillFilePath, limits, parseSkill } from './validate.ts';

const rev = /^[0-9a-f]{40}$/u;
const skillPath = /^skills\/((?=.{1,64}\/)[a-z0-9]+(?:-[a-z0-9]+)*)\/(.+)$/u;
const matchSkillFile = (path: string) => {
  const match = skillPath.exec(path);
  return match && isSkillFilePath(match[2]) ? match : null;
};
const git = (...args: string[]) => execFileSync('git', args, { maxBuffer: limits.bytes + 1024 * 1024 });
const entries = (sha: string, prefix: string) => git('ls-tree', '-r', '-l', '-z', sha, '--', prefix).toString('utf8').split('\0').filter(Boolean);

export function exportSkill(sha: string, name: string, target: string) {
  check(rev.test(sha), 'Invalid source SHA');
  const prefix = `skills/${name}/`;
  check(matchSkillFile(`${prefix}SKILL.md`)?.[1] === name, 'Invalid skill name');
  const records = entries(sha, prefix);
  if (!records.length) return null;
  let bytesUsed = 0;
  check(records.length <= limits.files, 'Skill exceeds file count');
  for (const record of records) {
    const match = /^(\d+ blob [0-9a-f]{40}) +([0-9]+)\t([^\t\n\r]+)$/u.exec(record);
    check(match, 'Unsupported Git tree entry');
    const [mode, , blob] = match[1].split(' ');
    const size = Number(match[2]), path = match[3];
    const member = matchSkillFile(path);
    check(member?.[1] === name && (mode === '100644' || mode === '100755' && isScriptPath(member[2])), 'Unsupported submission file or permission');
    check(size <= limits.bytes - bytesUsed, 'Skill exceeds byte limit');
    const bytes = git('cat-file', 'blob', blob);
    check(bytes.length === size, 'Git tree byte count mismatch');
    bytesUsed += size;
    const file = join(target, name, path.slice(prefix.length));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes, { flag: 'wx' });
    if (mode === '100755') chmodSync(file, 0o755);
  }
  return parseSkill(join(target, name));
}

export function checkPR(base: string, head: string) {
  check(rev.test(base) && rev.test(head), 'Base and head must both be exact commit SHAs');
  const paths = git('diff', '--no-ext-diff', '--name-only', '--no-renames', '-z', `${base}...${head}`, '--').toString('utf8').split('\0').filter(Boolean);
  check(paths.length > 0, 'No changed paths');
  const content = paths.filter((path) => path.startsWith('skills/'));
  if (!content.length) return { scope: 'maintainer' as const };
  check(content.length === paths.length, 'Submit a Skill separately from tooling and governance changes');
  // Audit the actual proposed tree only when it contains the current base tree.
  const ancestry = spawnSync('git', ['merge-base', '--is-ancestor', base, head]);
  check(ancestry.status === 0, 'Update the contribution branch from the current upstream main before review');
  const matches = content.map(matchSkillFile);
  check(matches.every(Boolean) && new Set(matches.map((match) => match?.[1])).size === 1, 'A contribution must use the allowed files of exactly one Skill');
  const name = matches[0]![1];
  const scratch = mkdtempSync(join(tmpdir(), 'buct-pr-audit-'));
  try {
    const candidate = exportSkill(head, name, join(scratch, 'candidate'));
    check(candidate, 'Skill removal requires a maintainer revocation, not a content PR');
    const previous = exportSkill(base, name, join(scratch, 'base'));
    if (previous) {
      const parts = (version: string) => version.split('.').map((part) => BigInt(part));
      const a = parts(candidate.version), b = parts(previous.version);
      const index = a.findIndex((value, i) => value !== b[i]);
      check(index !== -1 && a[index] > b[index], 'Existing Skills must bump their version');
    }
    return { scope: 'skill' as const, name, version: candidate.version, contentDigest: candidate.contentDigest };
  } finally { rmSync(scratch, { recursive: true, force: true }); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const report = checkPR(process.argv[2], process.argv[3]);
    if (report.scope === 'maintainer') console.log('Maintainer-only change: separate CODEOWNERS review and local tests required.');
    else console.log(`${report.name}@${report.version}  ${report.contentDigest}`);
  } catch (error) { console.error((error as Error).message); process.exitCode = 1; }
}
