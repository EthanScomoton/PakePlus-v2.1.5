import { loadRelease } from './releases.mjs'
export default {
    async load() {
        const result = await loadRelease({offline: process.env.PAKE_DOCS_OFFLINE === '1'})
        return {release: result}
    },
}
