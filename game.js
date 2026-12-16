const $=s=>document.querySelector(s)
const types=['Butikker','Kafé og bakeri','Mat og drikke','Klær og mote','Dagligvarer','Velvære','Opplevelser']
const kind=k=>['cafe','bakery','ice_cream','pastry','coffee'].includes(k)?1:['restaurant','fast_food','pub','bar','biergarten'].includes(k)?2:['clothes','shoes','jewelry','fashion_accessories','bag','boutique'].includes(k)?3:['supermarket','convenience','kiosk','greengrocer','deli','seafood','butcher'].includes(k)?4:['hairdresser','beauty','massage','tattoo','cosmetics'].includes(k)?5:0
let state=JSON.parse(localStorage.bykongen||'null')||{day:1,cash:500000,owned:{}},shops=[],sel,owned=false,filter=-1,sort=0,limit=60,timer
const fmt=n=>Math.round(n).toLocaleString('nb-NO')+' kr',esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),level=s=>state.owned[s.id]||0,earn=s=>Math.round(s.base*(1+.65*Math.max(0,level(s)-1))),cost=s=>Math.round(s.price*.5),sell=s=>Math.round(.8*(s.price+cost(s)*(level(s)-1))),portfolio=()=>shops.filter(level),profit=()=>portfolio().reduce((a,s)=>a+earn(s),0)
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
state.missions??=[0,0,0,0]
function track(){
 const p=portfolio()
 let unlocked=false
 quests.forEach((q,i)=>{
  if(!state.missions[i]&&q[3](p)){state.missions[i]=1;unlocked=true}
 })
 const b=$('#goals'),due=state.missions.filter(v=>v===1).length
 b.textContent=due?'Hent bonus ('+due+')':'Oppdrag ('+state.missions.filter(Boolean).length+'/'+quests.length+')'
 b.classList.toggle('ready',!!due)
 if(unlocked)reveal(b)
}
function missions(){
 setMenu(false)
 const dialog=$('#missions')
 dialog.innerHTML='<div class="row"><h2>Oppdrag i Bergen</h2><button class="close" aria-label="Lukk" onclick="this.closest(\'dialog\').close()">×</button></div><p>Hvert oppdrag gir en engangsbonus.</p>'+
 quests.map(([name,goal,prize],i)=>'<article><div class="row"><b>'+name+'</b>'+(state.missions[i]===2?'Hentet':state.missions[i]?'<button class="link" onclick="claim('+i+')">Hent '+fmt(prize)+'</button>':fmt(prize))+'</div><small>'+goal+'</small></article>').join('')
 if(!dialog.open)dialog.showModal()
}
function claim(i){
 if(state.missions[i]!==1)return
 state.cash+=quests[i][2];state.missions[i]=2
 $('#missions').close();refresh();notice('Bonus! +'+fmt(quests[i][2]));checkWin()
}
function checkWin(){
 if(state.cash>=2000000&&!state.won){state.won=true;localStorage.bykongen=JSON.stringify(state);rules(true)}
}
$('#goals').onclick=missions

