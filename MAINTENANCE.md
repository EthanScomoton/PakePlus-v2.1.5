# PakePlus 2.1.5 桌面版维护说明

这个分支从现有的编辑器、Rust 代码和静态网页构建本机应用。先看[本机打包指南](docs/zh/guide/local.md)。GitHub 上游发布页提供的是上游版本。这里没有把自己的构建上传到发布页。

## 从一份网页到应用

1. 在新目录放入非空的 `index.html`，把图片、CSS、JavaScript 等资源放在它旁边或子目录中。先检查相对路径。若选择在线网页，用一个不含账号和密码的 HTTP 或 HTTPS 地址。
2. 打开桌面编辑器，创建项目，选网页，设置窗口、图标和可选脚本，再预览。只使用可信网页和脚本。脚本会在所选网页的上下文中执行，改完要关闭预览窗口再打开。
3. 在网页目录以外选输出位置。macOS 生成 `名称.app`，Windows 生成含 `名称.exe` 的目录，Linux 生成含可执行文件的目录。Windows 和 Linux 要一起保留目录内的 `config`。如果同名目标已存在，请换名字。
4. 启动新应用，检查首页、子目录、跳转、自定义脚本和断网行为。静态站通过 `127.0.0.1` 动态端口加载，端口可能随启动变化，浏览器同源存储不能保证跨次延续。在线站仍然需要网络。

导入时应选构建好的静态目录。遇到 `.DS_Store`、其他隐藏项、`node_modules`、软链接或签名材料，预览和本地打包会拒绝这个目录。另做一份干净的网页副本，避免在源码目录中清理重要文件。普通 ZIP 功能有独立的规则，不能拿它过滤私有资料。

## 账号与项目

- 未登录时，选择“本地新建”把项目保存在当前设备的编辑器存储中。浏览器预览与桌面程序各有自己的存储。切换设备、清理数据或退出账号前先备份，账号页的退出操作仍会清空本地数据。
- 登录前先看授权提示。GitHub API 读取账号、邮箱、三个同版本仓库的 `main` 和 `web6` 分支。账号验证会向 PakePlus 服务发送邮箱摘要。令牌由编辑器保存在本地存储，不适合共享设备。这个流程不要求创建仓库、点赞或覆盖已有工作流。登录失败保留已有项目，缺少分支时先检查权限和版本，不要删除仓库。
- 已登录时，公开或私密项目会显示分支名与三个目标仓库。确认后先查仓库归属、可见性、同名分支和模板提交，再分别创建分支。GitHub 的三次请求相互独立。全部确认成功才进入编辑。遇到失败要逐仓核对，已建成的分支不会被自动删除。重新打开已有项目可以查询发布记录，不会补建分支。
- 在编辑器里删除项目只移除本地记录，保留原文件和 GitHub 分支。账号页的显式仓库初始化、云端打包、发布、删除发布记录或手动更新仍可能改动外部状态。调用前核对目标和授权。终端命令与编辑器内的历史调试控制台已停用。项目预览的可选调试功能独立保留。

## 如何构建

使用 Node.js 22.14 以上版本、pnpm 10.34.10、稳定版 Rust 和本平台的 Tauri 2 系统依赖。在仓库根目录执行。

~~~sh
pnpm install --ignore-scripts --frozen-lockfile
pnpm run verify
pnpm run build
pnpm exec tauri build --no-bundle -- --locked
~~~

- `pnpm run dev` 只在 `http://127.0.0.1:1420` 提供浏览器预览。检查窗口与打包命令时运行 `pnpm run tauri:dev`。同一端口同一时间只启动一个服务。
- 在 Mac 上可用 `pnpm exec tauri build --bundles app --no-sign -- --locked` 生成应用目录。用编辑器导出的本机包会调用 `sips`、`iconutil` 和 `codesign`，使用本机临时签名。正式签名、公证和安装包发布是单独的工作。
- `pnpm run docs:offline` 生成离线文档。`pnpm run docs:build` 会读取上游发布信息，`pnpm run docs:preview` 预览输出。部署到子目录时，构建命令可加 `--base /PakePlus/`。

## 代码怎么走

