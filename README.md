## PakePlus 2.1.5 desktop maintenance branch

Start with the [build guide](docs/guide/local.md) or the [Chinese maintenance notes](MAINTENANCE.md). This branch builds the Rust host around the checked-in editor. The original Vue entry is missing. Release downloads, cloud instructions and project links below refer to the upstream project. This branch does not publish installers.

[中文说明](README_ZH.md) · [日本語](README_JP.md)

---

<p align="center">
    <img src="https://pakeplus.com/pplogo.png" width=300/>
</p>
<h1 align="center">PacBao｜PakePlus</h1>  
<p align="center"><strong>Turn any webpage/Vue/React and so on into desktop and mobile app under 5M with easy in few minutes</strong>
</p>

<p align="center">
    <a href="https://github.com/Sjj1024/PakePlus/releases"><img src="https://img.shields.io/github/v/release/Sjj1024/PakePlus?style=flat-square&logo=github" alt="Release"></a>
    <a href="https://github.com/Sjj1024/PakePlus/stargazers"><img src="https://img.shields.io/github/stars/Sjj1024/PakePlus?style=flat-square&logo=github" alt="Stars"></a>
    <a href="https://github.com/Sjj1024/PakePlus/stargazers"><img src="https://img.shields.io/github/forks/Sjj1024/PakePlus?style=flat-square&logo=github" alt="Forks"></a>
    <a href="https://github.com/Sjj1024/PakePlus/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/Sjj1024/PakePlus/build.yml?style=flat-square&logo=github" alt="Build"></a>
    <a href="https://github.com/Sjj1024/PakePlus/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Sjj1024/PakePlus?style=flat-square&logo=github" alt="License"></a>
    <a href="https://app.netlify.com/projects/pakeplus/deploys"><img src="https://api.netlify.com/api/v1/badges/f8454a03-8724-4797-9fe4-e6c51dd90e3a/deploy-status" alt="License"></a>
    <!-- <a href="https://hellogithub.com/repository/d148f8fac78b45fe9b94c82757c3f86b" target="_blank"><img src="https://api.hellogithub.com/v1/widgets/recommend.svg?rid=d148f8fac78b45fe9b94c82757c3f86b&claim_uid=LXfeQOxRDEmSUGC&theme=small" alt="Featured｜HelloGitHub"></a> -->
</p>