function notice(t){clearTimeout(timer);$('#toast').textContent=t;$('#toast').hidden=false;reveal($('#toast'));timer=setTimeout(()=>$('#toast').hidden=true,2400)}
function refresh(){
track();localStorage.bykongen=JSON.stringify(state);amount($('#money'),state.cash);amount($('#income'),profit(),'+');$('#day').textContent='Dag '+state.day;$('#count').textContent=portfolio().length
visible=portfolio().concat(shops.filter(s=>!level(s)).sort((a,b)=>a.rank-b.rank))
render();detail()
}
types.forEach((name,i)=>$('#category').add(new Option(name,i)))
function directory(mine){
 setMenu(false)
 owned=mine
 $('#listname').textContent=owned?'Mine butikker':'Alle butikker'
 $('#category').value=-1;$('#query').value=''
 updateList()
 $('#directory').showModal()
}
function updateList(more=false){
 if(!more){limit=60;$('#list').scrollTop=0}
 filter=Number($('#category').value);sort=$('#sort').selectedIndex
let q=$('#query').value.toLowerCase().trim()
let arr=shops.filter(s=>(!owned||level(s))&&(filter<0||s.type===filter)&&s.search.includes(q))
arr.sort([(a,b)=>a.rank-b.rank,(a,b)=>a.price-b.price,(a,b)=>earn(b)-earn(a),(a,b)=>a.name.localeCompare(b.name,'nb')][sort])
$('#total').textContent=arr.length+(arr.length==1?' sted':' steder')
 $('#list').innerHTML=arr.slice(0,limit).map(s=>'<button class="shop" onclick="selectShop('+s.i+',true)"><span>'+esc(s.name)+'<small>'+esc(s.addr||types[s.type])+(level(s)?' · Eid, nivå '+level(s):'')+'</small></span><span class="price">'+(level(s)?'Salgsverdi ':'')+fmt(level(s)?sell(s):s.price)+'<small>+'+fmt(earn(s))+'/dag</small></span></button>').join('')+(arr.length>limit?'<button onclick="limit+=60;updateList(true)">Vis flere</button>':'')+(arr.length?'':'<p>'+(owned&&!portfolio().length?'Du har ingen butikker ennå.':'Ingen treff. Prøv et annet søk.')+'</p>')
}
$('#market').onclick=()=>directory(false)
$('#mine').onclick=()=>directory(true)
$('#sort').onchange=$('#category').onchange=$('#query').oninput=()=>updateList()
function selectShop(i,focus=false){
 setMenu(false);sel=shops[i];$('#directory').close()
 detail();reveal($('#detail'));render()
 keepInView(sel,focus)
}
function deselect(){sel=null;detail();render()}
function detail(){
 let s=sel,e=$('#detail');e.hidden=!s;$('#intro').hidden=!!s;if(!s)return
 let l=level(s),p=l?cost(s):s.price
 e.innerHTML='<div class="row"><h2>'+esc(s.name)+'</h2><button class="close" aria-label="Lukk" onclick="deselect()">×</button></div><small>'+esc(s.addr||types[s.type])+(l?' · Nivå '+l:'')+'</small><div style="margin-top:10px">Inntekt per dag <output>+'+fmt(earn(s))+'</output></div><div class="actions">'+(l===3?'Maksimalt nivå':'<button id="buy" '+(state.cash<p?'disabled':'')+'>'+(l?'Oppgrader':'Kjøp')+' for '+fmt(p)+'</button>')+(l?'<button class="link" id="sell">Selg for '+fmt(sell(s))+'</button>':'')+'</div>'+(l==3?'':'<small>'+(state.cash<p?'Du mangler '+fmt(p-state.cash):l?'Ny inntekt per dag blir '+fmt(Math.round(s.base*(1+.65*l))):'Saldo etter kjøp blir '+fmt(state.cash-p))+'</small>')
if($('#buy'))$('#buy').onclick=()=>{if(state.cash<p||level(s)!==l)return;state.cash-=p;state.owned[s.id]=l+1;refresh();pulse(s,true);notice((l?'Oppgradert · ':'Du eier nå ')+s.name)}
if(l)$('#sell').onclick=()=>{if(portfolio().length===1&&state.cash+sell(s)<75000)return notice('Vent til du har råd til et nytt sted');if(confirm('Selge '+s.name+' for '+fmt(sell(s))+'?')){state.cash+=sell(s);delete state.owned[s.id];refresh();notice('Solgt · '+s.name);checkWin()}}
}
$('#next').onclick=()=>{let p=profit();if(!p)return notice(state.cash<75000?'For lite penger. Start på nytt under Spilleregler':'Kjøp et sted først');state.day++;state.cash+=p;refresh();payout();checkWin()}
function rules(win=false){setMenu(false);let d=$('#rules');d.innerHTML='<h2>'+(win?'Du vant i B-Town!':'Slik spiller du B-Town')+'</h2><p>'+(win?'Du nådde 2 millioner på dag '+state.day+'. Du kan fortsette å bygge videre.':'Start med 500 000 kr. Målet er å ha 2 millioner kr på konto på færrest mulig dager.')+'</p><p>Velg et sted i listen eller på kartet. Trykk på Neste dag for å få inntektene fra alle stedene dine. Oppgrader opptil to ganger eller selg for 80 % av investeringen.</p><p>Velg «Hele kartet» for å se spillområdet fra Nordnes til Nygård. Linjen viser spillgrensen. Zoom inn for å se flere steder. Bruk søket når flere deler samme adresse. Blå prikker viser butikkene dine. Under Oppdrag kan du hente bonuser. Trykk N for neste dag.</p><small>Navn og plasseringer er hentet fra OpenStreetMap i Bergen sentrum. Noen steder kan mangle eller ha flyttet. Alle beløp og eierskap er oppdiktet. Spillet lagres i denne nettleseren.</small><button class=btn style="margin:18px 15px 0 0" onclick="this.parentElement.close()">Fortsett</button><button class=sell id=reset>Start på nytt</button>';d.showModal();$('#reset').onclick=()=>{if(confirm('Slette fremgangen og begynne på nytt?')){localStorage.removeItem('bykongen');location.reload()}}}
$('#help').onclick=()=>rules()
document.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||!ready||$('dialog[open]'))return
 if(e.key.toLowerCase()==='n')$('#next').click()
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
function minZoom(){return overview.z}
function showAll(){
 setMenu(false);sel=null;detail()
 overview=measureOverview()
 moveCamera(overview.x,overview.y,overview.z,420)
}
$('#overview').onclick=showAll
function startZoom(){return Math.max(W/1380,H/1380)}
function home(){setMenu(false);moveCamera(698,935,startZoom())}
function keepInView(s,focus){
 const x=mx+(s.x-cx)*zoom,y=my+(s.y-cy)*zoom
 const z=focus?Math.max(zoom,1.6):zoom
 const panels=Array.from(document.querySelectorAll('.left,.right,footer,main>#tools,#toggle'))
  .map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height)
 function clear(a,b){
  return !panels.some(r=>a>r.left-23&&a<r.right+23&&b>r.top-23&&b<r.bottom+23)
 }
 if(!focus&&clear(x,y)){pulse(s);return}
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
 const wasOverview=overview&&Math.abs(zoom-overview.z)<.0001
 setMenu(false)
 if(mobile())$('#options').append(tools)
 else menu.after(tools)
 W=canvas.clientWidth;H=canvas.clientHeight;dpr=Math.min(2,devicePixelRatio)
 canvas.width=W*dpr;canvas.height=H*dpr;mx=W/2;my=H/2;halt();overview=measureOverview();if(wasOverview){cx=overview.x;cy=overview.y;zoom=overview.z}else if(!zoom){cx=698;cy=935}zoom=atHome?startZoom():Math.max(zoom,minZoom());bound();if(sel)keepInView(sel,false)
}
function label(n,x,y,font,col,angle=0,bg='white'){
 c.save();c.translate(x,y);c.rotate(angle);c.textAlign='center';c.textBaseline='middle';c.font=font;c.lineWidth=4;c.strokeStyle=bg;c.strokeText(n,0,0);c.fillStyle=col;c.fillText(n,0,0);c.restore()
}
function render(){
 if(!ready)return
 $('#tip').hidden=true
 let ox=mx-cx*zoom,oy=my-cy*zoom
 const boat=$('#route')
 boat.hidden=false
 boat.style.transform='translate('+(ox+130*zoom)+'px,'+(oy+453*zoom)+'px) rotate(36.87deg)'
 boat.style.setProperty('--reach',(562.5*zoom)+'px')
 c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#eeefed';c.fillRect(0,0,W,H)
 c.save();c.translate(ox,oy);c.scale(zoom,zoom);c.lineJoin=c.lineCap='round'
 function layer(k,f,w){if(!paths[k])return;if(w){c.strokeStyle=f;c.lineWidth=w/zoom;c.stroke(paths[k])}else{c.fillStyle=f;c.fill(paths[k])}}
 const water='#dbe6eb'
 layer('sea',water)
 layer('boundary','#fff')
 c.save();c.clip(paths.boundary)
 layer('park','#e5efdf')
 layer('water',water);layer('pier','#fff')
 if(zoom>1.6)layer('building','#f5f5f5')
 layer('road','#e7e7e7',1.5);layer('main','#d2d2d2',2.5);c.restore()
 layer('boundary','#47535a',1.45)
 c.restore()
 const spaces=[]
 const names=[['Vågen',392,579,.69,true],['Bryggen',685,545],['Fisketorget',627,953],['Torgallmenningen',565,1128],['Nordnes',-135,653],['Nordnesparken',-531,343],['Nøstet',-103,1366],['Bergenhus',331,292],['Fjellsiden',1205,595],['Smålungeren',899,1403,-.55,true],['Nygård',625,1546]]
 for(const [n,a,b,angle=0,sea=false] of names){
  let x=a*zoom+ox,y=b*zoom+oy
  if(x<0||y<0||x>W||y>H||mobile()&&n==='Fisketorget'&&zoom<.52)continue
  if(n==='Nordnesparken'&&zoom<.68)continue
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
  c.beginPath();c.arc(x,y,radius,0,7);c.fillStyle=level(s)?'#1759b6':sel===s?'#191919':'#929292';c.fill()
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
 if(n<=minZoom()+.00001){moveCamera(overview.x,overview.y,minZoom(),duration);return}
 moveCamera(cx+(x-mx)*(1/zoom-1/n),cy+(y-my)*(1/zoom-1/n),n,duration)
}
function drag(){
 if(dragFrame)return
 dragFrame=requestAnimationFrame(()=>{dragFrame=0;bound()})
}
function bound(){
 cx=Math.max(-600,Math.min(1540,cx))
 cy=Math.max(0,Math.min(2000,cy))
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
  let h=find(x,y);canvas.style.cursor=h?'pointer':'grab';tip.hidden=!h
  if(h){tip.textContent=h.s.name+' · '+(level(h.s)?'+'+fmt(earn(h.s))+'/dag':fmt(h.s.price))}
  return
 }
let d=fingers.size==2?distance():0;fingers.set(e.pointerId,{x,y});if(d){const [a,b]=fingers.values();return focusZoom(distance()/d,(a.x+b.x)/2,(a.y+b.y)/2,0)}
moved+=Math.hypot(x-a.x,y-a.y);cx-=(x-a.x)/zoom;cy-=(y-a.y)/zoom;if(moved>6)$('#effects').replaceChildren();drag()}
canvas.onpointercancel=e=>fingers.delete(e.pointerId)
canvas.onpointerup=e=>{fingers.delete(e.pointerId);if(moved>6)return;let h=find(e.offsetX,e.offsetY);if(h)selectShop(h.s.i);else deselect()}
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
ready=true;refresh();overview=measureOverview();reveal($('#frame'))
}).catch(e=>{console.error(e);notice('Kartet kunne ikke lastes. Last siden på nytt.')})
