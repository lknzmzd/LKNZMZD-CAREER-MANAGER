# Connect Career Manager to Cloudflare Pages

The webpage is ready for a Git-connected Pages project. Connecting it is a separate step in your Cloudflare account. The suggested hostname is `career.lknzmzd.com`. You can choose a different subdomain without changing the source.

## 1. Import the repository

1. Open [Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) in Cloudflare.
2. Select **Create application**. Follow **Get started** or **Continue to Pages** near the bottom of the creation screen. Choose **Import an existing Git repository**.
3. Connect GitHub. Grant access to [lknzmzd/LKNZMZD-CAREER-MANAGER](https://github.com/lknzmzd/LKNZMZD-CAREER-MANAGER), select the repository and begin setup.
4. Choose a project name such as `lknzmzd-career-manager` if available. Set the build options below.

| Dashboard field | Enter |
| --- | --- |
| Production branch | `main` |
| Framework preset | React (Vite), or None |
| Root directory (advanced) | `frontend` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Environment variables | None required |
| Automatic production deployments | Enabled |

The root field matters. The build runs inside `frontend`, so its output is simply `dist`. The repository includes an npm lockfile and selects Node 22. If you have an older Node override, remove it or set `NODE_VERSION` to `22`.

5. Select **Save and Deploy**. Check that the build finishes and open the assigned `*.pages.dev` site.
6. Confirm that the header says **This browser**. Open **View example**, browse the fictional profile and exit the example. There is no operator login in this version of the site.

Keep the deployment static. No backend URL, Docker service, database, Functions, API keys or secrets are needed. Never put a password or a private career record in build variables, the public assets folder, a GitHub issue or a commit.

## 2. Add the final hostname

1. In the Pages project, open **Custom domains → Set up a custom domain**.
2. Enter `career.lknzmzd.com` or your chosen hostname. Confirm the DNS change shown by Cloudflare. Review any existing record at this name before changing it.
3. If another provider manages DNS, associate the hostname in Pages first. Then add the requested CNAME at that provider, pointing to your actual Pages production hostname.
4. Wait for the domain to become active and check the HTTPS site. Bookmark the final URL.

## 3. Test before entering private records

- Add a fictional skill, reload and verify that it remains in the same browser.
- Open the same URL in a separate browser profile. It should have its own empty workspace.
- In **Data & privacy**, export the sample data. Test restoring it in the empty browser profile and verify the counts. Delete only the temporary test records.
- To move from a preview to the final address, export on the old site. On the final address, save a copy of any existing data before choosing **Choose backup → Replace workspace**. Import replaces the destination. It leaves the source unchanged.

## 4. Future updates

With production builds enabled, a push to `main` starts a new Pages build. Compare the deployment commit with [the GitHub branch](https://github.com/lknzmzd/LKNZMZD-CAREER-MANAGER/commits/main). An update on the same origin normally retains the browser database. Export before major updates. Reverting source code does not restore lost data.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Dashboard requires a Wrangler deploy command | Return to application creation and follow the Pages link. This guide uses the Pages Git import flow. |
| Cannot find package.json | Set the root directory to `frontend`. |
| Build succeeds but the site is empty | Use `dist` relative to the selected root. Check that the build output includes `index.html`, `assets` and `_headers`. |
| Requests to /api/v1/workspace or a server login | Verify that you ran `npm run build` and selected `dist`. The private build uses a different output directory. |
| Records look missing | Check the exact hostname, port, browser profile and device used to create them. Recover a JSON export from the original location if available. |
| Storage unavailable | Allow site storage and use a regular browser window. Avoid clearing site data while diagnosing a problem. |
| Domain fails to load | Check Pages custom-domain association, DNS target and HTTPS status. |
| An injected analytics script is blocked | Keep external scripts and automatic analytics injection disabled. The static build deliberately restricts script sources and connections. |

The app shell is public. Search indexing restrictions are advisory. Protect access to your browser profile and keep unencrypted backups private. The source of any future update served from the same origin can access its saved data, so review changes before deployment.

## Cloudflare references

- [Git integration and project setup](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [Build settings and framework presets](https://developers.cloudflare.com/pages/configuration/build-configuration/)
- [Build image and Node selection](https://developers.cloudflare.com/pages/configuration/build-image/)
- [Custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Production and preview branch controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)
- [Static response headers](https://developers.cloudflare.com/pages/configuration/headers/)
