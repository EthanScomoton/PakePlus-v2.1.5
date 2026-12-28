// Build with a per-process base. Never edit docs/.vitepress/config.ts.
const path = require('node:path')
const {spawnSync} = require('node:child_process')
const root = path.resolve(__dirname,'..')
const args = process.argv.slice(2)
const env = {...process.env}
while(args.length) {
    const option = args.shift()
    if (option === '--offline') env.PAKE_DOCS_OFFLINE='1'
    else if (option === 'gitBase') env.PAKE_DOCS_BASE='/PakePlus/'
    else if (option === '--base' && args[0]) env.PAKE_DOCS_BASE=args.shift()
    else throw new Error('Usage: node scripts/gitpress.cjs [--offline] [--base /project/]')
}
const cli = path.join(root,'node_modules/vitepress/bin/vitepress.js')
const result = spawnSync(process.execPath,[cli,'build','docs'],{cwd:root,env,stdio:'inherit'})
if (result.error) throw result.error
process.exitCode = result.status ?? 1
