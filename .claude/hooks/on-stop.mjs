// .claude/hooks/on-stop.mjs: when Claude tries to finish, run the check. Fail = go back and fix, three tries at most.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let session = 'local';
try { session = JSON.parse(readFileSync(0, 'utf8')).session_id || session; } catch {}
const counter = join(tmpdir(), `check-tries-${session.replace(/[^\w-]/g, '')}`);
const run = spawnSync(process.execPath, ['scripts/check.mjs', ...process.argv.slice(2)],
  { cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd(), encoding: 'utf8', timeout: 120000 });

if (run.status === 0) { rmSync(counter, { force: true }); process.exit(0); }
const tries = (existsSync(counter) ? Number(readFileSync(counter, 'utf8')) : 0) + 1;
if (tries > 3) {
  rmSync(counter, { force: true });
  console.log(JSON.stringify({ systemMessage: 'NOT VERIFIED: the check still fails after three tries.' }));
  process.exit(0);
}
writeFileSync(counter, String(tries));
console.error(`Check failed (try ${tries} of 3). Fix the cause. Do not edit the check. If it is wrong, say so.\n${(run.stderr || run.error?.message || '').slice(-6000)}`);
console.log('Check failed');
process.exit(2);
