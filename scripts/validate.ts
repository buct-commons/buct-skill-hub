import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';

export const categories = { research: '学业科研', campus: '校园办事', intro: '入门指南' } as const;
export type Category = keyof typeof categories;
const licenses = ['CC-BY-4.0', 'CC0-1.0', 'MIT', 'GPL-3.0-only'];
const permissionIds = ['read-only', 'github-pr', 'account-session', 'campus-write'] as const;
export type Permission = typeof permissionIds[number];
export const limits = { bytes: 2 * 1024 * 1024, files: 128, depth: 8, readmeBytes: 16 * 1024 } as const;
const namePattern = /^(?=.{1,64}$)[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const segmentPattern = /^[a-z0-9][a-z0-9._-]{0,79}$/u;
const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u;
export const digest = (bytes: Buffer | string) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
export function check(ok: unknown, message: string): asserts ok { if (!ok) throw new Error(message); }

export const isScriptPath = (path: string) => path.startsWith('scripts/');
const isResourceDirectory = (name: string) => name === 'references' || name === 'scripts';

export function isSkillFilePath(path: string) {
  if (path === 'SKILL.md' || path === 'README.md') return true;
  const [directory, ...segments] = path.split('/');
  return isResourceDirectory(directory) && segments.length > 0 && segments.length <= limits.depth
    && segments.every((part) => segmentPattern.test(part))
    && (isScriptPath(path) || /\.(?:md|txt)$/u.test(segments.at(-1)!));
}

export type Skill = ReturnType<typeof parseSkill>;
const scanRules = [
  ['private key marker', /-----BEGIN (?:OPENSSH |RSA |EC |PGP )?PRIVATE KEY(?: BLOCK)?-----/u],
  ['credential-like token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{45,}|AKIA[0-9A-Z]{16})\b/u],
  ['shell pipeline', /\b(?:curl|wget)\b[^\n]*\|\s*(?:sudo\s+)?(?:ba|z|da)?sh\b/iu],
  ['bidirectional or invisible controls', /[\u200b\u202a-\u202e\u2060\u2066-\u2069\ufeff]/u],
] as const;

function decode(bytes: Buffer, path: string) {
  let source: string;
  try { source = text.decode(bytes); } catch { throw new Error(`${path}: expected UTF-8 text`); }
  check(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(source), `${path}: non-text control byte`);
  for (const [label, pattern] of scanRules) check(!pattern.test(source), `${path}: ${label}; manual review required`);
  return source;
}

export function parseSkill(directory: string) {
  const name = basename(resolve(directory));
  check(namePattern.test(name), 'Skill directory name must be lowercase kebab-case (1–64 chars)');
  check(lstatSync(directory).isDirectory(), `${name}: skill root must be a real directory`);
  const files: { path: string; bytes: Buffer; source: string; executable: boolean }[] = [];
  let totalBytes = 0;
  function walk(relative: string, depth: number) {
    check(depth <= limits.depth, `${name}: nesting exceeds limit`);
    for (const file of readdirSync(join(directory, relative)).sort()) {
      const flat = relative ? `${relative}/${file}` : file;
      check(relative ? segmentPattern.test(file) : isSkillFilePath(file) || isResourceDirectory(file), `${name}: unsupported path ${flat}`);
      const path = join(directory, flat);
      const info = lstatSync(path);
      if (info.isDirectory()) {
        check(relative || isResourceDirectory(flat), `${name}: unexpected directory ${flat}`);
        walk(flat, depth + 1);
      } else {
        check(info.isFile() && isSkillFilePath(flat), `${name}: unsupported file ${flat}`);
        const executable = (info.mode & 0o111) !== 0;
        check(!executable || isScriptPath(flat), `${name}: executable file ${flat}`);
        check(info.size <= limits.bytes - totalBytes && files.length < limits.files, `${name}: size or file count exceeds limit`);
        const bytes = readFileSync(path);
        totalBytes += bytes.length;
        check(totalBytes <= limits.bytes, `${name}: size exceeds limit`);
        files.push({ path: flat, bytes, source: decode(bytes, flat), executable });
      }
    }
  }
  walk('', 0);
  files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const primary = files.find((entry) => entry.path === 'SKILL.md');
  check(primary, `${name}: missing SKILL.md`);
  const readmeFile = files.find((entry) => entry.path === 'README.md');
  let readme: { source: string; bytes: Buffer } | undefined;
  if (readmeFile) {
    check(readmeFile.bytes.length <= limits.readmeBytes, `${name}: README.md exceeds 16 KiB`);
    const lines = readmeFile.source.split(/\r?\n/u);
    const first = lines.find((line) => line.trim().length > 0);
    check(first && /^# \S/u.test(first), `${name}: README.md must start with a level-1 heading`);
    const section = lines.findIndex((line) => /^##\s+\S/u.test(line));
    check(section !== -1, `${name}: README.md needs at least one level-2 section`);
    const intro = lines.slice(lines.indexOf(first) + 1, section).some((line) => /\S/u.test(line) && !/^#/u.test(line.trim()));
    check(intro, `${name}: README.md needs an introduction paragraph after the title`);
    readme = { source: readmeFile.source, bytes: readmeFile.bytes };
  }
  const blocks = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/u.exec(primary.source);
  check(blocks && blocks[1].length <= 16_384 && blocks[2].trim(), `${name}: invalid or missing frontmatter / body`);
  const yaml = parseDocument(blocks[1], { uniqueKeys: true, strict: true });
  check(yaml.errors.length === 0 && yaml.warnings.length === 0, `${name}: invalid YAML frontmatter`);
  const front = yaml.toJS({ mapAsMap: true, maxAliasCount: 0 });
  check(front instanceof Map && [...front.keys()].every((key) => ['name', 'description', 'license', 'compatibility', 'metadata'].includes(key)), `${name}: unsupported frontmatter field`);
  check(front.get('name') === name, `${name}: frontmatter name does not match directory`);
  const clean = (value: unknown, field: string, max: number): string => {
    check(typeof value === 'string' && value === value.trim() && value.length > 0 && value.length <= max && !/[\r\n\t]/u.test(value), `${name}: invalid ${field}`);
    return value;
  };
  const description = clean(front.get('description'), 'description', 1024);
  const license = clean(front.get('license'), 'license', 128);
  check(licenses.includes(license), `${name}: license requires a supported SPDX identifier`);
  check(license !== 'GPL-3.0-only' || files.some((file) => file.path === 'references/license.txt' && file.source.trim()), `${name}: include the GPL-3.0-only license in references/license.txt`);
  const compatibility = front.has('compatibility') ? clean(front.get('compatibility'), 'compatibility', 500) : null;
  const metadata = front.get('metadata');
  const keys = ['category', 'permissions', 'maintainer', 'version', 'provenance', 'title', 'aliases', 'example'];
  check(metadata instanceof Map && [...metadata.entries()].every(([key, value]) => typeof key === 'string' && keys.includes(key) && typeof value === 'string'), `${name}: metadata must contain supported string fields`);
  const category = clean(metadata.get('category'), 'category', 24) as Category;
  check(Object.hasOwn(categories, category), `${name}: unknown category`);
  const permissions = clean(metadata.get('permissions'), 'permissions', 32) as Permission;
  check(permissionIds.includes(permissions), `${name}: unsupported permissions disclosure`);
  const version = clean(metadata.get('version'), 'version', 32);
  check(semver.test(version), `${name}: version must be stable semver (X.Y.Z)`);
  const title = metadata.has('title') ? clean(metadata.get('title'), 'title', 80) : name;
  const aliases = metadata.has('aliases') ? clean(metadata.get('aliases'), 'aliases', 150).split(/[、,]/u).map((x) => x.trim()).filter(Boolean) : [];
  const example = metadata.has('example') ? clean(metadata.get('example'), 'example', 240) : '';
  const maintainer = clean(metadata.get('maintainer'), 'maintainer', 100);
  const provenance = clean(metadata.get('provenance'), 'provenance', 512);
  // Keep old review digests intact, but bind an executable bit to every executable script.
  const contentDigest = digest(JSON.stringify(files.map(({ path, bytes, executable }) => executable ? [path, digest(bytes), '100755'] : [path, digest(bytes)])));
  return { name, title, description, license, compatibility, category, permissions, version, aliases, example, maintainer, provenance, contentDigest, body: blocks[2], primary, readme, files };
}

export function readSkills(root: string) {
  check(lstatSync(root).isDirectory(), 'Skills root must be a real directory');
  return readdirSync(root).sort().map((name) => parseSkill(join(root, name)));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [flag, arg, ...extra] = process.argv.slice(2);
    check(extra.length === 0 && (!flag || Boolean(arg) && (flag === '--skill' || flag === '--root')), 'Usage: npm run validate -- [--skill path | --root path]');
    const items = flag === '--skill' ? [parseSkill(arg)] : readSkills(arg ?? 'skills');
    for (const skill of items) console.log(`${skill.name}@${skill.version}  ${skill.contentDigest}`);
  } catch (error) { console.error((error as Error).message); process.exitCode = 1; }
}
