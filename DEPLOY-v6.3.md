# Deploy v6.3 (automatic tests, GitHub Desktop + one GitHub setting)

v6.3 adds automatic tests and makes every push deploy through GitHub Actions, which publishes the site only when the tests pass. The app itself doesn't change apart from its version number. No Firebase, rules, or function changes.

Changed files: `index.html` (version only), `sw.js` (version only), `version.json`, `_config.yml`, `README.md`, `CONTEXT.md`, `PUNCHLIST.md`. New files: `package.json`, `.gitignore`, `tests/`, `.github/workflows/pages.yml`, `DEPLOY-v6.3.md`.

## Steps

1. In GitHub, open the truthsayer repository, then **Settings** > **Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**. Do this before you push, so the push deploys through the new workflow.
2. In GitHub Desktop, select **truthsayer** and click **Fetch origin**. Pull if offered.
3. Review the changed files in the **Changes** list.
4. In the Summary box, enter `v6.3 - Automatic tests and test-gated deploy`. Click **Commit to main**.
5. Click **Push origin**.
6. In GitHub, open the **Actions** tab. The **Test and deploy to Pages** run shows two jobs: **test**, then **deploy**. The run takes about 3 to 4 minutes.
7. Open the live site and reload twice. As admin, Settings (gear) shows `v6.3 - up to date`.

## If the test job fails

The deploy job doesn't run, and the live site stays on the previous version. Open the failed run, then the **Run tests** step. Each line reads PASS or FAIL with the check name.

Lines marked OPEN are known punchlist bugs. They never block a deploy.

## Emergency deploy without tests

Use this only when a broken test, not the app, blocks a release.

1. In the **Actions** tab, select **Test and deploy to Pages**.
2. Click **Run workflow**, select **skip_tests**, then click **Run workflow**.

## Revert

In GitHub Desktop, open **History**, right-click the v6.3 commit, and click **Revert changes in commit**. Push. To go back to branch publishing, set **Settings** > **Pages** > **Source** to **Deploy from a branch** (`main`, `/ (root)`).