| 位置 | 输入、处理和输出 |
| --- | --- |
| `dist/`、`legacy/vue-scaffold/` | 前者是 28 份已编译文件，后者保留旧 Vite 配置。仓库缺少主项目的 `src/main.ts` 和 Vue 组件源码，不能从头编译编辑器。两份桌面仓的原始包相同，内含版本文字为 2.1.3。 |
| `scripts/desktop.mjs`、`scripts/compat.mjs`、`scripts/account.mjs`、`scripts/editor.css` | 先对照 `dist.sha256.json` 核对清单、哈希和入口依赖，再对一份 JS 和一份 CSS 做兼容调整。版本取自 `package.json`。变更位置必须唯一，脚本语法检查通过才写入 `build/web`。原始 `dist` 保持不变。 |
| `src-tauri/src/main.rs`、`lib.rs`、`capabilities/` | 可执行程序调用 Rust 库，注册插件和本机命令。命令入口检查编辑器窗口标签和来源。预览和成品网页不授予编辑器权限。终端示例不再执行任意命令，也不提供机器标识和环境变量查询。 |
| `src-tauri/src/utils/init.rs` | 启动时查找 `config/man`。没有项目配置时打开编辑器，有配置时解析窗口、网址、本地网页和注入脚本。兼容原来的程序文件旁目录和 Mac 新的 `Contents/Resources/config`。配置使用 Base64，内容可读，不应写入凭据。 |
| `src-tauri/src/command/cmds.rs`、`model.rs`、`server.rs` | 预览前校验网页，先绑定回环端口再返回。同一活动目录复用服务，切换目录后关闭旧服务。编辑器负责选择路径，原生端处理窗口、对话框和进度。 |
| `command/files.rs`、`download.rs` | 路径和文件名通过检查后才复制。下载先查状态和跳转，写完临时文件才落到目标名。解压在所选父目录中新建压缩包同名子目录，拒绝链接和异常路径，上限 10 万项、解压后共 4 GiB。 |
| `command/package.rs` | 把主程序、配置、可选网页和图标置入临时目录，完成后再移动到输出位置。Windows 不调用仓内历史 EXE 修改程序文件，资源管理器图标可能与运行时图标不同。 |
| `docs/`、`scripts/gitpress.cjs` | VitePress 构建文档和下载页。只为匹配版本、平台和架构的文件生成直链。无法取得清单时保留发布页入口。此前的上游教程有历史提示。 |
| `tests/`、`src-tauri/src/**` | Node 测试归档、输出保护、下载清单、Worker、图标、登录读取及三仓建分支的成功、冲突和部分失败，Python 和 Ruby 测试维护脚本。Rust 代码旁的测试覆盖本机服务、下载、解压、打包、参数和窗口状态。 |

## 旧资料和外部操作

- 窗口状态由 Rust 写入应用数据目录中的 `app_data.json` 或对应项目名的 JSON。损坏或不可读时保留原件，并在窗口标题提示无法保存。调整或恢复前先退出程序、备份项目和状态文件。
- 编辑器启动已去掉原有统计、公告拉取和自动检查。手动更新仍指向上游，安装上游版会改变当前程序。账号、云端构建和联网网页仍可能访问外部服务，须先核对仓库、令牌范围、工作流和输出可见性。
- `.github/workflows/build.yml` 在手动运行或推送 `v*` 标签时检查三种桌面系统，权限为只读。没有配置自动发布。`.github/back/` 与 `dist/*.yml` 保留历史或云端模板，不能视为已验证的本机流程。
- `scripts/issue.py` 需显式指定仓库，默认只列出标题恰好为 `build success` 的未关闭 Issue，排除 PR。只有使用 `--apply` 才会改状态和标签。`scripts/cfproxy.js` 只接受指定公开发布文件的读取请求，文档下载不必通过该代理。
- `scripts/creatIcon.cjs` 处理图标。`scripts/config/`、旧 HTML 工具、`pwa/`、`src-tauri/data/rh.exe` 保留作历史资料。本机打包不执行这些历史二进制文件。
- `fastlane/` 里有旧的 Dicom Browser 文案和截图。先用 `bash fastlane/ios/localized.sh --check` 核对格式，不能直接拿来发布本项目。上传入口需要独立准备应用标识、授权和正确素材。

## 复查和回退

~~~sh
pnpm test
python3 -m unittest discover -s tests
ruby tests/metadata.rb
pnpm run docs:offline
cd src-tauri
cargo fmt --all --check
cargo clippy --locked --all-targets -- -D warnings
cargo test --locked --all-targets
~~~

已在 Apple Silicon 上验证构建、异常窗口存档、静态站预览和导出。原生交互在隔离的测试副本中检查，另以 Release 程序加载测试站。Intel Mac、Windows x64 和 Linux x64 经过交叉编译与链接。账号和建分支请求使用了离线模拟接口。没有验证真实登录、实体 Windows 或 Linux 设备、云端打包、上架、正式签名或自动更新。依赖审计只覆盖当前锁文件，无法据此判断历史编译包内部的全部依赖。

升级分支可在独立目录中使用。换版本或修改适配脚本后，若提示已有输出不同，先把 `build/web` 另存到项目外，再构建。不要手工修改哈希来跳过检查。回退时保留自己的项目、输出和状态备份，在另一份干净副本中选择原始提交，再按对应版本的说明操作。
