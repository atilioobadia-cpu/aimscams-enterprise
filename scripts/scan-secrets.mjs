import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const patterns = [
  ['private-key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----/],
  ['aws-access-key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['github-token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['slack-token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ['google-api-key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['jwt', /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/],
];

const assignment =
  /\b(?:api[_-]?key|secret|token|password|passwd|pwd)\s*[:=]\s*['"]([^'"\n]{8,})['"]/gi;
const placeholders =
  /(synthetic|example|placeholder|sample|dummy|test|demo|changeme|change_me|your[_-]?|redacted|password\s*$)/i;

const binaryExtension =
  /\.(?:png|jpe?g|gif|bmp|ico|webp|avif|pdf|zip|gz|tgz|xz|7z|woff2?|ttf|otf|eot|mp4|webm|mp3|wav|db|sqlite3?)$/i;

const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

const findings = [];
let scanned = 0;

for (const file of files) {
  if (binaryExtension.test(file)) continue;
  let content;
  try {
    content = readFileSync(file, { encoding: 'utf8' });
  } catch {
    continue;
  }
  if (content.includes('\0')) continue;
  scanned += 1;

  const lines = content.split(/\r?\n/);
  lines.forEach((line, index) => {
    for (const [name, pattern] of patterns) {
      if (pattern.test(line)) {
        findings.push({ file, line: index + 1, pattern: name });
      }
    }
    const isTestFixture = /(^|\/)(backend\.tests|tests|tools)\//.test(file);
    if (!isTestFixture) {
      for (const match of line.matchAll(assignment)) {
        if (!placeholders.test(match[1])) {
          findings.push({ file, line: index + 1, pattern: 'credential-assignment' });
        }
      }
    }
  });
}

console.log(`scanned_tracked_text_files=${scanned}`);
console.log(`secret_pattern_findings=${findings.length}`);
for (const finding of findings) {
  console.log(`${finding.file}:${finding.line}:${finding.pattern}`);
}
process.exitCode = findings.length === 0 ? 0 : 1;
