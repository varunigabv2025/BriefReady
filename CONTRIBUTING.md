# Contributing to BriefReady

The stable core lives on main. Start each change from the latest main and submit it for review on your own branch. Use a Git name and email associated with your own GitHub account for commits. Check your local identity with git var GIT_AUTHOR_IDENT before the first commit.

## Partner contribution workflow (historical integration example)

Dharsitha’s existing contributions were integrated via PR #1. The steps below describe how to prepare future module contributions, not a request to re-import her existing modules. The production candidate remains under review in PR #2; consult [current verification](docs/PRODUCTION_VERIFICATION.md).

1. After the maintainer shares the repository URL and invites you, sign into GitHub with your own account. Clone the shared repository and branch from its main. Replace the example URL with the real one.

       git clone https://github.com/OWNER/REPOSITORY.git BriefReady
       cd BriefReady
       git switch main
       git pull --ff-only origin main
       git switch -c dharsitha/feature-modules

   If you cannot push to the shared repository, fork it from your own account. Clone your fork, add the shared repository as upstream and branch from upstream/main.

2. Bring in the completed module source and suitable synthetic fixtures. If you already developed on a branch based on this main, keep those commits on your feature branch. If the standalone kit has its own genuine commits, review their contents before cherry-picking the relevant commits in order with git cherry-pick -x. This retains their authors and references the original commit IDs. Commit any remaining changes from your own account. Keep partner code under src/partner/ and partner tests under tests/partner/ where practical. Use [the integration boundaries](docs/teammate-integration.md) to verify each input and callback. Leave core schemas and adapter signatures intact. Keep individual integration changes visible in the diff and explain where the core invokes a module. Ask the maintainer to review changes to a shared contract separately.

3. Keep private API keys, browser project exports, real client materials, local setup and evaluation outputs outside the change. Keep independently labelled held-out examples and gold annotations outside the repository. Use fictional regression cases for shared tests. See [evaluation data handling](docs/evaluation.md).

4. Install dependencies and run the baseline tests plus the module tests.

       npm ci
       npm run check
       npm run lint
       npm test
       npm run build

   Review your paths with git status. Check the brief and relevant stations in the browser. For HTTP and Playwright commands, see [verification in the README](README.md#verification).

5. Stage only your intended files and review both the file list and the content. Add your test files and any reviewed wiring or documentation files individually before reviewing the staged diff. Commit from your account and publish your feature branch.

       git add src/partner/
       git diff --cached --stat
       git diff --cached --check
       git diff --cached
       git commit -m "Add partner feature modules"
       git push -u origin dharsitha/feature-modules

   Use later commits for review changes.

6. Open a pull request with main as the base and dharsitha/feature-modules as the comparison branch. If you used a fork, select its branch as the head. List what changed, how the module was tested and any limits or screenshots. Request review before merge. To retain the feature branch’s individual commits in main, the maintainer can use a merge commit when the repository supports it.

The maintainer reviews the diff for scope, compatibility, sensitive data and verification results before merging.