The examples below come from the upstream project. [Upstream releases](https://github.com/Sjj1024/PakePlus/releases) use a separate build and version. For this branch, follow the local setup instructions in this README.

<br>

> Due to individuals using this project to package illegal software, which violates its intended purpose, the front-end code will no longer be open-source. If such behavior is found again, all code in this project will cease to be open-source. Please use this software legally and responsibly, or bear the consequences.

https://github.com/user-attachments/assets/b88bf541-0b26-4020-9eec-da79e1734fc9

## Features

-   💎 Approximately 20 times smaller than Electron (less than 5MB!) and 10 times faster.
-   🚀 Built with Rust Tauri, PacBao is lighter and faster than JavaScript-based frameworks.
-   📦 Comes with rich built-in features — supports shortcuts, immersive windows, and minimalist customization.
-   👻 PacBao is a minimalist tool that replaces traditional packaging with Tauri for cross-platform desktop apps.
-   📲 Uses native frameworks to package Android and iOS apps — smaller and faster than Tauri2.
-   🤗 Easy to use — just one GitHub Token is all you need to get a desktop app.
-   🌹 No need to install complex dependencies locally — use GitHub Actions for cloud-based automatic packaging.
-   🧑‍🤝‍🧑 Internationalization support — automatically follows your system language.
-   💡 Supports custom JavaScript injection — write your own JS to inject into the page.
-   🎨 Beautiful and user-friendly UI — better experience for beginners, supports Chinese names for packaging.
-   📡 Usable directly via the web, but the client offers stronger functionality and is recommended.
-   🔐 Data security — your token is stored only locally, and your project stays safely in your own Git repo.
-   🍔 Supports local packaging and does not require installation of any dependent environments. Local packaging only takes 30 seconds
-   🥥 It's okay without Github Token, local packaging is simple and convenient, and no Token is needed
-   ⚔️ Support calling system level APIs in JS scripts, such as downloading files/executing commands/opening new windows, etc
-   🍀 Supports static file packaging — drop in a compiled dist folder or index.html from Vue/React to create a client app.
-   🐞 Debug mode supported — find and eliminate bugs during preview or release.
-   💬 If you run into any issues, feel free to join our technical community for help.

## Use Cases

-   Have a website? Instantly turn it into a app and elevate its appearance.
-   Have a Vue/React project and don’t want to buy a server? Package it as a desktop app.
-   Want your Cocos game to run as a cross-platform client? No problem.
-   Need to build your Unity project as a cross-platform client? Also no problem.
-   Hide your website address from casual sharing or bots scraping your content.
-   For internal company platforms — restrict access to your site via a dedicated client only.
-   Turn any website into your custom client — inject JS for automation and custom features.
-   Annoyed by website ads? Hide them with powerful JS.
-   Want to use Tauri2 but the environment is too heavy? Use PacBao instead!

## Popular Packages

<img src=https://sjj1024.github.io/PacBao/static/imgs/preview.webp  width=1920/>

PacBao supports installation packages for both ARM and Intel architectures. Most popular program installation packages only include the ARM architecture for macOS and the Intel architecture for Windows. If you need installation packages for additional architectures, please use PacBao to compile the required package separately.

<table>
    <tr>
        <td>DeepSeek
            <a href="https://github.com/Sjj1024/PabBao/releases/download/OtherFiles/DeepSeek_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/Sjj1024/PabBao/releases/download/OtherFiles/DeepSeek_0.0.1_x64-setup.exe">Windows</a>
            <a href="https://github.com/Sjj1024/PabBao/releases/download/OtherFiles/DeepSeek_0.0.1_amd64.deb">Linux</a>
        </td>
        <td>X (Twitter)
            <a href="https://github.com/codegirle/PacBao/releases/download/Twitter/Twitter_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/Twitter/Twitter_0.0.1_x64-setup.exe">Windows</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/Twitter/twitter_0.0.1_amd64.deb">Linux</a>
        </td>
    </tr>
    <tr>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/deepseek.png width=600/></td>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/xtwitter.png width=600/></td>
    </tr>
    <tr>
        <td>YouTube
            <a href="https://github.com/codegirle/PacBao/releases/download/YouTube/YouTube_0.0.2_aarch64.dmg">Mac</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/YouTube/YouTube_0.0.2_x64-setup.exe">Windows</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/YouTube/you-tube_0.0.2_amd64.deb">Linux</a>
        </td>
        <td>小红书
            <a href="https://github.com/Sjj1024/PabBao/releases/download/OtherFiles/_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/Sjj1024/PabBao/releases/download/OtherFiles/_0.0.1_x64-setup.exe">Windows</a>
            <a href="https://github.com/Sjj1024/PabBao/releases/download/OtherFiles/_0.0.1_amd64.deb">Linux</a>
        </td>
    </tr>
    <tr>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/youtube.png width=600/></td>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/hongshu.png width=600/></td>
    </tr>
        <tr>
        <td>Tiktok
            <a href="https://github.com/codegirle/PacBao/releases/download/Tiktok/Tiktok_0.0.2_aarch64.dmg">Mac</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/Tiktok/Tiktok_0.0.2_x64-setup.exe">Windows</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/Tiktok/tiktok_0.0.2_amd64.deb">Linux</a>
        </td>
        <td>句乐部
            <a href="https://gh-proxy.com/github.com/cuixiaorui/PacBao/releases/download/juleu/julebu_1.0.0_aarch64.dmg">Mac</a>
            <a href="https://gh-proxy.com/github.com/cuixiaorui/PacBao/releases/download/juleu/julebu_1.0.0_x64-setup.exe">Windows</a>
            <a href="https://gh-proxy.com/github.com/cuixiaorui/PacBao/releases/download/juleu/julebu_1.0.0_amd64.deb">Linux</a>
        </td>
    </tr>
    <tr>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/tiktok.png width=600/></td>
        <td><img src=https://files.PacBao.com/julebu.webp width=600/></td>
    </tr>
</table>

## Build this desktop branch

Install Node.js 22.14 or newer, pnpm 10.34.10, stable Rust and the Tauri 2 system dependencies. Run these commands from the repository root.

~~~sh
pnpm install --ignore-scripts --frozen-lockfile
pnpm run verify
pnpm test
pnpm run build
pnpm exec tauri build --no-bundle -- --locked
~~~

`pnpm run dev` previews the editor in a browser. `pnpm run tauri:dev` starts the native editor. Use [the local guide](docs/guide/local.md) to build a macOS bundle or export your own static site. Local packaging does not require a GitHub token. If a downloaded package fails system verification, check its source and signature before using it.

The archived editor is a build input. If verification fails, save any local changes before restoring `dist/` from the same commit. See [the maintenance notes](MAINTENANCE.md) for account operations and backups.

All work is conducted openly on GitHub. Whether you are a core team member or an external contributor, all Pull Requests must go through the same review process.

## Support

1. wechat and group，my wechat is lanxingme，welcome to join the wechat group.
 <p align="center" style="display:flex; justify-content: flex-start;" >
    <img src="https://github.com/Sjj1024/PacBao-Doc/raw/main/static/imgs/mywx.png" width=200/>
    <img src="https://github.com/Sjj1024/PacBao-Doc/raw/main/static/imgs/wxcode.jpg" width=200/>
    <img src="https://github.com/Sjj1024/PacBao-Doc/raw/main/static/imgs/qqpp3.jpg" width=200/>
 </p>

1. 💖If PacBao has brought joy to your life, feel free to support it.
 <p align="center" style="display:flex; justify-content: flex-start;">
    <img src="https://github.com/Sjj1024/PacBao-Doc/raw/main/static/imgs/sponsor.webp" width=620/>
 </p>
