import {DatabaseSync} from 'node:sqlite'
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './dist/server/index.js'
const sql=new DatabaseSync(':memory:')
sql.exec(read('drizzle/0000_market.sql','utf8'))
sql.exec("INSERT INTO players VALUES(42,'previous','Frida','frida',310000,0,'[2,0,0,0]')")
sql.exec(read('drizzle/0001_accounts.sql','utf8'))
const db={prepare(text){
 const stmt=sql.prepare(text)
 return {args:[],bind(...args){this.args=args;return this},first(){return stmt.get(...this.args)},run(){return stmt.run(...this.args)},rows(){return {results:stmt.all(...this.args)}}}
},batch(list){
 sql.exec('BEGIN')
 try{const r=list.map(x=>x.rows());sql.exec('COMMIT');return r}
 catch(e){sql.exec('ROLLBACK');throw e}
}}
const now=Date.now()
Date.now=()=>now
const cookies=new Map()
const password=crypto.randomUUID()
async function api(k,body,path='/api',extra={}){
 const headers={origin:'https://game.test','Content-Type':'application/json',...extra}
 if(cookies.has(k))headers.cookie=cookies.get(k)
 return worker.fetch(new Request('https://game.test'+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined}),{DB:db})
}
async function auth(name,action='register',expected=200,secret=password,headers={}){
 const r=await api(name,{name,action,password:secret},'/auth',headers)
 assert.equal(r.status,expected,action)
 if(r.ok){
  const header=r.headers.get('set-cookie')
  assert.match(header,/^__Host-btown=.*; Path=\/; Secure; HttpOnly; SameSite=Lax;/)
  if(action==='logout')cookies.delete(name)
  else cookies.set(name,header.split(';')[0])
 }
}
async function go(k,body,status=200){
 const r=await api(k,body),data=await r.json()
 assert.equal(r.status,status,JSON.stringify([body,data.error]));return data
}
if(process.argv[1].endsWith('test.mjs')){
 await go('',null,401)
 const previous={'oai-authenticated-user-id':'previous','oai-authenticated-user-email':'test@example.test'}
 assert.equal((await api('',null,'/api',previous)).status,401)
 assert.match(await (await api('',null,'/')).text(),/Opprett konto/)
 await auth('Frida','register',409)
 await auth('Frida','transfer',403)
 await auth('Frida','transfer',403,password,{...previous,'oai-authenticated-user-id':'other'})
 await auth('Frida','transfer',200,'fjell1',previous)
 await auth('Frida','transfer',403,password,previous)
 const frida=(await go('Frida')).self
 assert.equal(frida.id,42);assert.equal(frida.cash,310000);assert.equal(frida.missions[0],2)
 await auth('Frida','logout')
 await auth('frida','login',200,'fjell1')
 assert.equal((await go('frida')).self.id,42)
 await auth('Kari','register',400,'short')
 await auth('Kari','register',403,password,{origin:'https://other.test'})
 await auth('Kari','register',400,'      ')
 await auth('Kari','register',200,'brygge')
 const old=cookies.get('Kari')
 assert.match(await (await api('Kari',null,'/')).text(),/Byfjellene/)
 await auth('Kari','logout')
 assert.equal((await api('',null,'/api',{cookie:old})).status,401)
 await auth('Kari','login',401,crypto.randomUUID())
 await auth('Kari','login',200,'brygge')
 sql.exec('UPDATE sessions SET expires=0')
 await go('Kari',null,401)
 for(let i=0;i<13;i++)await auth('Testkonto','login',i===12?429:401)
 for(const name of ['Eva','Simen','Kåre'])await auth(name)
 await auth('eva','register',409)
 assert.equal(sql.prepare("SELECT count(*) AS n FROM passwords WHERE verifier=?").get(password).n,0)
 assert.equal(sql.prepare('SELECT count(DISTINCT salt) AS n FROM passwords').get().n,5)
 assert.equal(sql.prepare('SELECT count(DISTINCT verifier) AS n FROM passwords').get().n,5)
 console.log('OK: private sessions, logout, expiration, cross-site rejection, throttling, unique salts, old-account transfer')
 const id='n290608131',buy={action:'buy',id,rev:0}
 let responses=await Promise.all([api('Eva',buy),api('Simen',buy)])
 assert.equal(responses.filter(r=>r.ok).length,1)
 const [a,b]=responses[0].ok?['Eva','Simen']:['Simen','Eva']
 let own=(await go(a)).shops[0]
 assert.equal(own.nick,a)
 await go(b,{action:'list',id,amount:1,rev:own.rev},409)
 let listed=await go(a,{action:'list',id,amount:420000,rev:own.rev})
 let rev=listed.shops[0].rev
 await go(b,{action:'bid',id,amount:-5,rev},409)
 const one=await go(b,{action:'bid',id,amount:300000,rev})
 const bid=one.deals[0]
 assert.equal((await go('Kåre')).deals.length,0)
 await go('Kåre',{id,action:'accept',deal:bid.id,rev:bid.rev},409)
 const two=await go(a,{id,action:'counter',deal:bid.id,rev:bid.rev,amount:395000})
 await go(a,{id,action:'accept',deal:bid.id,rev:bid.rev},409)
 const accept={id,action:'accept',deal:bid.id,rev:two.deals[0].rev}
 const three=await go(b,accept)
 assert.equal(three.self.cash,105000)
 assert.equal(three.shops[0].nick,b)
 assert.equal((await go(a)).self.cash,535000)
 await go(b,accept,409)
 await go(b,{action:'claim',quest:0})
 await go(b,{action:'claim',quest:0},409)
 const ad=await go(b,{action:'list',id,amount:150000,rev:three.shops[0].rev})
 const instant={action:'buy',id,amount:150000,rev:ad.shops[0].rev}
 let results=await Promise.all([api('Kåre',instant),api(a,instant)])
 assert.equal(results.filter(r=>r.ok).length,1)
 const winner=results[0].ok?'Kåre':a
 let final=await go(winner)
 assert.equal(final.shops[0].nick,winner)
 assert.equal((await go(b)).self.cash,265000)
 sql.exec('UPDATE players SET saved=saved-600')
 let paid=await go(winner,{action:'collect'})
 assert.equal(paid.self.cash,final.self.cash+final.self.rate)
 console.log('OK: authentication, duplicate names, concurrent sales, balances, offer privacy, counters, stale offers, payout and one-time bonuses')
}
