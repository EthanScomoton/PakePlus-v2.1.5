import { test } from 'node:test'
import assert from 'node:assert/strict'
import { githubRequest, readTemplates, createProjectRefs } from '../scripts/account.mjs'
import { prepare } from '../scripts/desktop.mjs'
import { entry } from '../scripts/compat.mjs'

const owner = 'sample'
const targets = ['Desktop','iOS','Android']
const sha = 'a'.repeat(40)
const branch = 'Notes1'
function fixture() {
    const writes = []
    return {
        writes,
        async getRepository(user, repo) { return {status:200, data:{private:false, full_name:user+'/'+repo}} },
        async getBranch() { return {status:404} },
        async getCommitShaRef() { return {status:200, data:{sha}} },
        async createBranch(user, repo, data) {
            writes.push({user,repo,data})
            return {status:201, data:{ref:data.ref,object:{sha:data.sha}}}
        },
    }
}

test('send credentials only to the GitHub API origin',()=>{
    const route = (url,headers={})=>githubRequest({headers},url,'sample')
    assert.equal(route('/user').headers.Authorization,'Bearer sample')
    assert.equal(route('https://api.github.com:443/user',{Authorization:'manual'}).headers.Authorization,'manual')
    for (const url of ['https://github.com','https://example.org/github','http://api.github.com/user',
        'https://api.github.com:444','https://api.github.com.example.org','https://file.pacbao.com']) {
        const req = route(url,{authorization:'manual',Authorization:'manual'})
        assert.equal(req.headers.authorization,undefined)
        assert.equal(req.headers.Authorization,undefined)
    }
    assert.throws(()=>route('https://user@example.org/'),/credentials/)
})

test('check main and the versioned template as a single read-only set',async()=>{
    const api=fixture()
    const store={userInfo:{login:owner},ppnotes:{mainRepo:'Desktop',iosRepo:'iOS',androidRepo:'Android'},repoName:name=>name}
    const calls=[]
    api.getCommitShaRef=async (user,repo,ref)=>{
        calls.push([user,repo,ref])
        return {status:200,data:{sha}}
    }
    const refs=await readTemplates(api,store,'','web6')
    assert.deepEqual(calls,targets.flatMap(repo=>[[owner,repo,'main'],[owner,repo,'web6']]))
    assert.equal(Object.keys(refs).length,6)
    assert.equal(refs.desktopWeb,sha)
    api.getCommitShaRef=async (_,repo)=>({status:repo==='iOS'?404:200,data:{sha}})
    assert.equal(await readTemplates(api,store,'','web5'),false)
    assert.deepEqual(api.writes,[])
})

const create=(api,name=branch,repos=targets,privateOnly=false)=>createProjectRefs(api,owner,name,repos,privateOnly,'web6')

test('existing, invalid, mismatched or unavailable targets do not create any refs',async()=>{
    const api=fixture()
    for (const name of ['main','Web','web5','web6','a/b','']) assert.equal(await create(api,name),false)
    assert.equal(await create(api,branch,['Desktop','desktop','ios']),false)
    assert.equal(await create(api,branch,targets,true),false)
    api.getBranch=async (_,repo)=>({status:repo==='Android'?200:404})
    assert.equal(await create(api),false)
    api.getBranch=async ()=>({status:403})
    assert.equal(await create(api),false)
    api.getBranch=async ()=>({status:404})
    api.getCommitShaRef=async ()=>({status:200,data:{sha:'incomplete'}})
    assert.equal(await create(api),false)
    assert.deepEqual(api.writes,[])
})

test('all three refs must be confirmed, including the returned SHA',async()=>{
    const api=fixture()
    assert.equal(await create(api),true)
    assert.deepEqual(api.writes,targets.map(repo=>({user:owner,repo,data:{ref:'refs/heads/'+branch,sha}})))
    for (const bad of [
        async()=>({status:422}),
        async()=>({status:201,data:{ref:'refs/heads/other',object:{sha}}}),
        async()=>({status:201,data:{ref:'refs/heads/'+branch,object:{sha:'b'.repeat(40)}}}),
        async()=>{throw new Error('offline')},
    ]) {
        const client=fixture(), normal=client.createBranch
        client.createBranch=(user,repo,data)=>repo==='iOS'?bad():normal(user,repo,data)
        assert.equal(await create(client),false)
        assert.equal(client.writes.length,2)
    }
})

test('prepared home no longer auto-provisions projects or clears local data on login errors',()=>{
    const code=prepare().get(entry).toString()
    for (const removed of ['.forkAndStar(','.starProgect(','.deleteBuildYml(','.deleteBranch(','localStorage.clear()', 'eval(code)', 'devPassword=', 'Promise.all([createBranch(']) {
        assert.equal(code.includes(removed),false,removed)
    }
    assert.ok(code.includes('A.verifyUser(A.userInfo.verify)'))
    assert.ok(code.includes('A.projectList.length>=A.verifyInfo.repos'))
    assert.ok(code.includes('0===unref(A).verifyInfo.member'))
    assert.ok(code.includes('ElMessageBox.confirm(message'))
    assert.ok(code.includes('api.github.com'))
})
