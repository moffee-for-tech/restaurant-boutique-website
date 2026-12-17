const fs=require('node:fs')
const assert=require('node:assert/strict')
const path=require('node:path')
process.env.PORT='31679'
process.env.GUEST_INBOX=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'guest-test-'))
require('./server')
async function run(){
 const base='http://127.0.0.1:31679/'
 const urls=new Set()
 const pages=fs.readdirSync('.',{recursive:true}).filter(p=>p.endsWith('.html'))
 for(const p of pages){
   const url=new URL(p.replaceAll('\\','/'),base)
   urls.add(url.href)
   const html=fs.readFileSync(p,'utf8')
   for(const [,u] of html.matchAll(/(?:src|href|poster)="([^"]+)"/g)){
     if(u.startsWith('#')||u.includes(':'))continue
     urls.add(new URL(u,url).href)
   }
 }
 const failures=[]
 for(const url of urls){
   const r=await fetch(url,{method:'HEAD'})
   if(!r.ok)failures.push(url)
 }
 console.log(pages.length,urls.size,failures.slice(0,10))
 const post=async data=>(await fetch(base+'requests',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).status
 const data={name:'Test',Surname:'Guest',email:'test@example.com','Room-type':'Amber Suite','Check-in-date':'2099-02-01','Check-out-date':'2099-02-02',date:'2099-02-01',time:'19:00',guests:'2',message:'Test',phone:'123456789'}
 for(const topic of ['Stay','Table','Event','Newsletter','Message us','Request a call','Seasonal menu','Dietary guide','Wine and beverages'])assert.equal(await post({...data,topic}),201)
 assert.equal(fs.readdirSync(process.env.GUEST_INBOX).length,9)
 for(const invalid of [{topic:'Stay','Check-out-date':data.date},{topic:'Table',guests:'0'},{topic:'Newsletter',email:'invalid'}])assert.equal(await post({...data,...invalid}),422)
 assert.equal((await fetch(base+'.inbox/test.json')).status,404)
 assert.equal(failures.length,0)
}
run().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
