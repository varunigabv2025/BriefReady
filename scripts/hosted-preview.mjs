// Local-only adapter that exercises hosted files, response headers and same-origin routing.
// Does not emulate Vercel TLS, request limits, CDN or provider routing.
import { createServer, request } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname } from 'node:path'
import { readFileSync } from 'node:fs'
const config = JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url), 'utf8'))
const port = Number(process.env.PREVIEW_PORT || 5173)
const target = Number(process.env.BACKEND_PORT || 5174)
const root = resolve('dist-hosted')
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.woff2':'font/woff2','.wasm':'application/wasm','.svg':'image/svg+xml'}
createServer(async (req,res)=>{
  const path = new URL(req.url,'http://127.0.0.1').pathname
  if (path.startsWith('/api/') || path === '/google/callback') {
    const upstream=request({hostname:'127.0.0.1',port:target,path:req.url,method:req.method,headers:{...req.headers,host:'127.0.0.1:'+target}},r=>{
      res.writeHead(r.statusCode,r.headers); r.pipe(res)
    })
    upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502,{'Content-Type':'application/json'});res.end('{"error":"Local backend unavailable"}')})
    req.pipe(upstream)
    return
  }
  if (req.method !== 'GET' || !(path==='/' || /^\/assets\/[a-zA-Z0-9_.-]+$/.test(path))) {res.writeHead(404);res.end();return}
  const file=path==='/'?'index.html':path.slice(1)
  try {
    const bytes=await readFile(resolve(root,file))
    const headers=config.headers[path==='/'?0:1].headers
    for(const {key,value} of headers)res.setHeader(key,value)
    res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream')
    res.end(bytes)
  } catch {res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Hosted preview: http://127.0.0.1:'+port))
