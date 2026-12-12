# Project rules

These are the initial development rules. Changes that weaken a rule or remove a
check require explicit review and a documented reason. The project is a
foundation, not a production-ready financial system.

## Safety and correctness

- Do not change the original repository, database, Git history or MFA bypass.
- Use synthetic data and isolated enterprise databases for development and tests.
- Do not invent financial, regulatory, rounding or authorization rules. Record
  unresolved decisions and obtain approval before implementing affected behavior.
- Represent money in integer minor units; serialize values safely across system
  boundaries. Reconcile rounding before calculating monetary results.
- Do not commit credentials, real customer information or private audit evidence.
- Do not deploy to production or perform data cutover without explicit approval.
- Do not skip, delete or weaken tests, silence checks, or add unfinished stubs to
  make a check pass.

## Automated gates

| Check | Command | Required result |
| --- | --- | --- |
| Frontend lint | `npm run lint` | No warnings or errors in the checked TypeScript files. |
| Frontend build and types | `npm run build` | TypeScript and the production build pass. |
| Browser and accessibility smoke | `npm test` | All Playwright tests pass on desktop and 320px Chromium. The tested screen has no serious or critical axe violations in the selected WCAG rules. |
| npm dependency audit | `npm audit --audit-level=high` | No reported high or critical advisories. |
| Backend whitespace | `dotnet format whitespace backend/Aimscams.Enterprise.Api.csproj --verify-no-changes --no-restore` and the equivalent command for `backend.tests/Aimscams.Enterprise.Api.Tests.csproj` | Both checks pass. |
| Backend tests and compilation | `dotnet test backend.tests/Aimscams.Enterprise.Api.Tests.csproj --configuration Release --no-restore` | All tests pass. |
| Lockfiles | `npm ci --ignore-scripts` and `dotnet restore backend.tests/Aimscams.Enterprise.Api.Tests.csproj --locked-mode` | Both restores succeed. |

GitHub Actions defines these checks in `.github/workflows/ci.yml`; it does not
deploy or access an enterprise database. Required branch protection must be
configured separately after the GitHub repository exists. Automated axe checks
do not prove accessibility compliance. Tests must grow with the behavior they
cover; no coverage percentage is currently enforced.

## Architecture and security reviews

- Keep financial rules independent of HTTP, database and UI frameworks. The API
  must own mutations; enforce transactions and isolation in the relevant design.
- Introduce automated dependency-boundary checks when real domain and
  infrastructure modules exist. There is currently no mechanical boundary gate.
- Review authorization, concurrency, idempotency and data isolation before
  implementing business workflows. Tests must cover rejected access and failure
  paths as well as success.
- Review NuGet advisories as well as npm advisories before release. CI checks
  both npm and NuGet advisories; neither is a complete security audit.
- Review migrations, backups and restore evidence before deployment. Require
  permission and an explicit recovery plan before production changes.

## Pending decisions

Coverage thresholds, performance budgets, production monitoring and
architecture enforcement are not yet configured. Automated secret-pattern and
NuGet advisory scans run in CI, but they are point-in-time checks, not proof of
production security. Set the remaining thresholds against measured behavior and
approved requirements; do not claim they pass.
