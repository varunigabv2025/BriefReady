// Run with a baseline standalone HTML path and hosted preview already running.
// Measures local HTTP, not CDN performance or Lighthouse.
import { chromium } from '@playwright/test'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const before=readFileSync(process.argv[2])
const baseline=createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(before)}).listen(19175,'127.0.0.1')
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox','--no-proxy-server','--enable-unsafe-swiftshader']})
try {
  const results={baseline:[],hosted:[]}
  for(let i=0;i<5;i++){
    for(const kind of i%2?['hosted','baseline']:['baseline','hosted']){
      const context=await browser.newContext({viewport:{width:1380,height:1000},reducedMotion:'reduce'})
      const page=await context.newPage()
      const start=performance.now()
      await page.goto(kind==='baseline'?'http://127.0.0.1:19175/':process.env.PERF_URL||'http://127.0.0.1:5173/',{waitUntil:'load'})
      await page.getByRole('button',{name:'Start a project brief'}).waitFor()
      const ready=Math.round(performance.now()-start)
      const timings=await page.evaluate(()=>{
        const nav=performance.getEntriesByType('navigation')[0]
        const resources=performance.getEntriesByType('resource')
        return {loadMs:Math.round(nav.loadEventEnd),bytes:nav.transferSize+resources.reduce((n,r)=>n+r.transferSize,0)}
      })
      results[kind].push({readyMs:ready,...timings})
      await context.close()
    }
  }
  console.log(JSON.stringify({baselineRaw:before.length,baselineGzip:gzipSync(before).length,results},null,2))
} finally { await browser.close();baseline.close() }
