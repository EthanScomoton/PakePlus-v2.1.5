import test from 'node:test'
import assert from 'node:assert/strict'
import {releasePage, selectRelease, loadRelease} from '../docs/static/js/releases.mjs'

const tag='PakePlus-v3.4.5'
const asset=name=>({name,browser_download_url:releasePage+'/download/'+tag+'/'+name})
const release={
    tag_name:tag,html_url:releasePage+'/tag/'+tag,draft:false,prerelease:false,
    assets:['PakePlus_3.4.5_aarch64.dmg','PakePlus_3.4.5_x64.dmg','PakePlus_3.4.5_arm64_en-US.msi',
        'PakePlus_3.4.5_x64_en-US.msi','PakePlus_3.4.5_amd64.AppImage',
        'PakePlus_3.4.5_amd64.deb','PakePlus-3.4.5-1.x86_64.rpm','PakePlus_3.4.5_amd64.deb.sig'].map(asset)
}
test('direct files match the release, platform and architecture',async()=>{
    const result=await loadRelease({fetchImpl:async()=>Response.json(release)})
    assert.equal(result.version,'3.4.5')
    assert.equal(Object.keys(result.assets).length,7)
    assert.equal(result.assets.macArm,release.assets[0].browser_download_url)
    assert.equal(result.assets.winIntel,release.assets[3].browser_download_url)
    assert.equal(result.assets.deb,release.assets[5].browser_download_url)
    assert.equal(result.assets.rpm,release.assets[6].browser_download_url)
})
test('partial release, changed host, wrong version and duplicate files',()=>{
    const other={...release.assets[1],browser_download_url:'https://example.org/fake.dmg'}
    const stale=asset('PakePlus_0.5.17_x64.dmg')
    let partial=selectRelease({...release,assets:[release.assets[0],other,stale]})
    assert.deepEqual(Object.keys(partial.assets),['macArm'])
    partial=selectRelease({...release,assets:[release.assets[0],release.assets[0]]})
    assert.equal(partial.assets.macArm,null)
    for(const input of [null,{},[],{...release,prerelease:true},{...release,draft:true},
        {...release,html_url:'https://example.org/'}])assert.equal(selectRelease(input),null)
})
test('offline skips the request and other failures never advertise a stale version',async()=>{
    let calls=0
    const fetchImpl=async()=>{calls++;throw new Error('not available')}
    assert.equal(await loadRelease({offline:true,fetchImpl}),null)
    assert.equal(calls,0)
    assert.equal(await loadRelease({fetchImpl}),null)
    assert.equal(calls,1)
    assert.equal(await loadRelease({fetchImpl:async()=>new Response('bad',{status:403})}),null)
    assert.equal(await loadRelease({fetchImpl:async()=>new Response('bad')}),null)
})
