const fs = require('node:fs/promises')
const path = require('node:path')
const sharp = require('sharp')
const png2icons = require('png2icons')

async function createIcon(source, destination) {
    const sourceStat = await fs.stat(source)
    const existing = await fs.lstat(destination).catch(error=>{
        if (error.code !== 'ENOENT') throw error
    })
    if (existing && (!existing.isFile() ||
        (existing.dev === sourceStat.dev && existing.ino === sourceStat.ino))) {
        throw new Error('Select a separate ICNS output file')
    }
    const input = await fs.readFile(source)
    if ((await sharp(input).metadata()).format !== 'png') throw new Error('Expected a PNG source')
    const background = {r:0, g:0, b:0, alpha:0}
    const mask = Buffer.from('<svg width="824" height="824" xmlns="http://www.w3.org/2000/svg"><rect width="824" height="824" rx="200" ry="200"/></svg>')
    const rounded = await sharp(input)
        .resize({width:824,height:824,fit:'contain',background}).ensureAlpha()
        .composite([{input:mask,blend:'dest-in'}]).png().toBuffer()
    const png = await sharp(rounded)
        .extend({top:100,bottom:100,left:100,right:100,background}).png().toBuffer()
    const icns = png2icons.createICNS(png,1,0)
    if (!icns || icns.length <= 8 || icns.toString('ascii',0,4) !== 'icns' ||
        icns.readUInt32BE(4) !== icns.length) throw new Error('Invalid ICNS output')
    const parent = path.dirname(destination)
    const stage = await fs.mkdtemp(path.join(parent,'.pake-icon-'))
    try {
        const next = path.join(stage,'icon.icns')
        await fs.writeFile(next,icns,{flag:'wx'})
        await fs.rename(next,destination)
    } finally {
        await fs.rm(stage,{recursive:true,force:true})
    }
}

module.exports = {createIcon}
if (require.main === module) {
    const input = process.argv[2] ?? path.join(__dirname,'../app-icon.png')
    const output = process.argv[3] ?? path.join(__dirname,'../src-tauri/icons/icon.icns')
    createIcon(input,output).then(()=>console.log('Created',output)).catch(error=>{
        console.error('Icon creation failed:',error.message)
        process.exitCode=1
    })
}
