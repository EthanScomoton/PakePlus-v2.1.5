// Included as source in the verified archive by compat.mjs. Each function is
// self-contained. Pass all browser and GitHub dependencies explicitly.
export function githubRequest(request, url, token) {
    const target = new URL(url, 'https://api.github.com')
    const headers = request.headers
    const github = target.origin === 'https://api.github.com'
    if (target.username || target.password) throw new Error('Unexpected URL credentials')
    for (const name of Object.keys(headers)) {
        if (name.toLowerCase() === 'authorization' && !github) delete headers[name]
    }
    if (github && token && !Object.keys(headers).some(k => k.toLowerCase() === 'authorization' && headers[k])) {
        headers.Authorization = 'Bearer ' + token
    }
    headers['Content-Length'] = undefined
    request.url = target.href
    return request
}

export async function readTemplates(api, store, suffix, template) {
    const owner = store.userInfo.login
    const refs = {}
    const platforms = [['desktop','mainRepo'],['ios','iosRepo'],['android','androidRepo']]
    if (!/^[A-Za-z0-9-]+$/.test(owner) || !['','Private'].includes(suffix)) return false
    const checks = platforms.flatMap(([platform,key]) => {
        const repo = store.repoName(store.ppnotes[key],suffix)
        return [['main','Main'],[template,'Web']].map(async ([branch,label]) => {
            if (!/^[\w.-]+$/.test(repo)) return false
            const response = await api.getCommitShaRef(owner,repo,branch,store.token)
            const sha = response.data?.sha
            if (response.status !== 200 || !/^[0-9a-f]{40}$/.test(sha)) return false
            refs[platform+label+suffix] = sha
            return true
        })
    })
    return (await Promise.all(checks)).every(Boolean) ? refs : false
}

// Verify all three targets before the first write. Never "roll back" by
// deleting a remote ref that may already contain someone else's changes.
export async function createProjectRefs(api, owner, branch, targets, isPrivate, template) {
    if (!/^[A-Za-z0-9-]+$/.test(owner) || !/^[A-Za-z][A-Za-z0-9]*$/.test(branch)
        || /^(main|web\d*)$/i.test(branch) || targets.length !== 3
        || !targets.every(repo => /^[\w.-]+$/.test(repo))
        || new Set(targets.map(repo => repo.toLowerCase())).size !== 3) return false
    const source = await Promise.all(targets.map(async repo => {
        const info = await api.getRepository(owner,repo)
        if (info.status !== 200 || info.data?.private !== isPrivate
            || info.data.full_name?.toLowerCase() !== (owner+'/'+repo).toLowerCase()) return false
        const ref = await api.getBranch(owner,repo,branch)
        if (ref.status !== 404) return false
        const response = await api.getCommitShaRef(owner,repo,template)
        const sha = response.data?.sha
        return response.status === 200 && /^[0-9a-f]{40}$/.test(sha) && sha
    }))
    if (!source.every(Boolean)) return false
    const ref = 'refs/heads/'+branch
    const results = await Promise.allSettled(targets.map(async (repo,index) => {
        const sha = source[index]
        const response = await api.createBranch(owner,repo,{ref,sha})
        return response.status === 201 && response.data?.ref === ref && response.data.object?.sha === sha
    }))
    return results.every(row => row.status === 'fulfilled' && row.value === true)
}
