import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createIcon} from '../scripts/creatIcon.cjs'

const root=fileURLToPath(new URL('..',import.meta.url))
const source=path.join(root,'app-icon.png')
test('ICNS conversion only publishes validated output', async t=>{
    const folder=fs.mkdtempSync(path.join(os.tmpdir(),'icon check '))
    t.after(()=>fs.rmSync(folder,{recursive:true,force:true}))
    const icon=path.join(folder,'icon.icns')
    fs.writeFileSync(icon,'before')
    const cli=path.join(root,'scripts/creatIcon.cjs')
    const result=spawnSync(process.execPath,[cli,path.join(folder,'missing.png'),icon])
    assert.equal(result.status,1)
    assert.equal(fs.readFileSync(icon,'utf8'),'before')
    await assert.rejects(createIcon(icon,icon),/separate/)
    const bad=path.join(folder,'bad')
    fs.writeFileSync(bad,'wrong format')
    await assert.rejects(createIcon(bad,icon))
    assert.equal(fs.readFileSync(icon,'utf8'),'before')
    await createIcon(source,icon)
    const data=fs.readFileSync(icon)
    assert.equal(data.toString('ascii',0,4),'icns')
    assert.equal(data.readUInt32BE(4),data.length)
    assert.deepEqual(fs.readdirSync(folder).sort(),['bad','icon.icns'])
})
const endpoint='https://demo.invalid/gh/example/PakePlus/releases/download/v1/App.dmg'
function worker(fetch) {
    let handler
    const register=(event,fn)=>{assert.equal(event,'fetch');handler=fn}
    vm.runInNewContext(fs.readFileSync(path.join(root,'scripts/cfproxy.js'),'utf8'),
        {fetch,URL,Headers,Response,AbortSignal,addEventListener:register})
    return (url=endpoint,options={})=>new Promise(resolve=>handler({request:new Request(url,options),respondWith:resolve}))
}
test('worker accepts only public GitHub release reads',async ()=>{
    let calls=0
    const request=worker(()=>{calls++;throw Error()})
    assert.equal((await request(endpoint,{method:'POST'})).status,405)
    assert.equal((await request(endpoint,{headers:{Authorization:'test'}})).status,400)
    assert.equal((await request(endpoint,{headers:{Range:'multiple'}})).status,416)
    for(const url of [endpoint+'?query=1',endpoint.replace('PakePlus','other'),endpoint.replace('/download/','/other/'),endpoint+'/more']) {
        assert.equal((await request(url)).status,400)
    }
    assert.equal(calls,0)
})
test('worker keeps range support and discards private headers in both directions',async ()=>{
    const calls=[]
    const request=worker(async(url,opts)=>{
        calls.push([url,opts.method,opts.redirect,Object.fromEntries(opts.headers)])
        if(calls.length===1)return Response.redirect('https://release-assets.githubusercontent.com/download')
        return new Response('part',{status:206,headers:{'Set-Cookie':'ignored','Content-Range':'bytes 0-3/9'}})
    })
    const out=await request(endpoint,{headers:{Cookie:'ignored',Range:'bytes=0-3'}})
    assert.equal(out.status,206)
    assert.equal(await out.text(),'part')
    assert.equal(out.headers.get('Set-Cookie'),null)
    assert.equal(out.headers.get('Content-Range'),'bytes 0-3/9')
    assert.equal(calls[0][0],'https://github.com/example/PakePlus/releases/download/v1/App.dmg')
    assert.equal(calls.length,2)
    for (const [,method,redirect,headers] of calls) {
        assert.equal(method,'GET')
        assert.equal(redirect,'manual')
        assert.deepEqual(headers,{range:'bytes=0-3','user-agent':'PakePlus-release-reader'})
    }
})
test('worker declines unrelated redirects and propagates missing resources',async()=>{
    let calls=0
    const outside=worker(async()=>{calls++;return Response.redirect('https://other.invalid/file')})
    assert.equal((await outside()).status,502)
    assert.equal(calls,1)
    const missing=worker(async()=>new Response(null,{status:404}))
    assert.equal((await missing()).status,404)
    const head=worker(async()=>new Response(null,{status:200}))
    assert.equal((await head(endpoint,{method:'HEAD'})).body,null)
})
