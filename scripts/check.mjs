// scripts/check.mjs: the one check that decides "done". Run: node scripts/check.mjs [siteFolder]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

const root = process.argv[2] || '.';
const skip = new Set(['.git', '.github', '.claude', 'node_modules', 'scripts']);
const walk = (d) => readdirSync(d).flatMap((n) => {
  if (skip.has(n)) return [];
  const p = join(d, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});
const problems = [];
const exists = (t) => [t, `${t}.html`, join(t, 'index.html')].some((p) => existsSync(p) && statSync(p).isFile());
const pages = walk(root).filter((f) => f.endsWith('.html'));
if (!pages.length) problems.push(`no pages found in ${root}`);

for (const f of pages) {
  const html = readFileSync(f, 'utf8');
  const at = relative(root, f);
  if (!/<title>[^<]+<\/title>/i.test(html)) problems.push(`${at}: missing <title>`);
  for (const [, link] of html.matchAll(/(?:href|src|poster)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|tel:|sms:|data:|javascript:|#|\/\/)/i.test(link)) continue;
    const path = decodeURI(link.split(/[?#]/)[0]);
    if (!path || path.startsWith('/api/')) continue;
    const target = path.startsWith('/') ? join(root, path) : join(dirname(f), path);
    if (!exists(target)) problems.push(`${at}: broken link ${link}`);
  }
  for (const [, json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(json); } catch (e) { problems.push(`${at}: invalid structured data (${e.message})`); }
  }
}
const map = join(root, 'sitemap.xml');
if (existsSync(map)) for (const [, u] of readFileSync(map, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)) {
  if (!exists(join(root, new URL(u).pathname))) problems.push(`sitemap.xml: no page for ${u}`);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`OK: ${pages.length} pages, links, structured data and sitemap`);
