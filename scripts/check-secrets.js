#!/usr/bin/env node
/**
 * Fails if a real .env file (anything other than .env.example) is tracked
 * by git or staged for commit. Run before pushing: npm run check:secrets
 */
const { execSync } = require('child_process');

const isRealEnv = (f) => /(^|\/)\.env(\..+)?$/.test(f) && !f.endsWith('.env.example');
let bad = [];
try {
  const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
  const staged = execSync('git diff --cached --name-only', { encoding: 'utf8' }).split('\n').filter(Boolean);
  bad = [...new Set([...tracked, ...staged].filter(isRealEnv))];
} catch {
  console.error('check-secrets: not a git repository (run from the project root).');
  process.exit(1);
}
if (bad.length) {
  console.error('❌ Secret file(s) tracked/staged — remove them before pushing:');
  bad.forEach((f) => console.error(`   ${f}`));
  console.error('   Fix: git rm --cached <file>  (and rotate any secret it contained)');
  process.exit(1);
}
console.log('✅ No .env files tracked or staged. Safe to push.');
