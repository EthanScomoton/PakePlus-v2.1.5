// Explicit language choices, path, query and hash belong to the visitor.
async function showNotice() {
    const response = await fetch(new URL('./ppnotes.json', import.meta.url), {
        signal: AbortSignal.timeout(5000), redirect: 'error',
    })
    if (!response.ok) return
    const notice = await response.json()
    if (notice?.show !== true) return
    const zh = document.documentElement.lang.startsWith('zh')
    const message = zh ? notice.zh : notice.en
    if (typeof message !== 'string' || !message.trim()) return
    const dialog = document.createElement('dialog')
    dialog.className = 'pp-notice'
    dialog.setAttribute('aria-labelledby','pp-notice-title')
    const heading = document.createElement('h2')
    heading.id = 'pp-notice-title'
    heading.textContent = zh ? 'PakePlus 公告' : 'PakePlus notice'
    const text = document.createElement('p')
    text.textContent = message
    dialog.append(heading,text)
    if (typeof notice.openUrl === 'string' && notice.openUrl) {
        try {
            const url = new URL(notice.openUrl)
            if (url.protocol === 'https:' && !url.username && !url.password && !url.port &&
                (url.hostname === 'www.pakeplus.com' ||
                    (url.hostname === 'github.com' && url.pathname.startsWith('/Sjj1024/PakePlus/')))) {
                const link = document.createElement('a')
                link.href = url.href
                link.target = '_blank'
                link.rel = 'noopener noreferrer'
                link.textContent = zh ? '查看详情' : 'Read more'
                dialog.append(link)
            }
        } catch { /* The text is still usable without a link. */ }
    }
    const close = document.createElement('button')
    close.textContent = zh ? '关闭' : 'Close'
    close.addEventListener('click',()=>dialog.close())
    dialog.addEventListener('close',()=>dialog.remove(),{once:true})
    dialog.append(close)
    document.body.append(dialog)
    dialog.showModal()
    close.focus()
}
showNotice().catch(()=>{}) // Optional local notice. The page is independent of it.
