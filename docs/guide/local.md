# Build a desktop app locally

This branch combines the archived PakePlus editor with the Rust desktop host. Upstream downloads do not include these changes. Use the separate Android and iOS projects for mobile apps.

## Build the editor

Install Node.js 22.14 or newer, pnpm 10.34.10, stable Rust and the Tauri 2 prerequisites for your operating system. Run these commands from the repository root.

~~~sh
pnpm install --ignore-scripts --frozen-lockfile
pnpm run build
pnpm exec tauri build --no-bundle -- --locked
~~~

On macOS the following command builds a local application bundle instead of a standalone binary.

~~~sh
pnpm exec tauri build --bundles app --no-sign -- --locked
~~~

The original Vue editor source is missing. The build checks all 28 archived files and adapts the version, interface and native calls in the output directory. It stops if the input or existing output has changed. Move any edits you want to keep before rebuilding.

## Choose a site

- **Local files** need a nonempty index.html at the root. Select a built site without hidden files, dependencies, symlinks or signing material.
- **Remote pages** need an HTTP or HTTPS URL without credentials. The site's login and storage rules still apply.
- **Preview** runs your script in a separate window without the editor's native permissions. Close and reopen the preview after changing the script.

## Verify the app

Choose an existing output folder outside the site. Existing destinations are protected. Local macOS exports use ad-hoc signing. Distribution requires separate signing, notarization and testing. Windows Explorer may show a different icon from the app window.

Local sites run on a loopback port that can change between launches. Avoid relying on a fixed origin for persistent storage. Test images, nested paths, navigation, offline behavior and required permissions.

## Privacy

The editor can start offline. Remote pages, cloud builds, account verification and manual updates use external services. Review scripts, service destinations, cloud workflow templates and permissions before use. Keep credentials, personal data and signing files outside the site.

Choose **Create locally** when signed out. The desktop app and browser keep separate project data. Back it up before signing out of an account, which clears local data.

Sign-in reads your GitHub account, email, and the `main` and `web6` branches in each matching repository. The token stays in local storage. PakePlus receives an email hash to verify entitlements. Signing in or opening a project does not create repositories, star projects or replace workflows.

Check the three destinations, branch name and visibility before confirming a cloud project. Editing starts after all three branch creations succeed. If only some succeed, review each repository on GitHub. Removing a local project keeps the original files and remote branches.
