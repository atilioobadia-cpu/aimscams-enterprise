import { execFileSync } from 'node:child_process';

const projects = process.argv.slice(2);
if (projects.length === 0) {
  console.error('usage: node scripts/check-nuget-advisories.mjs <project.csproj> [project.csproj ...]');
  process.exit(2);
}

const dotnet = process.env.DOTNET ?? 'dotnet';
let failed = false;

for (const project of projects) {
  let output;
  try {
    output = execFileSync(
      dotnet,
      ['list', project, 'package', '--vulnerable', '--include-transitive'],
      { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    );
  } catch (error) {
    failed = true;
    console.log(`project=${project} advisory_check=ERROR`);
    console.log(String(error.stdout ?? '').trim());
    console.log(String(error.stderr ?? '').trim());
    continue;
  }

  const hasVulnerabilities = /vulnerable\s+(?:NuGet\s+)?package/i.test(output) &&
    !/no vulnerable packages/i.test(output);
  const hasSeverityRow = /\b(?:Low|Moderate|High|Critical)\b.*\b(?:Low|Moderate|High|Critical)?\b/i.test(output) &&
    !/no vulnerable packages/i.test(output);
  const ok = /no vulnerable packages/i.test(output) && !hasVulnerabilities && !hasSeverityRow;

  console.log(`project=${project} advisory_check=${ok ? 'PASS' : 'FAIL'}`);
  console.log(output.trim());
  if (!ok) failed = true;
}

process.exitCode = failed ? 1 : 0;
