const day=600, cap=day*12
const catalogue=new Map()
function init(){
 if(catalogue.size)return
 const groups=[[],['cafe','bakery','ice_cream','pastry','coffee'],['restaurant','fast_food','pub','bar','biergarten'],['clothes','shoes','jewelry','fashion_accessories','bag','boutique'],['supermarket','convenience','kiosk','greengrocer','deli','seafood','butcher'],['hairdresser','beauty','massage','tattoo','cosmetics']]
 for(const [id,,,,k] of JSON.parse(files['bergen.json'])[1]){
  const seed=Number(id.slice(1))%997,price=(15+seed%65)*5000
  const type=['n5452039649','n5608101098'].includes(id)?6:Math.max(0,groups.findIndex(g=>g.includes(k)))
  catalogue.set(id,{type,price,base:Math.round(price*(.035+seed%32*.001)/50)*50})
 }
}
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY'}
const json=(data,status=200)=>Response.json(data,{status,headers})
function check(test,message='Handelen er endret. Prøv på nytt.'){
 if(!test)throw new Invalid(message)
}
class Invalid extends Error{}
const earned=s=>Math.round(catalogue.get(s.id).base*(1+.65*(s.level-1)))
function account(p,shops,now){
 const owned=shops.filter(s=>s.owner===p.id)
 const rate=owned.reduce((sum,s)=>sum+earned(s),0)
 const elapsed=Math.max(0,Math.min(cap,now-p.saved))
 const available=p.cash+Math.floor(rate*elapsed/day)
 const flags=JSON.parse(p.missions)
 const types=owned.map(s=>catalogue.get(s.id).type)
 const goals=[owned.length>0,owned.some(s=>s.level===3),new Set(types).size>=3,types.filter(t=>t===1).length>=2]
 return {id:p.id,name:p.name,cash:available,rate,missions:flags.map((v,i)=>v||Number(goals[i])),pending:available-p.cash}
}
async function market(db,key,body,now){
 init()
 const sql=(s,...a)=>a.length?db.prepare(s).bind(...a):db.prepare(s)
 const me=await sql('SELECT * FROM players WHERE identity_key=?',key).first()
 if(!me){
  if(!body)return {register:true}
  check(body.action==='join','Velg et spillernavn først.')
  const name=String(body.name||'').trim().normalize('NFC')
  check(/^[A-Za-zÆØÅæøå0-9_-]{3,18}$/.test(name),'Bruk 3–18 bokstaver, tall, bindestrek eller understrek.')
  await sql("INSERT INTO players(identity_key,name,name_key,cash,saved,missions) VALUES(?,?,?,500000,?,'[0,0,0,0]')",key,name,name.toLowerCase(),now).run()
  return market(db,key,null,now)
 }
 const pid=me.id
 // This read batch is one consistent snapshot. A competing writer must claim the same next revision.
 const [{results:[{head}]},{results:[current]},{results:shops},{results:deals}]=await db.batch([
  sql('SELECT coalesce(max(rev),0) AS head FROM turns'),
  sql('SELECT * FROM players WHERE id=?',pid),
  sql('SELECT s.*, p.name AS nick FROM shops s JOIN players p ON s.owner=p.id'),
  sql("SELECT d.*, b.name AS buyerName, p.name AS sellerName FROM deals d JOIN players b ON b.id=d.buyer JOIN players p ON p.id=d.seller WHERE buyer=? OR seller=? ORDER BY (status='open') DESC,rev DESC LIMIT 1200",pid,pid)
 ])
 const self=account(current,shops,now)
 if(!body)return {self,shops,deals:deals.filter((d,i)=>d.status==='open'||i<40),now,day}
 const {action,id,amount,rev}=body
 const next=head+1,changes=[sql('INSERT INTO turns(rev,ts) VALUES(?,?)',next,now)]
 function valid(price){check(Number.isSafeInteger(price)&&price>=1&&price<=1000000000,'Prisen må være mellom 1 og 1 milliard spillkroner.')}
 function pay(p,value){
  check(p.cash>=value,'Kjøperen har ikke nok penger.')
  p.cash-=value
 }
 function save(p){
  changes.push(sql('UPDATE players SET cash=?,saved=?,missions=? WHERE id=?',p.cash,now,JSON.stringify(p.missions),p.id))
 }
 const shop=shops.find(s=>s.id===id),info=catalogue.get(id)
 const mine=shop?.owner===pid
 function saveShop(owner,level,price){
  changes.push(sql('INSERT INTO shops(id,owner,level,price,rev) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET owner=excluded.owner,level=excluded.level,price=excluded.price,rev=excluded.rev',id,owner,level,price,next))
 }
 if(action==='claim'){
  check(Number.isInteger(body.quest)&&self.missions[body.quest]===1)
  self.missions[body.quest]=2
  self.cash+=[10000,30000,45000,35000][body.quest]
 }else if(action==='collect'){
  check(self.pending>0,'Det er ingen inntekt å hente ennå.')
 }else{
  check(info,'Ukjent butikk.')
  const offer=deals.find(d=>d.id===body.deal&&d.shop===id&&d.status==='open')
  if(['accept','reject','counter','withdraw'].includes(action)){
   check(offer&&offer.rev===rev&&offer.seller===shop?.owner,'Budet er endret eller avsluttet.')
   check(action==='withdraw'?offer.author===pid:offer.author!==pid,'Det er den andre spilleren sin tur.')
  }else check((shop?.rev||0)===rev,'Butikken er endret. Sjekk ny eier og pris.')
  if(action==='buy'&&!shop){
   pay(self,info.price);saveShop(pid,1,null)
  }else if(action==='upgrade'){
   check(mine&&shop.level<3&&!shop.price,'Trekk annonsen før oppgradering.')
   pay(self,Math.round(info.price/2));saveShop(pid,shop.level+1,null)
  }else if(action==='list'||action==='unlist'){
   check(mine)
   if(action==='list')valid(amount)
   saveShop(pid,shop.level,action==='list'?amount:null)
  }else if(action==='bid'){
   check(shop&&!mine,'Velg en annen spillers butikk.')
   valid(amount);check(self.cash>=amount,'Du har ikke nok penger.')
   check(!deals.some(d=>d.shop===id&&d.buyer===pid&&d.status==='open'),'Du har allerede et aktivt bud.')
   check(deals.filter(d=>d.status==='open'&&d.buyer===pid).length<25,'Du kan ha 25 aktive kjøpsbud.')
   changes.push(sql("INSERT INTO deals(shop,buyer,seller,author,price,status,rev) VALUES(?,?,?,?,?,'open',?)",id,pid,shop.owner,pid,amount,next))
  }else if(action==='counter'){
   valid(amount)
   if(pid===offer.buyer)check(self.cash>=amount,'Du har ikke nok penger.')
   changes.push(sql('UPDATE deals SET price=?,author=?,rev=? WHERE id=?',amount,pid,next,offer.id))
  }else if(action==='reject'||action==='withdraw'){
   changes.push(sql('UPDATE deals SET status=?,rev=? WHERE id=?',action,next,offer.id))
  }else if(action==='buy'||action==='accept'){
   const direct=action==='buy'
   if(direct)check(shop.price&&!mine&&shop.price===amount,'Butikken er ikke til salgs til den prisen.')
   const price=direct?shop.price:offer.price,buyer=direct?pid:offer.buyer,seller=shop.owner
   const other=await sql('SELECT * FROM players WHERE id=?',pid===buyer?seller:buyer).first()
   const peer=account(other,shops,now)
   pay(pid===buyer?self:peer,price)
   const recipient=pid===seller?self:peer
   recipient.cash+=price
   check(shops.some(s=>s.owner===seller&&s.id!==id)||recipient.cash>=75000,'Salget må gi selgeren minst 75 000 kr på konto for siste butikk.')
   save(peer);saveShop(buyer,shop.level,null)
   changes.push(sql("UPDATE deals SET status='closed',rev=? WHERE shop=? AND status='open'",next,id))
   if(direct)changes.push(sql("INSERT INTO deals(shop,buyer,seller,author,price,status,rev) VALUES(?,?,?,?,?,'sold',?)",id,buyer,seller,buyer,price,next))
   else changes.push(sql("UPDATE deals SET status='sold' WHERE id=?",offer.id))
  }else check(false,'Ukjent handling.')
 }
 save(self)
 // D1 rolls back the entire batch on revision conflict, including both account balances.
 await db.batch(changes)
 return market(db,key,null,now)
}
export default {
 async fetch(req,env){
  const url=new URL(req.url),path=url.pathname
  const key=req.headers.get('oai-authenticated-user-id')
  const authed=!!key&&!!req.headers.get('oai-authenticated-user-email')
  if(path==='/api'){
   if(!authed)return json({error:'Logg inn for å spille.'},401)
   if(!['GET','POST'].includes(req.method))return json({},405)
   let body=null
   if(req.method==='POST'){
    if(req.headers.get('origin')!==url.origin||!req.headers.get('content-type')?.startsWith('application/json'))return json({},403)
    try{const raw=await req.text();if(raw.length>1000)return json({},413);body=JSON.parse(raw);if(!body?.action)return json({},400)}catch{return json({},400)}
   }
   try{return json(await market(env.DB,key,body,Math.floor(Date.now()/1000)))}
   catch(e){
    if(e instanceof Invalid)return json({error:e.message},409)
    if(/UNIQUE constraint failed/.test(e.message))return json({error:body?.action==='join'?'Navnet er opptatt. Velg et annet.':'En annen handel ble gjennomført først. Prøv igjen.'},409)
    console.error('Storage failure',e.name)
    return json({error:'Får ikke kontakt med markedet nå. Prøv igjen.'},503)
   }
  }
  const asset=path==='/'||path==='/index.html'?(authed?'index.html':'login.html'):path.slice(1)
  if(!Object.hasOwn(files,asset)||asset==='index.html'&&!authed)return new Response('Ikke funnet',{status:404})
  const mime={'js':'text/javascript','json':'application/json','html':'text/html','svg':'image/svg+xml'}[asset.split('.').pop()]
  return new Response(files[asset],{headers:{...headers,'content-type':mime+'; charset=utf-8'}})
 }
}
