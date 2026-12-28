import {test} from 'node:test'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import assert from 'node:assert/strict'
import {build,verify,prepare,serve} from '../scripts/desktop.mjs'

const project = fileURLToPath(new URL('..',import.meta.url))
function fixture(t) {
    const base = fs.mkdtempSync(path.join(os.tmpdir(),'Pake Test-'))
    t.after(()=>fs.rmSync(base,{recursive:true,force:true}))
    for(const item of ['dist','scripts/dist.sha256.json','package.json']) {
        fs.cpSync(path.join(project,item),path.join(base,item),{recursive:true})
    }
    return base
}

test('stage twice without touching packaged input or replacing edited output', t=>{
    const temp=fixture(t)
    assert.equal(build(temp),28)
    assert.equal(build(temp),28)
    const original=verify(temp)
    const prepared=prepare(temp)
    const differences=[]
    for (const [file,data] of prepared) {
        assert.deepEqual(fs.readFileSync(path.join(temp,'build/web',file)),data)
        if (!data.equals(original.get(file))) differences.push(file)
    }
    assert.deepEqual(differences.sort(),['assets/index-BRaG-InX.css','assets/index-D3afcmJv.js'])
    assert.deepEqual(verify(temp),original)
    const html=path.join(temp,'build/web/index.html')
    fs.writeFileSync(html,'mine')
    assert.throws(()=>build(temp),/index.html/)
    assert.equal(fs.readFileSync(html,'utf8'),'mine')
})

test('modified, missing, added and linked files fail before creating output',t=>{
    const base=fixture(t)
    const index=path.join(base,'dist/index.html')
    const data=fs.readFileSync(index)
    fs.appendFileSync(index,' ')
    assert.throws(()=>build(base),/Unexpected content/)
    fs.unlinkSync(index)
    assert.throws(()=>build(base),/missing/)
    fs.writeFileSync(index,data)
    const unexpected=path.join(base,'dist/extra')
    fs.writeFileSync(unexpected,'extra')
    assert.throws(()=>build(base),/Unexpected/)
    fs.unlinkSync(unexpected)
    if (process.platform === 'win32') fs.symlinkSync(path.dirname(index),unexpected,'junction')
    else fs.symlinkSync(index,unexpected,'file')
    assert.throws(()=>build(base),/Unexpected/)
    assert.equal(fs.existsSync(path.join(base,'build')),false)
})

test('loopback preview serves exactly the approved files and supports HEAD', async t=>{
    const files=prepare()
    const server=serve(files,0)
    await once(server,'listening')
    t.after(()=>server.close())
    const addr=server.address()
    assert.equal(addr.address,'127.0.0.1')
    const url='http://127.0.0.1:'+addr.port
    for(const [file,content] of files) {
        const response=await fetch(url+'/'+file+'?version=test')
        assert.equal(response.status,200)
        assert.deepEqual(Buffer.from(await response.arrayBuffer()),content)
    }
    const index=await fetch(url+'/',{method:'HEAD'})
    assert.equal(Number(index.headers.get('content-length')),files.get('index.html').length)
    assert.equal(await index.text(),'')
    assert.equal((await fetch(url+'/src-tauri/Cargo.toml')).status,404)
    assert.equal((await fetch(url+'/%')).status,400)
    assert.equal((await fetch(url+'/',{method:'POST'})).status,405)
})

test('compatibility edits are versioned, checked and leave the original distribution intact',async ()=>{
    const {adapt,entry}=await import('../scripts/compat.mjs')
    const original=verify()
    for (const version of ['2.1.3','2.1.5']) {
        const result=adapt(original,version).get(entry).toString()
        assert.ok(result.includes('version$1="'+version+'"'))
        for (const command of ['build_local','preview_from_config','reveal_output','download_file']) {
            assert.ok(result.includes('invoke("'+command+'"'))
        }
        for (const fragment of ['invoke("run_command"','await commApi.getPPNotes()', 'G({tagId:', 'rhscript.txt','G-W5GKHM0893']) {
            assert.ok(!result.includes(fragment),fragment)
        }
        assert.match(original.get(entry).toString(),/version\$1="2\.1\.3"/)
    }
    assert.throws(()=>adapt(original,'0.0.0'),/Unreviewed/)
    const changed=new Map(original)
    changed.set(entry,Buffer.concat([original.get(entry),original.get(entry)]))
    assert.throws(()=>adapt(changed,'2.1.5'),/structure/)
    changed.set(entry,Buffer.concat([original.get(entry),Buffer.from("const )")]))
    assert.throws(()=>adapt(changed,'2.1.5'),/syntax/)
})
