import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { schema } from './build-registry.ts';
import { check, digest } from './validate.ts';

const dist = 'dist';
const preview = process.argv[2] !== '--release';
const index = JSON.parse(readFileSync(join(dist, '.well-known/agent-skills/index.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(dist, 'release-manifest.json'), 'utf8'));
const searchIndex = JSON.parse(readFileSync(join(dist, '.well-known/agent-skills/search-index.json'), 'utf8'));
const robots = readFileSync(join(dist, 'robots.txt'), 'utf8');
const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const llms = readFileSync(join(dist, 'llms.txt'), 'utf8');
check(index.$schema === schema && Array.isArray(index.skills) && (index.skills.length > 0 || !preview && manifest.withdrawnReviewed > 0), 'Discovery index invalid');
check(manifest.mode === (preview ? 'preview' : 'release') && index.skills.length === manifest.skills.length, 'Unexpected release state');
check(searchIndex.version === 1 && Array.isArray(searchIndex.skills) && searchIndex.skills.length === manifest.skills.length, 'Search index invalid');
check(robots.includes(preview ? 'Disallow: /' : 'Sitemap: '), 'robots.txt does not match publication mode');
check(sitemap.startsWith('<?xml') && sitemap.trimEnd().endsWith('</urlset>'), 'sitemap.xml invalid');
const sitemapPaths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gu)].map(([, url]) => new URL(url).pathname);
const expectedPaths = new Set(['/', '/guide/', '/contribute/', '/about/', ...manifest.skills.map(({ name }: { name: string }) => `/skills/${name}/`)]);
check(sitemapPaths.length === expectedPaths.size && sitemapPaths.every((path) => expectedPaths.delete(path)), 'Sitemap routes do not match the catalog');
check(llms.includes('/.well-known/agent-skills/index.json') && llms.includes('/.well-known/agent-skills/search-index.json'), 'llms.txt invalid');
const allowed = /^\/artifacts\/[a-z0-9-]+\/sha256-[0-9a-f]{64}\/(?:SKILL\.md|[a-z0-9-]+\.zip)$/u;
for (const [i, skill] of manifest.skills.entries()) {
  check(index.skills[i].name === skill.name && index.skills[i].digest === skill.discovery.digest && index.skills[i].url === skill.discovery.url, 'Index does not match release manifest');
  check(searchIndex.skills[i].name === skill.name && searchIndex.skills[i].url === `/skills/${skill.name}/` && (searchIndex.skills[i].readme === null || typeof searchIndex.skills[i].readme === 'string'), 'Search index does not match release manifest');
  if (!preview) check(skill.review && manifest.commit, 'Release is missing review evidence');
  for (const asset of [skill.discovery, skill.downloadZip]) {
    check(allowed.test(asset.url), 'Unexpected artifact path');
    const bytes = readFileSync(join(dist, asset.url));
    check(digest(bytes) === asset.digest && asset.url.includes(asset.digest.replace(':', '-')), 'Artifact digest mismatch');
  }
  check(lstatSync(join(dist, 'skills', skill.name, 'index.html')).isFile(), 'Skill page missing');
}
for (const asset of manifest.retained) {
  check(!preview && allowed.test(asset.url), 'Invalid retained package');
  const bytes = readFileSync(join(dist, asset.url));
  check(digest(bytes) === asset.digest && asset.url.includes(asset.digest.replace(':', '-')), 'Retained package digest mismatch');
}
const indexPage = readFileSync(join(dist, 'index.html'), 'utf8');
check(indexPage.includes('noindex, nofollow') === preview, 'Page and registry disagree on publication mode');
console.log(`${manifest.mode}: verified ${index.skills.length} detail routes and every artifact digest`);
