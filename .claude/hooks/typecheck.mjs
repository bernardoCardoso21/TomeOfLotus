import { execSync } from 'node:child_process';

// Noodle agents run `npm run check` themselves; the scheduler runs in the root
// checkout and would try to repair a failing type check there.
if (process.env.NOODLE_SESSION_ID) {
  process.exit(0);
}

try {
  execSync('npm run typecheck', { stdio: 'pipe' });
} catch (err) {
  process.stderr.write(`Type check failed. Fix these before finishing:\n${err.stdout}${err.stderr}`);
  process.exit(2);
}
