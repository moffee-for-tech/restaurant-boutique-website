const http = require('node:http')
const fs = require('node:fs/promises')
const path = require('node:path')
const {randomUUID} = require('node:crypto')
const inbox = process.env.GUEST_INBOX || path.join(__dirname,'.inbox')
const types = {html:'text/html; charset=utf-8', js:'text/javascript', css:'text/css', svg:'image/svg+xml', jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',avif:'image/avif',woff2:'font/woff2',gif:'image/gif',ico:'image/x-icon'}
const today = () => new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Prague'})
function valid(d) {
  if (!d || typeof d !== 'object' || Object.values(d).some(x=>typeof x!=='string'||x.length>2000)) return false
  if (!d.name?.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email||'')) return false
  const date = x => /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().startsWith(x)
  switch(d.topic) {
    case 'Stay': return !!d.Surname?.trim() && ['Amber Suite','Corner Suite','Velvet Room'].includes(d['Room-type']) &&
      date(d['Check-in-date']) && date(d['Check-out-date']) && d['Check-in-date']>=today() && d['Check-out-date']>d['Check-in-date']
    case 'Table': case 'Event': return date(d.date) && d.date>=today() && /^([01]\d|2[0-3]):[0-5]\d$/.test(d.time) && /^[1-9]\d{0,3}$/.test(d.guests)
    case 'Request a call': return /^[+\d ()-]{7,25}$/.test(d.phone) && /\d/.test(d.phone)
    case 'Message us': return !!d.message?.trim()
    default: return ['Newsletter','Seasonal menu','Wine and beverages','Dietary guide'].includes(d.topic)
  }
}
http.createServer(async(req,res)=>{
  const send=(status,body='')=>{res.writeHead(status);res.end(body)}
  try {
    const url=new URL(req.url,'http://localhost')
    if(req.method==='POST' && url.pathname==='/requests'){
      if(req.headers['content-type']!=='application/json') return send(415)
      let data=''
      req.setEncoding('utf8')
      for await(const chunk of req){
        data+=chunk
        if(data.length>12000)return send(413)
      }
      let record
      try {record=JSON.parse(data)} catch {return send(400)}
      if(!valid(record))return send(422)
      const id=randomUUID()
      await fs.mkdir(inbox,{recursive:true,mode:0o700})
      await fs.writeFile(path.join(inbox,id+'.json'),JSON.stringify({received:new Date(),record},null,2),{flag:'wx',mode:0o600})
      return send(201,id)
    }
    if(req.method!=='GET' && req.method!=='HEAD')return send(405)
    let file=decodeURIComponent(url.pathname.slice(1))
    if(file.endsWith('/')||!file)file+='index.html'
    const type=types[path.extname(file).slice(1)]
    if(!type && !file.includes('.'))throw Object.assign(new Error(),{code:'ENOENT'})
    if(!type || !/^[a-zA-Z0-9_. /@()-]+$/.test(file)||file.split('/').some(x=>x.startsWith('.'))||
       !(file.endsWith('.html')||file.startsWith('assets/')||file.startsWith('animations/')))return send(404)
    const content=await fs.readFile(path.join(__dirname,file))
    res.setHeader('Content-Type',type)
    send(200,content)
  }catch(e){
    if(e.code==='ENOENT' && req.method==='GET'){
      res.setHeader('Content-Type','text/html; charset=utf-8')
      return send(404,(await fs.readFile(path.join(__dirname,'404.html'),'utf8')).replace('<head>','<head><base href="/">'))
    }
    send(500)
  }
}).listen(Number(process.env.PORT||31672),'127.0.0.1')
