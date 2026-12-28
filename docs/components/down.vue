<script setup>
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { data } from '../static/js/releases.data.ts'
import { releasePage } from '../static/js/releases.mjs'

const { lang, page } = useData()
const zh = computed(() => lang.value.startsWith('zh'))
const embedded = computed(() => page.value.relativePath.includes('guide/'))
const release = data.release
const systems = [
    { name: 'macOS', id: 'mac', files: [['macArm','Apple Silicon'],['macIntel','Intel']] },
    { name: 'Windows', id: 'windows', files: [['winIntel','x64'],['winArm','ARM64']] },
    { name: 'Linux', id: 'linux', files: [['deb','DEB'],['rpm','RPM'],['image','AppImage']] },
].map(system => ({
    ...system,
    files: system.files.map(([id,label]) => ({id,label,url:release?.assets[id]})).filter(file => file.url),
}))
const web = ['https://web.pakeplus.com/', 'https://pacbao.vercel.app/', 'https://pakeplus.netlify.app/', 'https://ppweb.pages.dev/']
</script>

<template>
    <section :class="['downloads',{embedded}]" aria-labelledby="download-title">
        <h1 id="download-title">{{ zh ? '下载 PakePlus' : 'Download PakePlus' }}</h1>
        <p v-if="release" class="summary">
            {{ zh ? '构建文档时查到的上游正式版' : 'Upstream release at the time this site was built' }}
            <a :href="release.url">v{{ release.version }}</a>
        </p>
        <p v-else class="summary">
            {{ zh ? '未获取到版本清单。请在 GitHub 发布页按系统和芯片选择安装包。' :
                'Release details are unavailable. Choose a file for your system and chip on GitHub.' }}
        </p>
        <div class="systems">
            <div v-for="system in systems" :key="system.name" class="system">
                <h2>{{ system.name }}</h2>
                <div v-if="system.files.length" class="files">
                    <a v-for="item in system.files" :key="item.id" :href="item.url"
                        :aria-label="system.name+' '+item.label">{{ item.label }}</a>
                </div>
                <span v-else>{{ system.id === 'mac' ? 'Apple Silicon · Intel' :
                    system.id === 'windows' ? 'x64 · ARM64' : 'DEB · RPM · AppImage' }}</span>
            </div>
        </div>
        <div class="actions">
            <a :href="releasePage" class="primary">{{ zh ? '查看 GitHub 发布页' : 'Browse releases on GitHub' }}</a>
            <a :href="withBase(zh ? '/zh/guide/local' : '/guide/local')">{{ zh ? '从本分支构建' : 'Build this branch' }}</a>
        </div>
        <p class="note">
            {{ zh ? '下载链接指向上游项目。本分支只提供源码与构建说明。' :
                'Downloads come from the upstream project. This branch provides code and build instructions.' }}
        </p>
        <details>
            <summary>{{ zh ? '网页版测试入口' : 'Web beta sites' }}</summary>
            <ul><li v-for="url in web" :key="url"><a :href="url" target="_blank" rel="noopener noreferrer">{{ url }}</a></li></ul>
        </details>
    </section>
</template>

<style scoped>
.downloads {
    --row-gap: 16px;
    --tap: 44px;
    --rule: 1px solid var(--vp-c-divider);
    width: min(720px, calc(100% - 40px));
    margin: clamp(32px, 7vw, 80px) auto;
    color: var(--vp-c-text-1);
    line-height: 1.6;
}
.downloads.embedded { width: 100%; margin: 0; }
.downloads h1 { font-size: clamp(26px, 4vw, 36px); font-weight: 650; line-height: 1.2; letter-spacing: -.02em; }
.downloads .summary { margin: 12px 0 28px; }
.downloads .summary, .downloads .note, .system span { color: var(--vp-c-text-2); }
.downloads a { text-decoration: underline; text-underline-offset: 3px; color: var(--vp-c-brand-1); }
.system {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 4px var(--row-gap);
    border-top: var(--rule);
    min-height: 76px;
    padding: 12px 0;
}
.system h2 { font-size: 18px; font-weight: 600; margin: 0; border: 0; padding: 0; }
.systems { border-bottom: var(--rule); }
.files, .actions { display: flex; flex-wrap: wrap; gap: 4px var(--row-gap); align-items: center; }
.files a, .actions a, .downloads summary, .downloads li a {
    display: inline-flex;
    align-items: center;
    min-height: var(--tap);
    min-width: var(--tap);
    justify-content: center;
}
.actions { margin: 24px 0 12px; gap: 8px 24px; }
.actions a.primary {
    background: var(--vp-button-brand-bg);
    color: var(--vp-button-brand-text);
    border-radius: 8px;
    padding: 0 16px;
    text-decoration: none;
    font-weight: 550;
}
.downloads .note { margin: 0; font-size: 14px; }
.downloads details { margin-top: 24px; border-top: var(--rule); padding-top: 8px; }
.downloads summary { cursor: pointer; display: list-item; line-height: var(--tap); }
.downloads :focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 3px; }
.downloads li a { overflow-wrap: anywhere; }
@media (max-width: 520px) {
    .system { align-items: start; flex-direction: column; justify-content: center; }
    .files { gap: 4px 24px; }
    .files a { justify-content: flex-start; }
    .actions { gap: 8px 16px; }
}
@media (hover: hover) {
    .downloads .primary:hover { background: var(--vp-button-brand-hover-bg); }
    .downloads a:hover { text-decoration-thickness: 2px; }
}
</style>
