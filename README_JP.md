## PakePlus 2.1.5 デスクトップ版の保守ブランチ

[ビルド手順（英語）](docs/guide/local.md)と[保守メモ（中国語）](MAINTENANCE.md)をご覧ください。元の Vue エントリーが含まれていないため、保存済みのエディターを検証し、Rust のデスクトップアプリに組み込みます。以下の紹介文、ダウンロード先、クラウドの手順は上流プロジェクトのものです。このブランチのインストーラーは公開していません。

[English](README.md) · [中文说明](README_ZH.md)

---

<p align="center">
    <img src="https://github.com/Sjj1024/PacBao/raw/main/docs/static/imgs/PacBao.png" width=138/>
</p>  
<h1 align="center">PacBao</h1>  
<p align="center"><strong>9分で任意のウェブページをデスクトップアプリやモバイルアプリに変換。シンプルで使いやすい。</strong></p>

<p align="center">
    <a href="https://github.com/Sjj1024/PacBao/releases"><img src="https://img.shields.io/github/v/release/Sjj1024/PacBao?style=flat-square&logo=github" alt="Release"></a>
    <a href="https://github.com/Sjj1024/PacBao/stargazers"><img src="https://img.shields.io/github/stars/Sjj1024/PacBao?style=flat-square&logo=github" alt="Stars"></a>
    <a href="https://github.com/Sjj1024/PacBao/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/Sjj1024/PacBao/build.yml?style=flat-square&logo=github" alt="Build"></a>
    <a href="https://github.com/Sjj1024/PacBao/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Sjj1024/PacBao?style=flat-square&logo=github" alt="License"></a>
    <a href="https://hellogithub.com/repository/d148f8fac78b45fe9b94c82757c3f86b" target="_blank"><img src="https://api.hellogithub.com/v1/widgets/recommend.svg?rid=d148f8fac78b45fe9b94c82757c3f86b&claim_uid=LXfeQOxRDEmSUGC&theme=small" alt="Featured｜HelloGitHub"></a>
</p>


