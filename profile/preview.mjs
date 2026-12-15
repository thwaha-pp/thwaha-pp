import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

createServer(async ({url},res)=>{
  try {
    if (url==='/') {
      const readme=await readFile('README.md','utf8')
      const preview=readme.replace(/<source [^>]+>/g,'')
      res.setHeader('Content-Type','text/html; charset=utf-8')
      res.end(`<!doctype html><meta name="viewport" content="width=device-width"><title>Profile preview</title>
<style>body{margin:0;font:16px system-ui}section{padding:24px 12px}main{max-width:830px;margin:auto}img{vertical-align:top}p{margin:0 auto 12px}section+section{background:#0d1117;color:white}a{color:inherit}</style>
<section><main><h3>Light · <a href="#dark">View dark</a></h3>${preview}</main></section>
<section id="dark"><main><h3>Dark · <a href="#">View light</a></h3>${preview.replaceAll('-light.svg','-dark.svg')}</main></section>`)
    } else if (/^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(url)) {
      const svg=await readFile('.'+url)
      res.writeHead(200,{'Content-Type':'image/svg+xml'}).end(svg)
    } else res.writeHead(404).end()
  } catch { res.writeHead(500).end() }
}).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173/'))