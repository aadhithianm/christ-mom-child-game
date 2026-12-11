# GitHub Auto-Publish Protocol — One Push per Completed Phase

## Goal

After each implementation phase passes its quality gates, the agent automatically commits and pushes that phase to GitHub. Work is isolated on a phase branch. The protected default branch is never modified directly by the agent.

## Required configuration

Before implementation, verify:
- Git repository exists and has a valid `origin` remote.
- Agent workspace is authenticated to GitHub.
- Git user name and email are configured.
- Default branch is known (normally `main`).
- Branch protection is enabled on the default branch where available.
- CI workflow runs on pushes and pull requests.

If any required configuration is missing, stop and ask the user to configure it. Never ask the user to paste a personal access token into chat or source files.

## Branch naming

Use:
- `feature/phase-01-foundation`
- `feature/phase-02-design-system`
- `feature/phase-03-village-scene`
- `feature/phase-04-student-registration`
- `feature/phase-05-auth-and-dashboard`
- `feature/phase-06-admin`
- `feature/phase-07-assignments`
- `feature/phase-08-reveal-and-notifications`
- `feature/phase-09-hardening-and-deploy`

If the roadmap is split differently, preserve the `feature/phase-NN-short-name` convention.

## Per-phase Git procedure

1. Confirm working tree and inspect `git status`.
2. Preserve any user-owned uncommitted changes. If unrelated changes exist, do not include them.
3. Fetch remote state.
4. Create the phase branch from the latest approved base branch.
5. Implement phase scope.
6. Run all phase checks.
7. Inspect `git diff` and staged diff.
8. Scan for secrets, `.env`, tokens, credentials, private keys and generated files.
9. Stage only intended files.
10. Commit with a descriptive conventional commit, e.g. `feat(phase-03): add Christmas village scene`.
11. Push branch with upstream tracking.
12. Verify push result and record commit SHA.
13. If `gh` CLI is authenticated, create a pull request targeting the default branch with summary, tests and screenshots where available. Do not merge it.
14. Continue to next phase only when the phase branch is safely published and the workspace state is clear.

## Example command sequence

Adapt to the actual repository and never execute blindly if the state differs.

```bash
git status --short
git fetch origin
git switch -c feature/phase-01-foundation origin/main

# implement and test

git diff --check
git status --short
git diff
# stage explicit paths; do not blindly add secrets or unrelated files
git add src package.json package-lock.json docs
git diff --cached
git commit -m "feat(phase-01): establish application foundation"
git push -u origin feature/phase-01-foundation
```

Use the actual lockfile/package manager. Do not assume `package-lock.json` exists.

## Pull request policy

If GitHub CLI is available:
- create a PR for each phase;
- include phase summary, acceptance criteria, test results, screenshots and known risks;
- request human review;
- do not auto-merge.

If GitHub CLI is unavailable, push the branch and report the branch name plus instructions to create a PR in GitHub.

## Prohibited actions

- no direct push to `main`;
- no force push;
- no history rewrite;
- no auto-merge;
- no committing secrets or `.env`;
- no pushing failing or untested work;
- no destructive production migrations;
- no silently discarding user changes.

## Failure handling

If push fails:
- retain local commit and branch;
- report exact failure;
- do not claim it was published;
- do not force push;
- resolve authentication or remote conflict safely;
- retry only after inspecting remote changes.

## Required report

Report branch, commit SHA, push verification, PR link if created, tests and known issues. A local commit is not a successful GitHub push.
