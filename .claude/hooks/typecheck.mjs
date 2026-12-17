import { execSync } from 'node:child_process';

try {
  execSync('npm run typecheck', { stdio: 'pipe' });
} catch (err) {
  process.stderr.write(`Type check failed. Fix these before finishing:\n${err.stdout}${err.stderr}`);
  process.exit(2);
}
