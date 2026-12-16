// Public game accounts. Hosted identity is used exclusively for one-time upgrades.
const lifetime=7*86400
const cookieName='__Host-btown'
const utf8=new TextEncoder()
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('')
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)))
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',utf8.encode(value)))
async function verifier(password,salt){
 // v1: Workers limits a single PBKDF2 call to 100k iterations. Feed the full
 // 256-bit result into each subsequent round, with a distinct salt per round.
 let bytes=utf8.encode(password)
 for(let i=0;i<6;i++){
  const key=await crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveBits'])
  bytes=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:utf8.encode('btown-v1:'+salt+':'+i),iterations:100000},key,256)
 }
 return hex(bytes)
}
function equal(a,b){
 let diff=a.length^b.length
 for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i)
 return diff===0
}
function sessionCookie(token){
 return cookieName+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+(token?lifetime:0)
}
async function sessionHash(req){
 const cookie=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(v=>v.startsWith(cookieName+'='))
 const token=cookie?.slice(cookieName.length+1)
 return token&&/^[0-9a-f]{64}$/.test(token)?digest(token):null
}
async function playerKey(req,db,now){
 const hash=await sessionHash(req)
 if(!hash)return null
 const session=await db.prepare('SELECT identity_key FROM sessions WHERE digest=? AND expires>?').bind(hash,now).first()
 return session?.identity_key
}
async function consume(db,label,now,max){
 const bucket=await digest(label+':'+Math.floor(now/600))
 const row=await db.prepare('INSERT INTO login_limits(bucket,attempts,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts').bind(bucket,now+600).first()
 return row.attempts<=max
}
async function authenticate(req,db,now,body){
 const {action}=body
 const fail=(error,status=400)=>json({error},status)
 const success=token=>Response.json({ok:true},{headers:{...headers,'Set-Cookie':sessionCookie(token)}})
 if(action==='logout'){
  const hash=await sessionHash(req)
  if(hash)await db.prepare('DELETE FROM sessions WHERE digest=?').bind(hash).run()
  return success('')
 }
 if(!['login','register','transfer'].includes(action))return fail('Ukjent valg.')
 const name=typeof body.name==='string'?body.name.trim().normalize('NFC'):''
 if(!/^[A-Za-zÆØÅæøå0-9_-]{3,18}$/.test(name))return fail('Bruk 3–18 bokstaver, tall, bindestrek eller understrek i navnet.')
 if(typeof body.password!=='string'||body.password.length>128||!body.password.trim())
  return fail('Skriv inn et passord på opptil 128 tegn.')
 if(action!=='login'&&[...body.password].length<6)return fail('Bruk minst 6 tegn.')
 const handle=name.toLowerCase()
 const ip=req.headers.get('cf-connecting-ip')
 const slow=()=>fail('For mange forsøk. Prøv igjen om ti minutter.',429)
 if(ip&&!await consume(db,'ip:'+ip,now,60))return slow()
 if(!await consume(db,'name:'+handle,now,12))return slow()
 const owner=await db.prepare('SELECT p.identity_key,c.salt,c.verifier,c.version FROM players p LEFT JOIN passwords c ON p.identity_key=c.identity_key WHERE p.name_key=?').bind(handle).first()
 const key=owner?.identity_key||'local:'+random()
 const writes=[]
 if(action==='login'){
  const value=await verifier(body.password,owner?.salt||random())
  if(!equal(value,owner?.verifier||'0'.repeat(64))||owner?.version!==1)return fail('Feil brukernavn eller passord.',401)
 }else{
  if(action==='transfer'){
   // An existing authenticated identity can set the first password only once.
   if(!owner||owner.verifier||!req.headers.get('oai-authenticated-user-email')||req.headers.get('oai-authenticated-user-id')!==key||key.startsWith('local:'))
    return fail('Sjekk at du har valgt den opprinnelige kontoen og riktig spillernavn. Har du allerede laget passord, bruk vanlig innlogging.',403)
  }else{
   if(owner)return fail('Brukernavnet er opptatt.',409)
   if(ip&&!await consume(db,'new:'+ip,now,8))return slow()
   writes.push(db.prepare("INSERT INTO players(identity_key,name,name_key,cash,saved,missions) VALUES(?,?,?,500000,?,'[0,0,0,0]')").bind(key,name,handle,now))
  }
  const salt=random()
  writes.push(db.prepare('INSERT INTO passwords(identity_key,salt,verifier,version) VALUES(?,?,?,1)').bind(key,salt,await verifier(body.password,salt)))
 }
 const token=random()
 writes.push(db.prepare('INSERT INTO sessions(digest,identity_key,expires) VALUES(?,?,?)').bind(await digest(token),key,now+lifetime))
 writes.push(db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now))
 writes.push(db.prepare('DELETE FROM login_limits WHERE expires<=?').bind(now))
 try{await db.batch(writes)}catch(e){
  if(/UNIQUE constraint failed/.test(e.message))return fail('Kontoen finnes allerede. Prøv å logge inn.',409)
  throw e
 }
 return success(token)
}
