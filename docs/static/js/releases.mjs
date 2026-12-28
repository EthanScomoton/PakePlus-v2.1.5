export const releasePage = 'https://github.com/Sjj1024/PakePlus/releases'
const endpoint = 'https://api.github.com/repos/Sjj1024/PakePlus/releases/latest'
const formats = {
    macArm: /_aarch64\.dmg$/,
    macIntel: /_x64\.dmg$/,
    winIntel: /_x64_en-US\.msi$/,
    winArm: /_arm64_en-US\.msi$/,
    deb: /_amd64\.deb$/,
    rpm: /\.x86_64\.rpm$/,
    image: /_amd64\.AppImage$/,
}

export function selectRelease(info) {
    if (!info || info.prerelease !== false || info.draft !== false ||
        typeof info.tag_name !== 'string' || !/^PakePlus-v\d+\.\d+\.\d+$/.test(info.tag_name) ||
        info.html_url !== releasePage+'/tag/'+info.tag_name || !Array.isArray(info.assets)) return null
    const assets = {}
    const version = info.tag_name.slice('PakePlus-v'.length)
    for (const asset of info.assets) {
        if (!asset || typeof asset.name !== 'string' ||
            !/^PakePlus[_-][a-zA-Z0-9._-]+$/.test(asset.name) ||
            !(asset.name.startsWith('PakePlus_'+version+'_') || asset.name.startsWith('PakePlus-'+version+'-')) ||
            asset.browser_download_url !== releasePage+'/download/'+info.tag_name+'/'+asset.name) continue
        for (const [key,pattern] of Object.entries(formats)) {
            if (pattern.test(asset.name)) {
                assets[key] = key in assets ? null : asset.browser_download_url
            }
        }
    }
    return {version, url:info.html_url, assets}
}

export async function loadRelease({offline=false, fetchImpl=fetch}={}) {
    if (offline) return null
    try {
        const response = await fetchImpl(endpoint,{
            headers: {Accept:'application/vnd.github+json','User-Agent':'PakePlus-docs'},
            signal: AbortSignal.timeout(8000), redirect:'error',
        })
        if (!response.ok) return null
        return selectRelease(await response.json())
    } catch {
        return null
    }
}
