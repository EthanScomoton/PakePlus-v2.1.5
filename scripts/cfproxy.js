// Cloudflare Worker, classic service-worker format. Only public PakePlus
// release files are supported. Never relay cookies, tokens or request bodies.
addEventListener('fetch', event => event.respondWith(handleRequest(event.request)))

const release = /^\/(?:gh|github)\/([A-Za-z0-9][A-Za-z0-9-]{0,38}\/PakePlus(?:-(?:Android|iOS))?\/releases\/(?:latest\/download|download\/[a-zA-Z0-9_+-][a-zA-Z0-9_+.-]{0,127})\/[A-Za-z0-9_+-][A-Za-z0-9_+.-]{0,239})$/
const cdn = new Set(['release-assets.githubusercontent.com','objects.githubusercontent.com'])

async function handleRequest(request) {
    if (!['GET','HEAD'].includes(request.method)) {
        return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}})
    }
    const url = new URL(request.url)
    const match = release.exec(url.pathname)
    if (!match || url.search || url.username || url.password || request.headers.has('Authorization')) {
        return new Response(null,{status:400})
    }
    const headers = new Headers({'User-Agent':'PakePlus-release-reader'})
    const range = request.headers.get('Range')
    if (range) {
        if (!/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) return new Response(null,{status:416})
        headers.set('Range',range)
    }
    const options = {method:request.method, headers, redirect:'manual',signal:AbortSignal.timeout(30000)}
    try {
        let target = new URL('https://github.com/' + match[1])
        for (let redirects=0;redirects<=3;redirects++) {
            const upstream = await fetch(target.toString(),options)
            if ([301,302,303,307,308].includes(upstream.status)) {
                const location = upstream.headers.get('location')
                await upstream.body?.cancel()
                if (!location) break
                target = new URL(location,target)
                if (target.protocol !== 'https:' || target.username || target.password || target.port ||
                    (!cdn.has(target.hostname) && !(target.hostname==='github.com' &&
                      target.pathname.startsWith('/'+match[1].split('/releases/')[0]+'/releases/download/')))) break
                continue
            }
            if (![200,206,304].includes(upstream.status)) {
                await upstream.body?.cancel()
                return new Response(null, {status:[404,416,429].includes(upstream.status)?upstream.status:502})
            }
            const safe = new Headers({
                'Access-Control-Allow-Origin':'*',
                'X-Content-Type-Options':'nosniff',
                'Content-Type':'application/octet-stream',
                'Content-Disposition':'attachment; filename="'+match[1].split('/').at(-1)+'"',
                'Cache-Control':upstream.status===200?'public, max-age=60':'no-store',
            })
            for (const key of ['Last-Modified','ETag','Content-Range','Accept-Ranges']) {
                const value=upstream.headers.get(key)
                if(value)safe.set(key,value)
            }
            return new Response(request.method==='HEAD'?null:upstream.body,{status:upstream.status,headers:safe})
        }
    } catch {
        // Never expose an upstream asset's temporary URL.
    }
    return new Response(null,{status:502})
}
