<script setup>
import DefaultTheme from 'vitepress/theme'
import { useData, withBase } from 'vitepress'
import { computed } from 'vue'
const { lang, page } = useData()
const zh = computed(() => lang.value.startsWith('zh'))
const archived = computed(() => /^(zh\/)?(guide|question)\//.test(page.value.relativePath)
    && !/\/(local|down)\.md$/.test(page.value.relativePath))
</script>

<template>
    <DefaultTheme.Layout>
        <template #doc-before>
            <aside v-if="archived" class="branch-info">
                {{ zh ? '这是上游历史文档。本分支限制了网页调用本机命令，也不自动发布软件。' :
                    'Archived upstream guide. This branch limits native commands and does not publish automatically.' }}
                <a :href="withBase(zh ? '/zh/guide/local' : '/guide/local')">
                    {{ zh ? '查看本分支说明' : 'Read the branch guide' }}
                </a>
            </aside>
        </template>
    </DefaultTheme.Layout>
</template>
