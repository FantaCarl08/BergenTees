const $=s=>document.querySelector(s)
const types=['Butikker','Kafé og bakeri','Mat og drikke','Klær og mote','Dagligvarer','Velvære','Opplevelser']
const kind=k=>['cafe','bakery','ice_cream','pastry','coffee'].includes(k)?1:['restaurant','fast_food','pub','bar','biergarten'].includes(k)?2:['clothes','shoes','jewelry','fashion_accessories','bag','boutique'].includes(k)?3:['supermarket','convenience','kiosk','greengrocer','deli','seafood','butcher'].includes(k)?4:['hairdresser','beauty','massage','tattoo','cosmetics'].includes(k)?5:0
let state={missions:[0,0,0,0],cash:0},shops=[],sel,owned=false,filter=-1,sort=0,limit=60,timer,marketOnly=false
let titles=new Map(),deals=[],busy=false,serial=0,screen='',refreshAt=0
const fmt=n=>Math.round(n).toLocaleString('nb-NO')+' kr',esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const title=s=>titles.get(s.id),mine=s=>!!title(s)&&title(s).owner===state.id
const level=s=>mine(s)?title(s).level:0
const earn=s=>Math.round(s.base*(1+.65*((title(s)?.level||1)-1)))
const cost=s=>Math.round(s.price*.5),price=s=>title(s)?.price??s.price
const exchange=$('#exchange')
const closeBtn='<button class="close" aria-label="Lukk" onclick="this.closest(\'dialog\').close()">×</button>'
function notice(t){
 clearTimeout(timer);$('#toast').textContent=t;$('#toast').hidden=false;reveal($('#toast'));timer=setTimeout(()=>$('#toast').hidden=true,4200)
}
function warn(t){
 const el=$('dialog[open] [role=status]')
 if(el)el.textContent=t
 else notice(t)
}
async function sync(body=null,success=''){
 if(busy)return
 const ticket=++serial
 busy=!!body
 try{
  const r=await fetch('/api',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'})
  if(ticket!==serial)return
  if(r.status===401){location.replace('/');return}
  const data=await r.json()
  if(!r.ok){
   warn(data.error||'Handelen kunne ikke fullføres.')
   if(r.status===409)setTimeout(()=>sync(),100)
   return
  }
  const prior=state
  state=data.self;deals=data.deals;titles=new Map(data.shops.map(t=>[t.id,t]))
  if(body){
   exchange.close()
   if($('#missions').open)$('#missions').close()
  }
  refresh()
  if(screen==='inbox'&&exchange.open)inbox()
  if($('#directory').open)updateList(true)
  if(body?.action==='collect')payout()
  if(body&&sel&&['buy','upgrade'].includes(body.action))pulse(sel,true)
  if(success)notice(success)
  if(prior.id&&prior.cash<2000000&&state.cash>=2000000)notice('Du har nådd 2 millioner i B-Town!')
  refreshAt=Date.now()
 }catch{
  warn('Kunne ikke nå markedet. Sjekk status før du prøver igjen.')
  $('#sync').textContent='Frakoblet · prøver igjen'
 }finally{if(ticket===serial)busy=false}
}
function refresh(){
 amount($('#money'),state.cash);amount($('#income'),state.rate,'+')
 $('#day').textContent=state.name
 $('#count').textContent=shops.filter(mine).length
 $('#next').textContent=state.rate?'Hent '+fmt(state.pending):'Finn en butikk'
 $('#next').disabled=!!state.rate&&!state.pending
 $('#sync').textContent=state.rate?'Saldo inkl. opptjent inntekt':''
 const incoming=deals.filter(d=>d.status==='open'&&d.author!==state.id).length
 $('#bids').textContent='Bud'+(incoming?' ('+incoming+')':'')
 $('#bids').classList.toggle('new',!!incoming)
 $('#toggle').textContent=incoming?'Meny ('+incoming+')':'Meny'
 const due=state.missions.filter(v=>v===1).length
 $('#goals').textContent=due?'Hent bonus ('+due+')':'Oppdrag ('+state.missions.filter(Boolean).length+'/4)'
 $('#goals').classList.toggle('ready',!!due)
 const priority=s=>mine(s)?0:title(s)?.price?1:title(s)?2:3
 visible=shops.slice().sort((a,b)=>priority(a)-priority(b)||a.rank-b.rank)
 render();detail()
}
$('#logout').onclick=async()=>{
 const button=$('#logout')
 button.disabled=true
 try{
  const result=await fetch('/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})})
  if(!result.ok)throw Error()
  location.replace('/')
 }catch{button.disabled=false;notice('Kunne ikke logge ut. Prøv igjen.')}
}
$('#next').onclick=()=>state.rate?sync({action:'collect'},'Inntekten er sikret.'):directory(false)
$('#goals').onclick=missions
function claim(quest){sync({action:'claim',quest},'Bonus hentet!')}
function rules(){
 setMenu(false)
 const d=$('#rules')
 d.innerHTML='<div class="row"><h2>B-Town</h2>'+closeBtn+'</div><p>Alle deler Bergen. Kjøp grå butikker direkte eller finn annonser på markedet. Dine butikker er blå, andres svarte. Oransje prikker er til salgs.</p><p>Du tjener penger fortløpende. Ett spilldøgn tar 10 minutter. Saldoen inkluderer opptil 12 døgn med opptjent inntekt. Trykk «Hent» eller gjennomfør en handel for å sikre inntekten og starte en ny opptjeningsperiode.</p><p>Du kan by på en annen spillers butikk selv om den ikke er annonsert. Bare dere to ser budene. Bud reserverer ikke penger. Den første gyldige handelen overfører butikken og avslutter alle andre bud på den.</p><p>Sett en fastpris på markedet for å la andre kjøpe direkte. Du kan trekke annonsen eller endre prisen. Oppgraderinger følger butikken. Ved salg av siste butikk må selgeren sitte igjen med minst 75 000 kr.</p><p>Prøv å nå to millioner på konto. Spillet fortsetter etterpå.</p><small>Kun spillpenger. Fellesmarkedet oppdateres hvert 15. sekund. Butikkene og kartet bygger på OpenStreetMap. Prisene og eierskapene er fiktive.</small>'
 d.showModal()
}
$('#help').onclick=rules
function ownerLabel(s){
 const t=title(s)
 return !t?'Ledig':(mine(s)?'Din butikk':t.nick)+' · Nivå '+t.level+(t.price?' · På markedet':'')
}
function directory(mineOnly,sales=false){
 setMenu(false);owned=mineOnly;marketOnly=sales
 $('#listname').textContent=sales?'Marked':owned?'Mine butikker':'Alle butikker'
 $('#category').value=-1;$('#query').value=''
 updateList();$('#directory').showModal()
}
types.forEach((name,i)=>$('#category').add(new Option(name,i)))
function updateList(more=false){
 if(!more){limit=60;$('#list').scrollTop=0}
 filter=Number($('#category').value);sort=$('#sort').selectedIndex
 const q=$('#query').value.toLowerCase().trim()
 const arr=shops.filter(s=>(!owned||mine(s))&&(!marketOnly||title(s)?.price)&&(filter<0||s.type===filter)&&s.search.includes(q))
 arr.sort([(a,b)=>a.rank-b.rank,(a,b)=>(title(a)&&!title(a).price?Infinity:price(a))-(title(b)&&!title(b).price?Infinity:price(b)),(a,b)=>earn(b)-earn(a),(a,b)=>a.name.localeCompare(b.name,'nb')][sort])
 $('#total').textContent=arr.length+(arr.length===1?' sted':' steder')
 const scroll=$('#list').scrollTop
 $('#list').innerHTML=arr.slice(0,limit).map(s=>'<button class="shop" onclick="selectShop('+s.i+',true)"><span>'+esc(s.name)+'<small>'+esc(s.addr||types[s.type])+'</small><small>'+esc(ownerLabel(s))+'</small></span><span class="price">'+(title(s)&&!title(s).price?(mine(s)?'Eid':'Gi bud'):fmt(price(s)))+'<small>+'+fmt(earn(s))+'/døgn</small></span></button>').join('')+(arr.length>limit?'<button onclick="limit+=60;updateList(true)">Vis flere</button>':'')+(arr.length?'':'<p>'+(q||filter>=0?'Ingen treff.':sales?'Ingen annonser ennå. Velg en av dine egne butikker og trykk «Legg ut for salg».':owned?'Kjøp en ledig butikk for å komme i gang.':'Ingen treff.')+'</p>')
 $('#list').scrollTop=scroll
}
$('#market').onclick=()=>directory(false)
$('#mine').onclick=()=>directory(true)
$('#sales').onclick=()=>directory(false,true)
$('#sort').onchange=$('#category').onchange=$('#query').oninput=()=>updateList()
function detail(){
 const s=sel,e=$('#detail')
 e.hidden=!s;$('#intro').hidden=!!s
 if(!s)return
 const t=title(s),own=mine(s)
 let html='<div class="row"><h2>'+esc(s.name)+'</h2><button class="close" aria-label="Lukk" onclick="deselect()">×</button></div><small>'+esc(s.addr||types[s.type])+'</small><p style="margin:8px 0">'+esc(ownerLabel(s))+'</p><small>Inntekt per 10 min</small><output>+'+fmt(earn(s))+'</output><div class="actions">'
 function action(label,code,secondary=false){html+='<button '+(secondary?'class="link" ':'')+'data-action="'+code+'">'+label+'</button>'}
 if(!own&&(!t||t.price))action('Kjøp for '+fmt(price(s)),'buy')
 if(own){
  if(!t.price&&t.level<3)action('Oppgrader for '+fmt(cost(s)),'upgrade')
  action(t.price?'Endre pris · '+fmt(t.price):'Legg ut for salg','list')
  if(t.price)action('Trekk annonsen','unlist',true)
 }else if(t&&!deals.some(d=>d.shop===s.id&&d.status==='open'&&d.buyer===state.id))action('Gi bud','bid')
 if(deals.some(d=>d.shop===s.id&&d.status==='open'))action('Vis bud','offers',true)
 html+='</div>'
 if(own&&!t.price&&t.level<3)html+='<small>Etter oppgradering tjener du '+fmt(Math.round(s.base*(1+.65*t.level)))+' per spilldøgn.</small>'
 if(own&&t.price)html+='<small>Andre spillere kan kjøpe direkte til annonsert pris.</small>'
 e.innerHTML=html
 e.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>b.dataset.action==='offers'?inbox():trade(b.dataset.action,s))
}
const verbs={buy:'Kjøp',list:'Publiser pris',unlist:'Trekk annonsen',bid:'Send bud',upgrade:'Oppgrader',accept:'Godta',reject:'Avslå',withdraw:'Trekk budet',counter:'Send motbud'}
function trade(action,s,d){
 const t=title(s)
 const number=['list','bid','counter'].includes(action)
 const value=d?.price??(action==='upgrade'?cost(s):price(s))
 const actor=d?(d.buyer===state.id?d.sellerName:d.buyerName):t?.nick
 const amount=number?'<label for="offerValue">Beløp i spillkroner</label><input type="number" id="offerValue" min="1" max="1000000000" step="1" value="'+value+'" required>':'<p>'+verbs[action]+' · '+fmt(value)+'</p>'
 screen='trade'
 const version=d?.rev??t?.rev??0
 const hint=action==='list'?'Andre kan kjøpe umiddelbart til denne prisen.':action==='accept'?(d.buyer===state.id?'Du kjøper butikken.':'Du selger butikken.'):'Du har '+fmt(state.cash)+' på konto.'
 exchange.innerHTML='<div class="row"><h2>'+esc(s.name)+'</h2>'+closeBtn+'</div><small>'+esc(actor&&actor!==state.name?'Motpart · '+actor:types[s.type])+'</small><form id="tradeForm" style="margin-top:16px">'+amount+'<small>'+hint+'</small><p id="actionsError" role="status"></p><button>'+verbs[action]+'</button></form>'
 $('#tradeForm').onsubmit=e=>{
  e.preventDefault()
  const amount=number?Number($('#offerValue').value):value
  sync({action,id:s.id,amount,rev:version,deal:d?.id},{buy:'Kjøpt',list:'Annonse publisert',unlist:'Annonse trukket',bid:'Bud sendt',upgrade:'Oppgradert',accept:'Handel gjennomført',reject:'Bud avslått',withdraw:'Bud trukket',counter:'Motbud sendt'}[action]+' · '+s.name)
 }
 if(!exchange.open)exchange.showModal()
}
function inbox(){
 setMenu(false);screen='inbox'
 const pos=exchange.scrollTop
 let html='<div class="row"><h2>Bud og handler</h2>'+closeBtn+'</div><small>Kun dine egne forhandlinger vises her.</small>'
 if(!deals.length)html+='<p style="margin-top:15px">Ingen bud ennå. Velg en annen spillers butikk på kartet for å gi bud.</p>'
 for(const d of deals){
  const s=shops.find(s=>s.id===d.shop),buying=d.buyer===state.id
  const status={open:d.author===state.id?'Venter på svar':'Din tur',sold:buying?'Kjøpt':'Solgt',closed:'Solgt til en annen',reject:'Avslått',withdraw:'Trukket'}[d.status]
  html+='<article><button class="link" data-shop="'+s.i+'">'+esc(s.name)+'</button><p>'+fmt(d.price)+' · '+status+'</p><small>'+(buying?'Selger · '+d.sellerName:'Kjøper · '+d.buyerName)+'</small>'
  if(d.status==='open')html+='<div class="actions">'+(d.author===state.id?['withdraw']:['accept','counter','reject']).map(k=>'<button data-bid="'+d.id+'" data-act="'+k+'">'+verbs[k]+'</button>').join('')+'</div>'
  html+='</article>'
 }
 exchange.innerHTML=html
 exchange.querySelectorAll('[data-shop]').forEach(b=>b.onclick=()=>{exchange.close();selectShop(Number(b.dataset.shop),true)})
 exchange.querySelectorAll('[data-bid]').forEach(b=>b.onclick=()=>{
  const d=deals.find(d=>d.id===Number(b.dataset.bid))
  trade(b.dataset.act,shops.find(s=>s.id===d.shop),d)
 })
 if(!exchange.open)exchange.showModal()
 exchange.scrollTop=pos
}
$('#bids').onclick=inbox
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function animate(el,frames,duration=250){
 if(reduced.matches)return
 return el.animate(frames,{duration,easing:'ease-out'})
}
function reveal(el){
 animate(el,[{opacity:.3,translate:'0 5px'},{opacity:1,translate:'0 0'}],180)
}
function amount(el,value,sign=''){
 const from=el.current??value
 cancelAnimationFrame(el.tween)
 const start=performance.now()
 function step(time){
  const t=from===value||reduced.matches?1:Math.min(1,Math.max(0,(time-start)/380))
  el.current=from+(value-from)*(1-(1-t)**3)
  el.textContent=sign+fmt(el.current)
  if(t<1)el.tween=requestAnimationFrame(step)
 }
 step(start)
}
function effect(name,x,y,frames,duration,txt=''){
 if(reduced.matches)return
 const el=document.createElement('i')
 el.className=name;el.textContent=txt;el.style.left=x+'px';el.style.top=y+'px'
 $('#effects').append(el)
 const motion=animate(el,frames,duration)
 motion.onfinish=()=>el.remove()
}
function pulse(s,celebrate=false){
 const hit=hits.find(h=>h.s===s)
 if(!hit)return
 const {x,y}=hit
 effect('ring',x,y,[{opacity:.85,transform:'scale(.65)'},{opacity:0,transform:'scale(2.5)'}],490)
 if(celebrate)for(let i=0;i<10;i++){
  const a=i*.628,r=25+i%3*8
  effect('spark',x,y,[{opacity:1,transform:'translate(0px,0px)'},{opacity:0,transform:'translate('+Math.cos(a)*r+'px,'+Math.sin(a)*r+'px) scale(.4)'}],550)
 }
}
function payout(){
 $('#effects').replaceChildren()
 animate($('#day'),[{transform:'translateY(-4px)',opacity:.3},{transform:'none',opacity:1}])
 const used=[]
 for(const h of hits){
  if(!level(h.s)||used.some(o=>Math.abs(h.x-o.x)<96&&Math.abs(h.y-o.y)<40))continue
  used.push(h)
  effect('gain',Math.max(47,Math.min(W-47,h.x)),Math.max(65,h.y),[
   {transform:'translate(-50%,-14px)',opacity:0},
   {transform:'translate(-50%,-32px)',opacity:1,offset:.25},
   {transform:'translate(-50%,-46px)',opacity:1,offset:.7},
   {transform:'translate(-50%,-58px)',opacity:0}],1080,'+'+fmt(earn(h.s)))
 }
}
const quests=[
 ['Første handel','Kjøp din første butikk.',10000,p=>p.length>=1],
 ['Fast inventar','Oppgrader en butikk til nivå 3.',30000,p=>p.some(s=>level(s)===3)],
 ['Flere bein å stå på','Ha butikker i tre ulike kategorier samtidig.',45000,p=>new Set(p.map(s=>s.type)).size>=3],
 ['Kaffepause','Ha to kafeer eller bakerier samtidig.',35000,p=>p.filter(s=>s.type===1).length>=2]

]
function missions(){
 setMenu(false)
 const dialog=$('#missions')
 dialog.innerHTML='<div class="row"><h2>Oppdrag i Bergen</h2><button class="close" aria-label="Lukk" onclick="this.closest(\'dialog\').close()">×</button></div><p>Hvert oppdrag gir en engangsbonus.</p>'+
 quests.map(([name,goal,prize],i)=>'<article><div class="row"><b>'+name+'</b>'+(state.missions[i]===2?'Hentet':state.missions[i]?'<button class="link" onclick="claim('+i+')">Hent '+fmt(prize)+'</button>':fmt(prize))+'</div><small>'+goal+'</small></article>').join('')
 if(!dialog.open)dialog.showModal()
}
function selectShop(i,focus=false){
 setMenu(false);sel=shops[i];$('#directory').close()
 detail();reveal($('#detail'));render()
 keepInView(sel,focus)
}
function deselect(){sel=null;detail();render()}
document.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||!ready||$('dialog[open]'))return
 
 if(e.key==='Escape'){if(menu.classList.contains('open'))setMenu(false);else deselect()}
})
const canvas=$('canvas'),c=canvas.getContext('2d'),mobile=()=>innerWidth<=760
let paths={},roads=[],visible=[],hits=[],cx,cy,zoom,W,H,mx,my,dpr,ready=false
const menu=$('.right'), tools=$('#tools'), toggle=$('#toggle')
function setMenu(open){
 menu.classList.toggle('open',open)
 toggle.setAttribute('aria-expanded',String(open))
}
toggle.onclick=()=>setMenu(!menu.classList.contains('open'))
$('#mobileClose button').onclick=()=>setMenu(false)
for(const el of document.querySelectorAll('dialog')){
 el.addEventListener('click',e=>{
  const r=el.getBoundingClientRect()
  if(e.target===el&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))el.close()
 })
}
// The overview fits the whole shoreline between or below the side controls.
let overview
function measureOverview(){
 const left=$('.left').getBoundingClientRect(), right=menu.getBoundingClientRect()
 const x1=left.right+12,x2=mobile()?toggle.getBoundingClientRect().left-10:right.left-12
 const middleWidth=x2-x1
 const top=Math.max(left.bottom, mobile()?0:Math.min(right.bottom,220))+18
 const bottom=Math.min($('footer').getBoundingClientRect().top,mobile()?H:tools.getBoundingClientRect().top)-14
 const across=Math.min((W-32)/2140,(bottom-top)/2000)
 const between=Math.min(middleWidth/2140,(H-40)/2000)
 if(between>=across&&between>0)return {z:between,y:1000,x:470+(mx-(x1+x2)/2)/between}
 if(across>.11)return {x:470,z:across,y:1000+(my-(top+bottom)/2)/across}
 return {x:470,z:Math.min((W-24)/2140,(H-24)/2000),y:1000}
}
function minZoom(){
 return Math.max(.015,Math.min((W-(W<600?74:140))/7984,(H-156)/5595))
}
function wideView(){
 return zoom < Math.max(minZoom()+.0001,Math.min(.17,overview.z-.0001))
}
function showHills(){
 setMenu(false);sel=null;detail()
 moveCamera(140,1884,minZoom(),520)
}
$('#hills').onclick=showHills
function showAll(){
 setMenu(false);sel=null;detail()
 overview=measureOverview()
 moveCamera(overview.x,overview.y,overview.z,420)
}
$('#overview').onclick=showAll
function startZoom(){return mobile()?Math.max(W/1530,H/1570):Math.max(W/3040,H/2240)}
function home(){setMenu(false);moveCamera(mobile()?698:810,935,startZoom())}
function keepInView(s,focus){
 const x=mx+(s.x-cx)*zoom,y=my+(s.y-cy)*zoom
 const z=focus?Math.max(zoom,1.6):wideView()?startZoom():zoom
 const panels=Array.from(document.querySelectorAll('.left,.right,footer,main>#tools,#toggle'))
  .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
 function clear(a,b){
  return !panels.some(r=>a>r.left-23&&a<r.right+23&&b>r.top-23&&b<r.bottom+23)
 }
 if(!focus&&!wideView()&&clear(x,y)){pulse(s);return}
 // Choose a point close to the center that leaves the selected shop visible.
 let best=Infinity,tx=mx,ty=my
 for(let a=18;a<W-18;a+=14){
  for(let b=18;b<H-18;b+=14){
   const dist=(a-mx)**2+(b-my)**2
   if(dist>=best||!clear(a,b))continue
   
   best=dist;tx=a;ty=b
  }
 }
 if(clear(mx,my)){tx=mx;ty=my}
 moveCamera(s.x+(mx-tx)/z,s.y+(my-ty)/z,z,focus?440:250)
}
function resize(){
 if(W===canvas.clientWidth&&H===canvas.clientHeight)return
 const atHome=!zoom||Math.abs(zoom-startZoom())<.01
 const wasHills=zoom&&Math.abs(zoom-minZoom())<.0001
 const wasOverview=overview&&Math.abs(zoom-overview.z)<.0001
 setMenu(false)
 if(mobile())$('#options').append(tools)
 else menu.after(tools)
 W=canvas.clientWidth;H=canvas.clientHeight;dpr=Math.min(2,devicePixelRatio)
 canvas.width=W*dpr;canvas.height=H*dpr;mx=W/2;my=H/2;halt();overview=measureOverview();if(wasHills){cx=140;cy=1884;zoom=minZoom()}else if(wasOverview){cx=overview.x;cy=overview.y;zoom=overview.z}else if(!zoom){cx=mobile()?698:810;cy=935}zoom=atHome?startZoom():Math.max(zoom,minZoom());bound();if(sel)keepInView(sel,false)
}
function label(n,x,y,font,col,angle=0,bg='white'){
 c.save();c.translate(x,y);c.rotate(angle);c.textAlign='center';c.textBaseline='middle';c.font=font;c.lineWidth=4;c.strokeStyle=bg;c.strokeText(n,0,0);c.fillStyle=col;c.fillText(n,0,0);c.restore()
}
function render(){
 if(!ready)return
 $('#tip').hidden=true
 let ox=mx-cx*zoom,oy=my-cy*zoom
 const boat=$('#route')
 const wide=wideView()
 $('main').classList.toggle('panorama',wide&&!sel)
 boat.hidden=wide||zoom<.18
 boat.style.transform='translate('+(ox+130*zoom)+'px,'+(oy+453*zoom)+'px) rotate(36.87deg)'
 boat.style.setProperty('--reach',(562.5*zoom)+'px')
 c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle=Hills.land;c.fillRect(0,0,W,H)
 c.save();c.translate(ox,oy);c.scale(zoom,zoom);c.lineJoin=c.lineCap='round'
 function layer(k,f,w){if(!paths[k])return;if(w){c.strokeStyle=f;c.lineWidth=w/zoom;c.stroke(paths[k])}else{c.fillStyle=f;c.fill(paths[k])}}
 const water=Hills.water
 Hills.draw(c,zoom)
 layer('boundary','#fff')
 c.save();c.clip(paths.boundary)
 layer('park','#d9e8ce');Hills.parks(c)
 layer('water',water);layer('pier','#fff')
 if(zoom>1.6)layer('building','#f5f5f5')
 if(zoom>=.21)layer('road','#e9e7e2',Math.min(1.7,zoom*3.3))
 layer('main','#d5d1c8',Math.min(2.7,zoom*6));c.restore()
 layer('boundary','#405550',zoom<.21?1:1.4)
 c.restore()
 Hills.edges(c,ox,oy,zoom,W,H)
 Hills.peaks(c,ox,oy,zoom,W,H)
 if(wide){
  hits=[]
  label('Bergen',ox+310*zoom,oy+970*zoom,'bold '+(zoom<.08?15:20)+'px Georgia,serif','#293b42')
  return
 }
 const spaces=[]
 const names=[['Vågen',392,579,.69,true],['Bryggen',685,545],['Fisketorget',627,953],['Torgallmenningen',565,1128],['Nordnes',-135,653],['Nordnesparken',-531,343],['Nøstet',-103,1366],['Bergenhus',331,292],['Fjellsiden',1205,595],['Smålungeren',899,1403,-.55,true],['Nygård',625,1546]]
 for(const [n,a,b,angle=0,sea=false] of names){
  let x=a*zoom+ox,y=b*zoom+oy
  if(x<0||y<0||x>W||y>H||mobile()&&n==='Fisketorget'&&zoom<.52)continue
  if(n==='Nordnesparken'&&zoom<.68)continue
  if(zoom<.19&&n!=='Bryggen'&&n!=='Nordnes')continue
  if(zoom<.36&&!['Nordnes','Bryggen','Torgallmenningen','Nygård','Fjellsiden'].includes(n))continue
  if(zoom<.23&&['Fjellsiden','Nygård'].includes(n))continue
  let fs=zoom<.36?13:mobile()?14:17
  if(sea&&n==='Smålungeren'&&zoom<.55)continue
  label(n,x,y,(sea?'italic ':'')+fs+'px Georgia,serif',sea?'#536976':'#454545',angle,sea?water:'#fff')
  if(!sea)spaces.push([x,y,n.length*fs*.24])
 }
 hits=[]
 const gap=zoom<.6?Math.max(32,zoom*130):mobile()?Math.max(38,Math.min(57,45/zoom)):Math.max(44,Math.min(110,100/zoom))
 for(let s of sel?[sel,...visible]:visible){
  let x=ox+s.x*zoom,y=oy+s.y*zoom
  if(x<0||x>W||y<0||y>H||hits.some(h=>Math.hypot(h.x-x,h.y-y)<(level(s)?21:gap)))continue
  if(s!==sel&&!level(s)&&(x<12||x>W-12||y<12||y>H-12||spaces.some(([a,b,w])=>Math.abs(x-a)<w+11&&Math.abs(y-b)<21)))continue
  hits.push({x,y,s})
 }
 if($('#names').checked){
  let used=[]
  for(let [n,x,y,a,len] of roads){
   x=x*zoom+ox;y=y*zoom+oy
   if(x<0||x>W||y<0||y>H||len*zoom<n.length*5||used.some(p=>Math.hypot(x-p[0],y-p[1])<98)||spaces.some(p=>Math.hypot(x-p[0],y-p[1])<77)||hits.some(h=>{let dx=h.x-x,dy=h.y-y;return Math.abs(dx*Math.cos(a)+dy*Math.sin(a))<n.length*3.6+13&&Math.abs(dy*Math.cos(a)-dx*Math.sin(a))<19}))continue
   used.push([x,y]);label(n,x,y,'13px Arial','#777',Math.abs(a)>1.57?a+Math.PI:a)
  }
 }
 for(let {x,y,s} of hits.slice().reverse()){
  let radius=zoom<.6?Math.max(4,zoom*14):mobile()?7:Math.min(10,Math.max(8,W/98))
  c.beginPath();c.arc(x,y,radius,0,7);c.fillStyle=mine(s)?'#1759b6':title(s)?.price?'#be5322':title(s)?'#222':'#929292';c.fill()
  if(sel===s){c.beginPath();c.arc(x,y,radius+4,0,7);c.strokeStyle='#111';c.lineWidth=1.8;c.stroke()}
 }
}
let cameraFrame=0,goalZoom,dragFrame=0
function halt(){
 cancelAnimationFrame(cameraFrame);cameraFrame=0;goalZoom=null
 cancelAnimationFrame(dragFrame);dragFrame=0
}
function moveCamera(x,y,z,duration=360){
 halt()
 const x0=cx,y0=cy,z0=zoom,start=performance.now()
 goalZoom=z
 $('#effects').replaceChildren()
 function step(time){
  const t=reduced.matches||!duration?1:Math.min(1,Math.max(0,(time-start)/duration))
  const k=1-(1-t)**3
  zoom=z0+(z-z0)*k
  const a=k*z/zoom
  cx=x0+(x-x0)*a;cy=y0+(y-y0)*a
  if(t<1)cameraFrame=requestAnimationFrame(step)
  else{cameraFrame=0;goalZoom=null}
  bound()
 }
 if(reduced.matches||!duration)step(start)
 else cameraFrame=requestAnimationFrame(step)
}
function focusZoom(f,x=mx,y=my,duration=205){
 let n=Math.min(10,Math.max(minZoom(),(goalZoom??zoom)*f))
 if(n<=minZoom()+.00001){moveCamera(140,1884,minZoom(),duration);return}
 moveCamera(cx+(x-mx)*(1/zoom-1/n),cy+(y-my)*(1/zoom-1/n),n,duration)
}
function drag(){
 if(dragFrame)return
 dragFrame=requestAnimationFrame(()=>{dragFrame=0;bound()})
}
function bound(){
 const margin=Math.max(0,Math.min(1,(zoom/minZoom()-1)*1.5))
 cx=140+Math.max(-4300*margin,Math.min(4300*margin,cx-140))
 cy=1884+Math.max(-3200*margin,Math.min(3200*margin,cy-1884))
 render()
}
$('#plus').onclick=()=>focusZoom(1.45);$('#minus').onclick=()=>focusZoom(1/1.45);$('#home').onclick=()=>{sel=null;detail();home()}
canvas.onwheel=e=>{e.preventDefault();focusZoom(Math.exp(-e.deltaY*.0018),e.offsetX,e.offsetY,140)}
let fingers=new Map(),moved=0
function distance(){let [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
canvas.onpointerdown=e=>{setMenu(false);halt();canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.offsetX,y:e.offsetY});moved=fingers.size>1?20:0}
$('#names').onchange=render
const tip=$('#tip')
canvas.onpointerleave=()=>tip.hidden=true
function overCity(x,y){
 return wideView()&&Math.hypot(x-mx-(310-cx)*zoom,y-my-(970-cy)*zoom)<Math.max(42,950*zoom)
}
function find(x,y){
 let closest,limit=mobile()?20:16
 for(const h of hits){
  const d=Math.hypot(h.x-x,h.y-y)
  if(d<limit){closest=h;limit=d}
 }
 return closest
}
canvas.onpointermove=e=>{
 let a=fingers.get(e.pointerId),x=e.offsetX,y=e.offsetY
 if(!a){
  let h=find(x,y);canvas.style.cursor=h||overCity(x,y)?'pointer':'grab';tip.hidden=!h
  if(h)tip.textContent=h.s.name+' · '+(title(h.s)?ownerLabel(h.s):fmt(h.s.price))
  return
 }
let d=fingers.size==2?distance():0;fingers.set(e.pointerId,{x,y});if(d){const [a,b]=fingers.values();return focusZoom(distance()/d,(a.x+b.x)/2,(a.y+b.y)/2,0)}
moved+=Math.hypot(x-a.x,y-a.y);cx-=(x-a.x)/zoom;cy-=(y-a.y)/zoom;if(moved>6)$('#effects').replaceChildren();drag()}
canvas.onpointercancel=e=>fingers.delete(e.pointerId)
canvas.onpointerup=e=>{fingers.delete(e.pointerId);if(moved>6)return;if(overCity(e.offsetX,e.offsetY))return home();let h=find(e.offsetX,e.offsetY);if(h)selectShop(h.s.i);else deselect()}
onresize=resize;resize()
fetch('bergen.json?v=nordnes1').then(r=>r.json()).then(([data,entries,r])=>{
roads=r
for(let [k,lines] of Object.entries(data)){let p=paths[k]=new Path2D();for(let l of lines){p.moveTo(l[0],l[1]);for(let i=2;i<l.length;i+=2)p.lineTo(l[i],l[i+1])}}
shops=entries.map(([id,name,x,y,k,addr],i)=>{
let type=['n5452039649','n5608101098'].includes(id)?6:kind(k),seed=Number(id.slice(1))%997,price=(15+seed%65)*5000,base=Math.round(price*(.035+(seed%32)*.001)/50)*50
let j=['Kaffemisjonen','H&M','Baker Brun','Narvesen','Starbucks','Normal','Godt Brød'].indexOf(name)
return {i,id,name,x,y,addr,type,price,base,rank:j<0?100+seed:j+Math.hypot(x-705,y-940)/280,search:(name+' '+addr+' '+types[type]).toLowerCase()}
})
let used=new Set();for(let s of shops.slice().sort((a,b)=>a.rank-b.rank)){if(used.has(s.name))s.rank+=1100;used.add(s.name)}
ready=true;visible=shops;render();overview=measureOverview();reveal($('#frame'))
sync()
setInterval(()=>{if(!document.hidden&&!busy&&Date.now()-refreshAt>12000)sync()},15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!busy)sync()})
}).catch(e=>{console.error(e);notice('Kartet kunne ikke lastes. Last siden på nytt.')})
