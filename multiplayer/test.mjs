import {DatabaseSync} from 'node:sqlite'
import {readFileSync as read} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './dist/server/index.js'
const sql=new DatabaseSync(':memory:')
sql.exec(read('drizzle/0000_market.sql','utf8'))
const db={prepare(text){
 const stmt=sql.prepare(text)
 return {args:[],bind(...args){this.args=args;return this},first(){return stmt.get(...this.args)},run(){return stmt.run(...this.args)},rows(){return {results:stmt.all(...this.args)}}}
},batch(list){
 sql.exec('BEGIN')
 try{const r=list.map(x=>x.rows());sql.exec('COMMIT');return r}
 catch(e){sql.exec('ROLLBACK');throw e}
}}
export async function api(k,body,path='/api'){
 const headers=k?{'oai-authenticated-user-id':k,'oai-authenticated-user-email':k+'@example.test'}:{}
 return worker.fetch(new Request('https://game.test'+path,{method:body?'POST':'GET',headers:{...headers,origin:'https://game.test','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),{DB:db})
}
async function go(k,body,status=200){
 const r=await api(k,body),data=await r.json()
 assert.equal(r.status,status,JSON.stringify([body,data.error]));return data
}
if(process.argv[1].endsWith('test.mjs')){
 await go('',null,401)
 for(const name of ['Eva','Simen','Kåre'])await go(name,{action:'join',name})
 await go('q',{action:'join',name:'eva'},409)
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
