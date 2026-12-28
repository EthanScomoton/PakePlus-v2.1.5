import { githubRequest, readTemplates, createProjectRefs } from './account.mjs'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

// The two repositories contain the same prebuilt editor and no Vue entry source.
// Only run this adapter after verifying every input against dist.sha256.json.
// Delimiters must be unique: a different bundle requires a fresh review.
export const entry = 'assets/index-D3afcmJv.js'

export function adapt(input, version) {
    if (!['2.1.3','2.1.5'].includes(version)) throw new Error('Unreviewed package version')
    const files = new Map(input)
    let code = files.get(entry).toString('utf8')
    const locate = (pattern) => {
        const start = code.indexOf(pattern)
        if (start < 0 || start !== code.lastIndexOf(pattern)) {
            throw new Error('Unexpected editor structure near ' + pattern.slice(0,40))
        }
        return start
    }
    function replace(pattern, text) {
        const start = locate(pattern)
        code = code.slice(0,start) + text + code.slice(start + pattern.length)
    }
    function between(first, end, value) {
        const start = locate(first)
        const next = locate(end)
        if (next <= start) throw new Error('Unexpected editor block order')
        code = code.slice(0,start) + value + code.slice(next)
    }

    replace('version$1="2.1.3"', 'version$1=' + JSON.stringify(version))
    // Preserve the host's recovery message across the first Vue navigation.
    replace('getCurrentWindow().setTitle("PakePlus")',
            'getCurrentWindow().title().then(title=>{if(!title.endsWith("Layout not saved"))getCurrentWindow().setTitle("PakePlus")})')
    // Keep the web entry usable on a narrow screen without redirecting it to a remote site.
    replace('if(window.onerror=function(e,t,A,a,r){return!1},isMobile()&&!isTauri)return void(window.location.href="https://ppofficial.pages.dev/");','')
    const key = 'role:"button",tabindex:"0",onKeydown:event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();event.currentTarget.click()}}'
    replace('class:"project",onClick:p}', 'class:"project",onClick:p,"aria-label":unref(a)("newProject"),'+key+'}')
    // Tell the precompiled Vue render function that aria-label changes with
    // the locale. The original static add button had no dynamic properties.
    replace('1))])]),createVNode(B,{placement:"top"',
        '1))],8,["aria-label"])]),createVNode(B,{placement:"top"')
    replace('class:"project",key:e.id,onClick:', 'class:"project",key:e.id,'+key+',onClick:')
    replace('class:"iconfont setIcon"}', 'class:"iconfont setIcon","aria-label":"Settings / 设置",'+key+'}')
    replace('class:"iconfont githubIcon"}', 'class:"iconfont githubIcon","aria-label":"GitHub",'+key+'}')
    replace('class:"dropdownLink"},[createBaseVNode("span",{class:"iconfont themeIcon"}',
            'class:"dropdownLink","aria-label":"Theme / 主题"},[createBaseVNode("span",{class:"iconfont themeIcon"}')
    replace('_hoisted_6$7={class:"dropdownLink"}', '_hoisted_6$7={class:"dropdownLink","aria-label":"Language / 语言"}')
    replace('else oneMessage.error(a("webNotStable"));','else oneMessage.info(a("webNotStable"));')
    const descriptions = [
        '私密项目仅限获授权的人访问，公开项目对所有人可见。请勿将密钥或个人资料放入打包文件。',
        'Only authorized users can access private projects. Public projects are visible to everyone. Keep credentials and personal data out of app files.',
        '私密專案僅限獲授權的人存取，公開專案對所有人可見。請勿把金鑰或個人資料放入打包檔案。',
        '非公開プロジェクトを閲覧できるのは権限を持つ人だけです。公開プロジェクトは誰でも閲覧できます。鍵や個人情報を含めないでください。',
        '비공개 프로젝트는 권한이 있는 사용자만 볼 수 있습니다. 공개 프로젝트는 누구나 볼 수 있습니다. 키와 개인정보를 포함하지 마세요.',
    ]
    let locale = 0
    code = code.replace(/createProjectTips:"[^"]*"/g, () => 'createProjectTips:' + JSON.stringify(descriptions[locale++]))
    if (locale !== descriptions.length) throw new Error('Unexpected editor locales')
    // The archived home view used a 404 to create three repositories and star
    // their upstreams. Opening a project could also create branches. Keep the
    // original entitlement check but do not write to GitHub on either path.
    const template = version === '2.1.3' ? 'web5' : 'web6'
    function localized(key, strings) {
        let index = 0
        const pattern = new RegExp('\\b' + key + ':"[^"]*"', 'g')
        code = code.replace(pattern, () => key + ':' + JSON.stringify(strings[index++]))
        if (index !== strings.length) throw new Error('Unexpected translations for ' + key)
    }
    localized('projectTips', [
        '新建项目，选择网址或本地网页。',
        'Create a project from a URL or local site.',
        '建立專案，選擇網址或本機網頁。',
        'URL またはローカルサイトから作成します。',
        'URL 또는 로컬 웹사이트로 프로젝트를 만드세요.',
    ])
    localized('tokenNotes', [
        '登录会读取 GitHub 账号、邮箱和现有分支，并向 PakePlus 校验服务发送邮箱摘要。令牌保存在本机。继续登录？',
        'Sign-in reads your GitHub account, email and existing branches. An email hash is sent to PakePlus for verification. The token is stored on this device. Continue?',
        '登入會讀取 GitHub 帳號、信箱及現有分支，並將信箱摘要傳至 PakePlus 驗證服務。權杖保存在本機。繼續登入？',
        'GitHub アカウント、メール、既存ブランチを読み込み、メールのハッシュを PakePlus に送信して確認します。トークンは端末に保存されます。続けますか？',
        'GitHub 계정, 이메일과 기존 브랜치를 읽고 이메일 해시를 PakePlus로 보내 확인합니다. 토큰은 이 기기에 저장됩니다. 계속할까요?',
    ])
    const missing = [
        '无法读取三个仓库的 main 和 ' + template + ' 分支，请检查仓库和令牌权限。',
        'Check repository access and the main and ' + template + ' branches in all three repositories.',
        '無法讀取三個儲存庫的 main 和 ' + template + ' 分支，請檢查權限。',
        '3 つのリポジトリの main と ' + template + ' ブランチとアクセス権を確認してください。',
        '세 저장소의 main 및 ' + template + ' 브랜치와 접근 권한을 확인하세요.',
    ]
    localized('initError',missing)
    localized('initErrorTips',missing.slice(0,1))
    localized('confirmDelProject',[
        '从本机移除这个项目？原文件和 GitHub 分支都会保留。',
        'Remove the local project? Original files and GitHub branches will be kept.',
        '從本機移除這個專案？原始檔案和 GitHub 分支都會保留。',
        'この端末から削除しますか？元のファイルと GitHub のブランチは保持されます。',
        '이 기기에서 프로젝트를 지울까요? 원본 파일과 GitHub 브랜치는 유지됩니다.',
    ])
    const prompts = [
        ['本地新建','未登录。项目只保存在这台设备上。','在以下三个仓库新建同名分支？','分支未全部建成。请检查三个仓库的权限、可见性和已有分支。'],
        ['Create locally','Signed out. The project stays on this device.','Create this branch in all three repositories?','Could not confirm all branches. Check permissions, visibility and existing refs in all three repositories.'],
        ['在本機建立','尚未登入。專案只保存在這台裝置上。','在以下三個儲存庫建立同名分支？','未能確認全部分支。請檢查三個儲存庫的權限、可見性和現有分支。'],
        ['端末で作成','未ログインのため、この端末にのみ保存します。','3 つのリポジトリに同名のブランチを作成しますか？','全ブランチを確認できません。権限、公開設定、既存のブランチを確認してください。'],
        ['로컬에서 만들기','로그아웃 상태입니다. 프로젝트는 이 기기에만 저장됩니다.','세 저장소에 이 브랜치를 만드시겠어요?','모든 브랜치를 확인하지 못했습니다. 세 저장소의 권한, 공개 설정 및 기존 브랜치를 확인하세요.'],
    ]
    let lang = 0
    code = code.replace(/\bnewProject:"[^"]*"/g, original => {
        const [localCreate,localProjectTip,confirmRefs,refFailure] = prompts[lang++]
        return original + ',' + JSON.stringify({localCreate,localProjectTip,confirmRefs,refFailure}).slice(1,-1)
    })
    if (lang !== prompts.length) throw new Error('Unexpected number of dialogs')

    replace('baseURL$1="https://github.com"','baseURL$1="https://api.github.com"')
    between('return!e.headers.Authorization&&localStorage.getItem("token")',
        '}),http$1.interceptors.response.use(',
        'return ('+githubRequest+')(e,t,localStorage.getItem("token"))')
    replace('getBranch:(e,t,A)=>http$1(`/repos/${e}/${t}/git/refs/heads/${A}`',
        'getBranch:(e,t,A)=>http$1(`/repos/${e}/${t}/git/ref/heads/${A}`')
    replace('A.token&&A.verifyUser(A.userInfo.verify)',
        'A.token&&A.userInfo?.verify&&A.verifyUser(A.userInfo.verify)')
    replace('const t=await commApi.verifyUser(e);if(200===t.status&&"object"==typeof t.data)',
        'const t=await commApi.verifyUser(e).catch(()=>null);if(this.userInfo?.verify!==e)return;if(t?.status===200&&t.data&&typeof t.data==="object")')
    replace('repoName:e=>(t,A="")=>{const a=A||e.currentProject.prefix;',
        'repoName:e=>(t,A)=>{const a=A??e.currentProject.prefix??"";')
    replace('mainBranch="main",webBranch="web"', 'mainBranch="main",webBranch='+JSON.stringify(template))
    between('async getComSha(e,t,A,a="")','async creatSecrets(e="")',
        'async getAllComSha(e=""){const refs=await ('+readTemplates+')(githubApi,this,e,webBranch);'+
        'if(!refs)return false;Object.assign(this.shaInfo,refs);localStorage.setItem("shaInfo",JSON.stringify(this.shaInfo));return true},')
    between(';A.token&&(async()=>{404===(await githubApi.getRepository',
        '}),(e,l)=>{const f=ElDropdownItem,_=ElDropdownMenu,B=ElDropdown,Q=ElIcon',';')
    between(';const a=A.repoName(A.ppnotes.mainRepo,e.prefix),r=',
        '})(e)},[createBaseVNode("img",{src:unref(isTauri)?e.iconPath',';')
    between('delProject(e){this.token&&githubApi.deleteBranch',
        'const t=this.projectList.findIndex(t=>t.name===e);',
        'delProject(e){this.setRelease(e,{id:0});if(this.currentProject?.name===e)localStorage.removeItem("currentProject");')
    replace('isTauri&&a.currentProject.iconPath&&await remove(a.currentProject.iconPath),A.push("/")','A.push("/")')

    // Sign-in failures must not erase existing local projects, preferences or releases.
    between('I=()=>{o.value=!1,A.token="",s.value=0,localStorage.setItem("token","")}',
        'y=async(e="")=>{var r;if("main"===n.value', [
            'resetLogin=()=>{for(const key of ["token","userInfo","verifyInfo","shaInfo","Private"])localStorage.removeItem(key);A.$reset();s.value=0},',
            'I=()=>{if(s.value!==2){o.value=false;resetLogin()}},',
            'C=async()=>{',
            'if(s.value===2)return;',
            'if(!A.token||valEmail(A.token))return oneMessage.error(a("tokenError"));',
            'if(s.value===0){s.value=1;return}',
            's.value=2;try{',
            'const user=await githubApi.gitUserInfo(A.token);',
            'if(user.status!==200||!user.data?.login){resetLogin();return oneMessage.error(a("tokenError"))}',
            'const profile=await githubApi.gitUserTags(user.data.url);',
            'if(profile.status!==200){resetLogin();return oneMessage.error(a("userPrivate"))}',
            'const emails=await githubApi.getUserEmail(A.token),email=emails.data?.[0]?.email;',
            'if(emails.status!==200||!email){resetLogin();return oneMessage.error(a("tokenError"))}',
            'A.userInfo={...user.data,email,verify:getMd5(email)};',
            'if(!await A.getAllComSha("")){resetLogin();return oneMessage.error(a("initError"))}',
            'localStorage.setItem("token",A.token);A.setUser(A.userInfo);s.value=0;o.value=false;oneMessage.success(a("tokenOk"))',
            '}catch{resetLogin();oneMessage.error(a("networkError"))}},',
        ].join(''))
    replace('placeholder:"github token",class:"tokenInput"','type:"password",placeholder:"GitHub token",class:"tokenInput"')
    replace('width:"500",center:"","show-close":!1,"close-on-click-modal":!1},{header:withCtx(()=>l[32]',
        'width:"500",center:"","show-close":!1,"close-on-press-escape":!1,"close-on-click-modal":!1},{header:withCtx(()=>l[32]')
    between('B=async(e=mainBranch,t="PakePlus")','m=async e=>{await emit("update-event"','')

    // Preserve existing account limits. Keep the local action distinct from
    // creation of three remote refs and wait for every response before editing.
    replace('y=async(e="")=>{var r;if("main"===n.value||n.value===webBranch)',
        'y=async(e="")=>{if(c.value!==0)return;if(/^(main|web\\d*)$/i.test(n.value))')
    replace('const o=await getCustomJsFetch();c.value=e?1:2;',
        'if(A.projectList.some(row=>row.name===n.value))return oneMessage.error(a("projectExist"));'+
        'c.value=e?1:2;try{const o=await getCustomJsFetch();if(o==="error")return oneMessage.error(a("creatProjectError"));')
    between('if(A.token){const g=await githubApi.getBranch(A.userInfo.login,i,n.value)',
        'const r={...g.data,...ppconfig,name:n.value', [
            'if(A.token){const owner=A.userInfo.login,branch=n.value,targets=[i,s,l];',
            'const message=[a("confirmRefs"),branch+" · "+a(e?"private":"public"),...targets.map(repo=>owner+"/"+repo)].join("\\n");',
            'try{await ElMessageBox.confirm(message,a("createProject"),{type:"warning",customClass:"pp-ref-check",confirmButtonText:a("confirm"),cancelButtonText:a("cancel")})}catch{return}',
            'if(!await (',createProjectRefs.toString(),')(githubApi,owner,branch,targets,!!e,webBranch))return oneMessage.error(a("refFailure"));',
        ].join(''))
    replace('const r={...g.data,...ppconfig,name:n.value','const r={...ppconfig,name:n.value')
    between('A.setCurrentProject(r),c.value=0;Promise.all([createBranch','}else A.setCurrentProject({...ppconfig,name:n.value',
        'A.setCurrentProject(r);t.push("/edit")')
    replace('}}),t.push("/edit")}else oneMessage.error(a("englishName")),c.value=0}',
        '}}),t.push("/edit")}catch{oneMessage.error(a("refFailure"))}finally{c.value=0}}else oneMessage.error(a("englishName"))}')
    replace('width:"400",center:"","show-close":!0,"close-on-click-modal":!0},{header:withCtx(()=>[createBaseVNode("div",_hoisted_21$2',
        'width:"400",center:"","show-close":!0,"before-close":done=>{if(!c.value)done()},"close-on-click-modal":!0},{header:withCtx(()=>[createBaseVNode("div",_hoisted_21$2')
    replace('createBaseVNode("div",_hoisted_24$1,[createVNode(E,{type:"success",plain:"",onClick:l[20]',
        'createBaseVNode("div",_hoisted_24$1,!unref(A).token?['+
        'createVNode(E,{type:"primary",onClick:()=>y(""),loading:!!c.value},{default:withCtx(()=>[createTextVNode(unref(a)("localCreate"))])})'+
        ']:[createVNode(E,{type:"success",plain:"",onClick:l[20]')
    replace('disabled:0===unref(A).verifyInfo.member},null,8',
        'disabled:!!c.value||0===unref(A).verifyInfo.member},null,8')
    replace('toDisplayString$1(unref(a)("createProjectTips"))',
        'toDisplayString$1(unref(a)(unref(A).token?"createProjectTips":"localProjectTip"))')


    // Avoid persisting a half-signed-in session during branch checks.
    replace('getCommitShaRef:(e,t,A)=>http$1(`/repos/${e}/${t}/commits/${A}`,{method:"get"})',
        'getCommitShaRef:(e,t,A,token)=>http$1(`/repos/${e}/${t}/commits/${A}`,{method:"get",headers:token?{Authorization:"Bearer "+token}:{}})')
    replace('await githubApi.getReleasesAssets(this.userInfo.login,e,this.currentProject.name);if(200===t.status)',
        'await githubApi.getReleasesAssets(this.userInfo.login,e,this.currentProject.name).catch(()=>null);if(t?.status===200&&Array.isArray(t.data?.assets))')
    between('devPassword=', 'urlMap={pakeplus:', '')
    between('let vConsole=null;const debugHandler=', 'isTauri$1()&&listen("download_progress"',
        'const debugHandler=()=>oneMessage.info("Editor console disabled / 编辑器调试控制台已停用");')
    replace('const executeCode=code=>{try{eval(code)}catch(error){}}','const executeCode=debugHandler')

    // Match both the desktop and mobile settings forms, in this archive only.
    function both(pattern, replacement) {
        if (code.split(pattern).length !== 3) throw new Error('Unexpected form fields near '+pattern.slice(0,40))
        code=code.replaceAll(pattern,()=>replacement)
    }
    both("https://www.github.com'",'https://example.org')
    both('content:""===unref(a).currentProject.prefix?',
        'content:!unref(a).token?unref(r)("localProjectTip"):""===unref(a).currentProject.prefix?')
    both('class:normalizeClass(["distUpload",""===unref(a).currentProject.prefix?',
        'tabindex:"-1",class:normalizeClass(["distUpload",!unref(a).token?"local-project":""===unref(a).currentProject.prefix?')
    for (const handler of ['X','z']) {
        replace('class:"backBox",onClick:'+handler+'}', 'class:"backBox",'+key+',onClick:'+handler+'}')
    }
    both('class:"iconPreview",onClick:', 'class:"iconPreview","aria-label":"Icon / 图标",'+key+',onClick:')
    both('class:normalizeClass(["editIcon",','"aria-label":unref(r)("scriptFile"),'+key+',class:normalizeClass(["editIcon",')
    both('class:"document",onClick:', 'class:"document","aria-label":"Guide / 使用说明",'+key+',onClick:')
    replace('class:"iconfont rotateIcon",onClick:G','class:"iconfont rotateIcon","aria-label":"Rotate / 旋转",'+key+',onClick:G')
    replace('onClick:W,size:22,class:"phone"','onClick:W,size:22,class:"phone","aria-label":unref(r)("packPhone"),'+key)
    replace('size:22,class:"phone",onClick:t[1]','size:22,class:"phone","aria-label":unref(r)("packDesktop"),'+key+',onClick:t[1]')
    replace('_hoisted_6$6={class:"dropdownLink"}','_hoisted_6$6={class:"dropdownLink","aria-label":"Settings / 设置"}')
    replace('_hoisted_5$4={class:"dropdownLink"}','_hoisted_5$4={class:"dropdownLink","aria-label":"Settings / 设置"}')


    // The default hover trigger closes on touch before a menu item can be tapped.
    for (const [dropdown,menu] of [['w','Q'],['K','G']]) {
        const pattern='createVNode('+dropdown+',null,{dropdown:withCtx(()=>[createVNode('+menu+',null,'
        replace(pattern,pattern.replace(',null,{dropdown:',',{trigger:"click"},{dropdown:'))
    }

    // Startup must work without analytics, notices or automatic updates.
    replace('G({tagId:"1024"}),app.mount("#app")','app.mount("#app")')
    between('onMounted(async()=>{(async()=>{const e=await commApi.getPPNotes()',
            'isTauri&&await listen("update-event"', 'onMounted(async()=>{')
    replace(',i=await check(),i&&isNew(', ';try{i=await check()}catch(err){n&&n.close();oneMessage.error(t("updateError"));return}i&&isNew(')
    // Custom projects contain only the user's script and optional debug console.
    // The preview receives its initialization script directly, without an IPC listener.
    between('getCustomJs=async(e,t=!1,A=!1)=>', ';class Update extends Resource',
            'getCustomJs=async(e,t=!1)=>(t?await readStaticFile("vconsole.min.js")+"\\n":"")+(e||"")')
    replace('await invoke("run_command",{command:textarea.value})',
            'oneMessage.error("Shell commands are disabled / 已停用终端命令")')

    // Native code owns packaging on all platforms, including the Windows executable.
    between('let t=isAlphanumeric(a.currentProject.showName)?', 'invoke("build_local",',
            'const t=a.currentProject.showName||a.currentProject.name;await ')
    replace('htmlPath:a.currentProject.htmlPath}).then(async A=>',
            'htmlPath:a.currentProject.isHtml?a.currentProject.htmlPath:""}).then(async A=>')
    between('if(loadingText(r("buildSuccess")),"windows"===B)',
            'oneMessage.success(r("localSuccess"))', 'loadingText(r("buildSuccess"));')
    replace('"windows"===B?await openUrl(await join(e,t)):await openUrl(e)',
            'await invoke("reveal_output",{directory:e}).catch(()=>{})')
    replace('oneMessage.error(e),y.value=r("localError")+": "+e',
            'ne.value=!1,oneMessage.error(e),y.value=r("localError")+": "+e')
    replace('P.value&&"open"===e)openUrl(P.value)',
            'P.value&&"open"===e)invoke("reveal_output",{directory:P.value}).catch(e=>oneMessage.error(e))')
    // Do not delete an entire app cache or fall through to an unrelated local server.
    replace('w=1024;const e=await appCacheDir();await exists(e)&&await remove(e,{recursive:!0})','w=1024')
    replace('&&1024===w&&(w=await invoke("start_server",{path:a.currentProject.htmlPath}))}catch(A){}',
            '&&(w=await invoke("start_server",{path:a.currentProject.htmlPath}))}catch(A){return oneMessage.error(A)}')
    replace('try{A=await invoke("start_server",{path:a.currentProject.htmlPath})}catch(o){}',
            'try{if(a.currentProject.isHtml)A=await invoke("start_server",{path:a.currentProject.htmlPath})}catch(o){return oneMessage.error(o)}')

    const result = spawnSync(process.execPath, ['--check', '--input-type=module'], {input:code})
    if (result.status !== 0) throw new Error('Invalid editor syntax after compatibility edits')
    const style = 'assets/index-BRaG-InX.css'
    const overrides = readFileSync(new URL('./editor.css',import.meta.url))
    files.set(style, Buffer.concat([files.get(style),overrides]))
    files.set(entry, Buffer.from(code))
    return files
}
