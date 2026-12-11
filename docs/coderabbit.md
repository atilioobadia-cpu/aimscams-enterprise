# CodeRabbit advisory review

CodeRabbit reviews pull requests in this repository as an advisory second pass.
Its comments are not required checks and do not approve or block a merge. The
required gates remain those in [CONSTRAINTS.md](../CONSTRAINTS.md), executed by
[.github/workflows/ci.yml](../.github/workflows/ci.yml).

## What is configured

The root [.coderabbit.yaml](../.coderabbit.yaml) uses the V2 schema and sets:

- automatic reviews on new pull requests and new pushes, excluding drafts;
- a balanced `chill` profile with concise, line-specific comments;
- no automatic approvals, no request-changes review and no `CodeRabbit` status
  check that a branch rule could require;
- summaries in review comments only, with no edits to pull request descriptions;
- no one-click fixes, CI fixes, unit-test generation, simplification or merge
  conflict commits — all changes stay human-reviewed;
- exclusions for evidence, screenshots, logs and temporary SQL, while keeping
  source, tests, configuration and workflows in review;
- repository guidance from `AGENTS.md`, `CONSTRAINTS.md` and `ui-direction.md`,
  with extra path instructions for frontend, backend, tests and CI.

## Where the wiring lives

CodeRabbit is not wired into `package.json`, GitHub Actions, or the running app.
It has two separate pieces:

- Repository configuration: `.coderabbit.yaml` at the repository root. GitHub
  stores it with the project and CodeRabbit reads it during a review. It controls
  review behavior, but it cannot install the service or trigger reviews by
  itself.
- GitHub App installation: the external connection made through
  <https://app.coderabbit.ai/login> and GitHub's repository selection screen.
  That connection receives pull request events from GitHub and posts review
  comments. It should be scoped to `atilioobadia-cpu/aimscams-enterprise`.

The event flow is: pull request opened or updated on GitHub, GitHub notifies the
installed CodeRabbit App, CodeRabbit loads the repository configuration, then
CodeRabbit posts advisory comments on the pull request.
`.github/workflows/ci.yml` stays independent and does not call CodeRabbit.

CodeRabbit's default configuration source is `Auto`. With that setting, a
trusted pull request that changes `.coderabbit.yaml` can have its changed file
used for its own review. For this repository, set **Configuration source** to
**Default branch** and turn off **Allow configuration changes from trusted PRs**
in CodeRabbit's web settings. Only organization admins can change this setting.
It is stored by CodeRabbit, not in the repository.

## Owner setup steps

The repository file cannot install the GitHub App. A repository administrator
must finish setup:

1. Confirm that organization policy permits sending pull request diffs to an
   external review service. `CONSTRAINTS.md` forbids committing real customer
   information or private audit evidence; the path filters reduce the chance of
   sending those artifacts, but they are not a data-loss guarantee.
2. Install the CodeRabbit GitHub App on
   `atilioobadia-cpu/aimscams-enterprise`, limited to this repository, with the
   permissions needed to read pull requests and post review comments.
3. In CodeRabbit settings, set **Configuration source** to **Default branch**
   and turn off **Allow configuration changes from trusted PRs**, so a pull
   request cannot rewrite review policy while it is being reviewed.
4. Check that organization defaults or global overrides do not re-enable
   approvals, request-changes reviews or required status checks for this
   repository.
5. On the first reviewed pull request, confirm that CodeRabbit posts comments
   only, that no `CodeRabbit` check appears as a merge requirement, and that no
   fix commits appear on the branch.

## Branch rule check

On 26 November 2026, repository settings showed no classic branch protection
rules. The only ruleset, `protect`, targets the default branch and all branches,
has **Require status checks to pass** unchecked, and GitHub showed rulesets as
not enforced on this private repository. No `CodeRabbit` check is required.
Rechecked after the GitHub App installation and before merge on the same date:
the result was unchanged, with no classic protections, no required status checks
and no `CodeRabbit` check.

## Evaluation

Run the advisory setup for two to three weeks. Track actionable findings
separately from false positives and noise. Decide then whether to keep it,
narrow the path instructions or profile, or remove the App from the repository.
Do not promote CodeRabbit to a merge gate without an explicit owner decision.

## Pilot log

| Date | Pull request | Actionable findings | False positives or noise | Advisory behavior |
| --- | --- | --- | --- | --- |
| 26 November 2026 | #11 config PR | None; review occurred before the configuration was active on the default branch | None | No approval, required check or fix commit observed |
| 26 November 2026 | #12 verification PR | None; CodeRabbit reported no actionable comments | None; the generated summary was factual | No approval, required check or fix commit, but `high_level_summary` edited the PR description; move the summary to the walkthrough |
| 26 November 2026 | #12 config-fix review | One valid minor finding: the walkthrough switch needs the summary switch enabled | None | Comment only, no approval, required check or fix commit; correction applied |
| 26 November 2026 | #13 post-fix verification | None; verify the review remains advisory | None; verify the generated summary is factual | Verified comment only: no description edit, approval, required check or fix commit |

## Changing the configuration

Changes to `.coderabbit.yaml` go through the same pull request review as code.
Do not use configuration changes to weaken a check in `CONSTRAINTS.md` or in
CI. After a change, open a test pull request and confirm the review is still
comment-only. Current schema reference:
<https://docs.coderabbit.ai/reference/configuration>.
