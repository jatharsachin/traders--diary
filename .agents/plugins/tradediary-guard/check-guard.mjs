import fs from 'node:fs';

const BLOCKED_PATTERNS = [
  { name: 'DROP TABLE', regex: /\bDROP\s+TABLE\b/i },
  { name: 'DROP COLUMN', regex: /\bDROP\s+COLUMN\b/i },
  { name: 'DELETE FROM', regex: /\bDELETE\s+FROM\b/i },
  { name: 'TRUNCATE', regex: /\bTRUNCATE\b/i },
  { name: 'UPDATE ... SET', regex: /\bUPDATE\s+[\w."`]+\s+SET\b/i },
  { name: 'INSERT INTO', regex: /\bINSERT\s+INTO\b/i },
  { name: 'ALTER COLUMN', regex: /\bALTER\s+COLUMN\b/i },
  { name: 'localStorage.clear', regex: /localStorage\.clear\s*\(/i },
  { name: 'resetToMockData', regex: /\bresetToMockData\b/ },
  { name: 'rm -rf', regex: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f\b|\brm\s+-[a-zA-Z]*f[a-zA-Z]*r\b/i },
  { name: 'git reset --hard', regex: /\bgit\s+reset\s+--hard\b/i },
  { name: 'git push --force', regex: /\bgit\s+push\b[^\n]*(\s--force\b|\s-f\b)/i },
  { name: 'git branch -D', regex: /\bgit\s+branch\s+-D\b/ },
  { name: 'supabase db reset', regex: /\bsupabase\s+db\s+reset\b/i },
];

let raw = '';
try {
  raw = fs.readFileSync(0, 'utf8');
} catch {
  raw = '';
}

let payload = {};
try {
  payload = raw ? JSON.parse(raw) : {};
} catch {
  payload = {};
}

const toolName = payload?.toolCall?.name || '';
const args = payload?.toolCall?.args || {};
const targetText =
  toolName === 'run_command'
    ? String(args.CommandLine || '')
    : JSON.stringify(args);

for (const rule of BLOCKED_PATTERNS) {
  if (rule.regex.test(targetText)) {
    process.stdout.write(
      JSON.stringify({
        decision: 'deny',
        reason: `Blocked by tradediary-guard (${rule.name}) to protect user data and repository history.`,
      })
    );
    process.exit(0);
  }
}

process.stdout.write(JSON.stringify({ decision: 'allow' }));
