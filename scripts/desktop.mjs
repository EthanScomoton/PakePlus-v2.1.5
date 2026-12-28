import { adapt } from './compat.mjs'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const types = {
    '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
    '.css':'text/css; charset=utf-8', '.svg':'image/svg+xml', '.webp':'image/webp',
    '.png':'image/png', '.ttf':'font/ttf', '.woff':'font/woff', '.woff2':'font/woff2',
    '.txt':'text/plain; charset=utf-8', '.yml':'text/yaml; charset=utf-8',
}

function inventory(folder, prefix = '') {
    const stat = fs.lstatSync(folder)
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Expected a real web directory')
    const result = new Map()
    for (const entry of fs.readdirSync(folder, {withFileTypes:true})) {
        const relative = prefix + entry.name
        if (entry.name.startsWith('.') || /[\\:\x00-\x1f]/.test(entry.name) || entry.isSymbolicLink()) {
            throw new Error('Unexpected web entry: ' + relative)
        }
        const source = path.join(folder, entry.name)
        if (entry.isDirectory()) {
            for (const [file, data] of inventory(source, relative + '/')) result.set(file, data)
        } else if (entry.isFile()) result.set(relative, fs.readFileSync(source))
        else throw new Error('Unsupported file: ' + relative)
    }
    return result
}

export function verify(base = root, source = path.join(base, 'dist')) {
    const expected = JSON.parse(fs.readFileSync(path.join(base,'scripts/dist.sha256.json'), 'utf8'))
    const files = inventory(source)
    if (!files.has('index.html') || files.size !== Object.keys(expected).length) {
        throw new Error('Unexpected number of web files or missing index.html')
    }
    for (const [file, contents] of files) {
        if (createHash('sha256').update(contents).digest('hex') !== expected[file]) {
            throw new Error('Unexpected content or file: ' + file)
        }
    }
    for (const match of files.get('index.html').toString().matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
        const file = match[1].replace(/^\//,'')
        if (!files.has(file)) throw new Error('Missing entry dependency: ' + file)
    }
    return files
}

// Keep the checked-in distribution intact. Compare each output byte on reuse.
export function prepare(base = root) {
    const files = verify(base)
    const {version} = JSON.parse(fs.readFileSync(path.join(base,'package.json'),'utf8'))
    return adapt(files,version)
}

function compareOutput(folder, files) {
    const output = inventory(folder)
    if (output.size !== files.size) throw new Error('Unexpected web output size')
    for (const [file, contents] of files) {
        if (!output.get(file)?.equals(contents)) throw new Error('Edited web output: ' + file)
    }
}

// Only create new directories or reuse an identical copy of this version.
export function build(base = root) {
    const files = prepare(base)
    const output = path.join(base,'build')
    const target = path.join(output,'web')
    if (!fs.lstatSync(output,{throwIfNoEntry:false})) fs.mkdirSync(output)
    if (!fs.lstatSync(output).isDirectory()) throw new Error('Invalid output directory')
    if (fs.lstatSync(target,{throwIfNoEntry:false})) {
        compareOutput(target,files)
        return files.size
    }
    const stage = fs.mkdtempSync(path.join(output,'staging-'))
    try {
        for (const [relative, data] of files) {
            const file = path.join(stage,relative)
            fs.mkdirSync(path.dirname(file),{recursive:true})
            fs.writeFileSync(file,data,{flag:'wx'})
        }
        compareOutput(stage,files)
        fs.renameSync(stage,target)
        return files.size
    } finally {
        fs.rmSync(stage,{recursive:true,force:true})
    }
}

export function serve(files, port = 1420) {
    const server = http.createServer((req, res) => {
        function fail(code) { res.writeHead(code); res.end() }
        if (!['HEAD','GET'].includes(req.method)) return fail(405)
        if (req.headers.host !== '127.0.0.1:' + server.address().port) return fail(403)
        let file
        try {
            const raw = req.url.split('?')[0]
            if (!raw.startsWith('/')) return fail(400)
            file = decodeURIComponent(raw.slice(1)) || 'index.html'
        } catch { return fail(400) }
        const contents = files.get(file)
        if (!contents) return fail(404)
        res.writeHead(200, {
            'Content-Type': types[path.extname(file)] ?? 'application/octet-stream',
            'Content-Length': contents.length,
            'Cache-Control': 'no-store',
            'X-Content-Type-Options': 'nosniff',
            'Referrer-Policy':'no-referrer',
        })
        res.end(req.method === 'GET' ? contents : undefined)
    })
    return server.listen(port,'127.0.0.1')
}

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
    try {
        const action = process.argv[2]
        if (action === 'build') console.log('Verified and staged ' + build() + ' existing web files in build/web')
        else if (action === 'verify') console.log('Verified ' + prepare().size + ' existing web files')
        else if (action === 'serve') {
            const server = serve(prepare())
            server.on('listening',()=>console.log('PakePlus http://127.0.0.1:1420/'))
            server.on('error',error=>{ console.error(error.message); process.exitCode=1 })
        } else throw new Error('Expected verify, build or serve')
    } catch (error) {
        console.error('PakePlus:',error.message)
        process.exitCode=1
    }
}