以下は上流プロジェクトの例です。[上流のリリース](https://github.com/Sjj1024/PakePlus/releases)とこのブランチの成果物は異なります。このブランチでは[ローカルビルド手順](docs/guide/local.md)を参照してください。


https://github.com/user-attachments/assets/b88bf541-0b26-4020-9eec-da79e1734fc9

## 特徴

-   💎 Electron より約 20 倍小さい（5MB 未満！）、そして 10 倍高速。
-   🚀 Rust Tauri ベースで構築されており、JS ベースのフレームワークより軽量かつ高速。
-   📦 豊富な機能を内蔵 — ショートカット、没入型ウィンドウ、ミニマルなカスタマイズに対応。
-   👻 PacBao はミニマルなソフトウェアで、旧来のパッケージ方法を Tauri に置き換えてクロスプラットフォームのデスクトップアプリを実現。
-   📲 Android および iOS アプリをネイティブフレームワークでパッケージ、Tauri2 よりさらに軽く高速。
-   🤗 操作が簡単、GitHub トークンが 1 つあればデスクトップアプリを取得可能。
-   🌹 複雑な依存環境をローカルにインストールする必要なし、GitHub Actions によるクラウド自動パッケージング。
-   🧑‍🤝‍🧑 国際化に対応、システムの言語に自動的に追従。
-   💡 カスタム JS の注入が可能、自作の JS をページに注入して使用可能。
-   🎨 UI が美しく、初心者に優しく、快適な使い心地、中国語名のパッケージも対応。
-   📡 ウェブから直接使用可能だが、クライアント版の方が機能豊富でおすすめ。
-   🔐 データは安全、トークンはローカルのみ保存、プロジェクトも自分の Git に安全に保管。
-   🍔 ローカルでのパッケージ化をサポートし、依存環境をインストールする必要がなく、ローカルでのパッケージ化はわずか30秒で完了します
-   🥥 Github Tokenがなくても大丈夫、ローカルでのパッケージ化は簡単で便利、さらにTokenも不要です
-   ⚔️ JSスクリプト内でシステムレベルのAPIを呼び出すことをサポートしています。例えば、ファイルのダウンロード/コマンドの実行/新しいウィンドウの開くなど
-   🍀 静的ファイルのパッケージングをサポート、Vue/React の `dist` や `index.html` を入れるだけでクライアントに。
-   🐞 デバッグモードに対応、プレビューでもリリースでもバグを見つけて解消できる。
-   💬 使用中に問題があれば、いつでも技術コミュニティに参加して相談可能。

## 使用シーン

-   あなたのウェブサイトをすぐにデスクトップアプリにして、より高級感を出したいとき。
-   Vue/React プロジェクトを持っていて、サーバーを購入せずにデスクトップ化したいとき。
-   Cocos ゲームをクロスプラットフォームで動作させたい？問題なし。
-   Unity プロジェクトもクロスプラットフォーム化したい？もちろん可能。
-   サイトのアドレスを隠したい、スクレイピングや拡散を防止したい。
-   社内専用サイトで、クライアントからのみアクセスさせたい場合。
-   サイトをカスタムクライアントにして、自動化や便利機能を JS 注入で追加したい。
-   広告が多すぎるサイトをクリーンに使いたい？JS で非表示にしよう。
-   Tauri2 を使いたいが、環境構築が大変？PacBao で解決！

## 人気パッケージ

<img src=https://sjj1024.github.io/PacBao/static/imgs/preview.webp  width=1920/>
PacBaoは、ARMとIntelの両アーキテクチャに対応したインストールパッケージをサポートしています。一般的なプログラムのインストールパッケージには、通常、Mac用のARMとWindows用のIntelのみが含まれています。より多くのアーキテクチャに対応したインストールパッケージが必要な場合は、PacBaoを使用して必要なパッケージを個別にコンパイルしてください。

<table>
    <tr>
        <td>DeepSeek
            <a href="https://github.com/Sjj1024/PacBao/releases/download/OtherFiles/DeepSeek_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/Sjj1024/PacBao/releases/download/OtherFiles/DeepSeek_0.0.1_x64-setup.exe">Windows</a>
            <a href="https://github.com/Sjj1024/PacBao/releases/download/OtherFiles/DeepSeek_0.0.1_amd64.deb">Linux</a>
        </td>
        <td>X (Twitter)
            <a href="https://github.com/codegirle/PacBao/releases/download/X/X_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/X/X_0.0.1_x64-setup.exe">Windows</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/X/x_0.0.1_amd64.deb">Linux</a>
        </td>
    </tr>
    <tr>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/deepseek.png width=600/></td>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/xtwitter.png width=600/></td>
    </tr>
    <tr>
        <td>YouTube
            <a href="https://github.com/codegirle/PacBao/releases/download/YouTuBe/YouTube_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/YouTuBe/YouTube_0.0.1_x64_en-US.msi">Windows</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/YouTuBe/you-tube_0.0.1_amd64.deb">Linux</a>
        </td>
        <td>小红书
            <a href="https://github.com/Sjj1024/PacBao/releases/download/OtherFiles/_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/Sjj1024/PacBao/releases/download/OtherFiles/_0.0.1_x64-setup.exe">Windows</a>
            <a href="https://github.com/Sjj1024/PacBao/releases/download/OtherFiles/_0.0.1_amd64.deb">Linux</a>
        </td>
    </tr>
    <tr>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/youtube.png width=600/></td>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/hongshu.png width=600/></td>
    </tr>
        <tr>
        <td>Tiktok
            <a href="https://github.com/codegirle/PacBao/releases/download/TikTok/TikTok_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/TikTok/TikTok_0.0.1_x64-setup.exe">Windows</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/TikTok/tik-tok_0.0.1_amd64.deb">Linux</a>
        </td>
        <td>抖音
            <a href="https://github.com/codegirle/PacBao/releases/download/Douyin/_0.0.1_aarch64.dmg">Mac</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/Douyin/_0.0.1_x64-setup.exe">Windows</a>
            <a href="https://github.com/codegirle/PacBao/releases/download/Douyin/_0.0.1_amd64.deb">Linux</a>
        </td>
    </tr>
    <tr>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/tiktok.png width=600/></td>
        <td><img src=https://sjj1024.github.io/PacBao/static/imgs/douyin.png width=600/></td>
    </tr>
</table>

## このブランチのデスクトップ版をビルドする

Node.js 22.14 以上、pnpm 10.34.10、安定版の Rust、Tauri 2 のシステム依存関係を用意し、リポジトリのルートで実行します。

~~~sh
pnpm install --ignore-scripts --frozen-lockfile
pnpm run verify
pnpm test
pnpm run build
pnpm exec tauri build --no-bundle -- --locked
~~~

`pnpm run dev` ではブラウザーでプレビューできます。ネイティブ版の起動には `pnpm run tauri:dev` を使います。ローカルでのパッケージ作成に GitHub トークンは不要です。macOS 向けのビルドと静的サイトの書き出しは[ビルド手順](docs/guide/local.md)をご覧ください。ダウンロードしたアプリがシステムの検証に失敗した場合は、配布元と署名を確認してください。

エディターの検証に失敗した場合は、変更内容を別途保存し、同じコミットから `dist/` を復元してください。バックアップの手順は[保守メモ](MAINTENANCE.md)にあります。

## サポート

1. PacBao があなたの生活に楽しみをもたらしたなら、サポートしていただけると嬉しいです。
 <p align="center">
         <img src="https://github.com/Sjj1024/PacBao/raw/main/docs/static/imgs/pay.webp" />
 </p>

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=Sjj1024/PacBao&type=Date)](https://www.star-history.com/#Sjj1024/PacBao&Date)
