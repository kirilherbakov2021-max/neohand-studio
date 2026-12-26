'use strict';
(()=>{
const $=id=>document.getElementById(id), ctx=id=>$(id).getContext('2d')
const iconPaths={
 feather:'M3 21l12-12M6 18v-6L15 3q7-2 6 5l-4 5h-5l2 2-3 3z',
 write:'M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4 M3 22h17',
 nodes:'M6 18Q6 6 18 6 M3 16h5v5H3z M16 3h5v5h-5z M3 6h8m-5-3v6 M13 18h8m-4-4v8',
 books:'M4 3v18m4-18v18m4-18v18M15 4l5 16',
 machine:'M6 8V3h12v5 M6 17H3V8h18v9h-3 M6 14h12v7H6z M17 11h1',
 lines:'M3 5h18M3 10h18M3 15h18M3 20h18',
 all:'M3 4h18v6H3zM3 14h18v6H3z',
 grid:'M3 3h18v18H3zM9 3v18m6-18v18M3 9h18M3 15h18',
 blank:'M5 3h14v18H5z',
 reset:'M4 10a8 8 0 1 1 1 7 M4 4v6h6',
 left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6',
 download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
 random:'M3 6h3c6 0 6 12 12 12h3m-3-3 3 3-3 3 M3 18h3q2 0 4-4M14 9q2-3 4-3h3m-3-3 3 3-3 3',
 upload:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
 zoom:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 next:'M4 12h16m-6-6 6 6-6 6',
 image:'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M14 8h1'
}
for(const btn of document.querySelectorAll('[data-icon]')){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
 const path=document.createElementNS(svg.namespaceURI,'path')
 path.setAttribute('d',iconPaths[btn.dataset.icon]);svg.append(path);btn.prepend(svg)
}
const study=null // Filled only in an explicitly separate offline study edition.

let timer
function notice(msg){
 $('alert').hidden=false;$('alert').textContent=msg
 clearTimeout(timer);timer=setTimeout(()=>$('alert').hidden=true,6000)
}
const safe=fn=>async e=>{try{await fn(e)}catch(err){notice(err.message)}}
const click=(id,fn)=>$(id).onclick=safe(fn)
function addFields(id,rows){
 for(const [key,title,value=''] of rows){
  const l=document.createElement('label'),el=document.createElement('input')
  el.type=['up','down','seed'].includes(key)?'text':'number'
  el.step='any';el.value=value;el.id=key;l.textContent=title;l.append(el);$(id).append(l)
 }
}
addFields('page',[['gridStep','Шаг сетки',5],['width','Ширина',165],['height','Высота',205]])
addFields('margins',[['left','Слева',15],['right','Справа',10],['top','Сверху',10],['bottom','Снизу',10]])
addFields('type',[['size','Высота, мм',4],['step','Шаг строки, мм',10]])
addFields('metrics',[['base','База Y, px'],['unit','Высота строчной, px'],['advance','Шаг знака, px']])
addFields('profile',[['pw','Ширина, мм'],['ph','Высота, мм'],['clearance','Отступ от края, мм'],['drawSpeed','Письмо, мм/мин'],['travelSpeed','Холостой ход, мм/мин'],['up','Поднять перо'],['down','Опустить перо']])
const val=id=>$(id).value,num=id=>$(id).valueAsNumber,check=id=>$(id).checked
function download(name,data,type){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function tab(id){
 for(const el of document.querySelectorAll('main'))el.hidden=el.id!==id
 for(const el of document.querySelectorAll('nav button'))el.classList.toggle('active',el.dataset.tab===id)
 if(id==='studio')build()
 if(id==='sketch')proof()
 for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-current',b.dataset.tab===id?'page':'false')
 if(id==='library')catalog()
}
for(const btn of document.querySelectorAll('nav button'))btn.onclick=()=>tab(btn.dataset.tab)
let samples=[],db,selected='а',page=0,result,s,view
let fonts=[{name:'Мой почерк',items:[]}],active=0,revision=0
let loaded=false
const controls=['createFont','renameFont','restore','activeFont','writingFont','draft','save','backup']
function enable(){
 loaded=true
 for(const k of controls)$(k).disabled=false
 refreshFonts();build();catalog()
}
function refreshFonts(){
 for(const id of ['activeFont','writingFont']){
  $(id).replaceChildren(...fonts.map((f,n)=>new Option(f.name,n)))
  $(id).value=active
 }
 $('status').textContent=(db?'Локально':'В памяти')+' · '+samples.filter(x=>x.confirmed).length+'/'+samples.length
 $('removeFont').disabled=fonts.length===1
 $('storage').title=fonts[active].name+' · Открыть библиотеку'
}
function persist(next){
 if(!loaded)throw Error('Библиотека ещё загружается')
 Registry.validate(next)
 samples=next;fonts[active].items=next
 if(db)try{
  const tr=db.transaction('registry','readwrite'),st=tr.objectStore('registry')
  const before=revision++,snapshot={fonts:fonts.map(f=>({...f})),active,revision}
  const version=st.get('version')
  tr.onabort=()=>memory('Изменения не записаны. Возможно, библиотека открыта в другой вкладке. Сохраните JSON.')
  version.onsuccess=()=>{
   if((version.result||0)!==before){tr.abort();return}
   st.put(snapshot,'collections');st.put(snapshot.revision,'version');st.delete('samples')
  }
 }catch{memory('Скачайте JSON до закрытия страницы')}
 refreshFonts();build()
}
function memory(msg){
 db=null;enable()
 notice(typeof msg==='string'?msg:'Хранилище недоступно. Скачайте JSON перед закрытием.')
}
function init(){
 for(const k of controls)$(k).disabled=true
 try{
 const req=indexedDB.open('neohand-personal-v1',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('registry')
 req.onerror=memory
 req.onsuccess=()=>{
  const base=req.result,st=base.transaction('registry').objectStore('registry'),q=st.get('collections'),old=st.get('samples')
  st.transaction.onabort=memory
  st.transaction.oncomplete=()=>{try{
   const data=q.result||{active:0,fonts:[{name:'Мой почерк',items:old.result||[]}],revision:0}
   for(const f of data.fonts)Registry.validate(f.items)
   samples=data.fonts[data.active].items;fonts=data.fonts;active=data.active;revision=data.revision;db=base
   enable()
  }catch{memory('Ошибка чтения библиотеки. Восстановите её из JSON.')}}
 }
 }catch{memory()}
}
function activate(n){
 if(current&&!$('saved').textContent&&!confirm('Сменить почерк и оставить несохранённые изменения?')){refreshFonts();return false}
 active=n
 raw=image=source=corners=plane=rect=null;sheet.width=650;sheet.height=430
 $('noPhoto').hidden=false;$('hint').textContent='Загрузите JPEG или PNG. Обведите один знак мышью.'
 newCrop()
 const items=fonts[n].items
 selected=items[0]?.char||'а';$('filter').value='all';$('findChar').value='';$('char').value=''
 page=0;persist(items);catalog();return true
}
function addFont(name,items){
 fonts.push({name,items})
 if(!activate(fonts.length-1)){fonts.pop();refreshFonts();return}
 tab('library')
}
for(const id of ['activeFont','writingFont'])$(id).onchange=safe(()=>activate(+val(id)))
let rename=false
function naming(edit){
 rename=edit
 $('fontName').value=edit?fonts[active].name:''
 $('namingTitle').textContent=edit?'Переименовать почерк':'Новый почерк'
 $('fontError').textContent='';$('naming').showModal();$('fontName').select()
}
click('createFont',()=>naming(false));click('renameFont',()=>naming(true))
click('cancelName',()=>$('naming').close())
$('fontForm').onsubmit=safe(e=>{
 e.preventDefault()
 const name=val('fontName').trim()
 if(!name||fonts.some((f,i)=>f.name===name&&(!rename||i!==active))){
  $('fontError').textContent='Укажите новое уникальное название';return
 }
 $('naming').close()
 if(rename){fonts[active].name=name;persist(samples)}else addFont(name,[])
})
click('removeFont',()=>{
 if(fonts.length<2||!confirm('Удалить «'+fonts[active].name+'» и все образцы этого почерка? Отменить удаление нельзя. Перед удалением сохраните JSON.'))return
 const removed=fonts.splice(active,1)[0]
 if(!activate(0)){fonts.splice(active,0,removed);refreshFonts()}
})
click('reviewFirst',()=>edit(samples.find(x=>!x.confirmed)))
click('backup',()=>download('NeoHand-'+fonts[active].name.replace(/[^\p{L}\p{N} _-]/gu,'_')+'.json',Registry.encode(samples),'application/json'))
$('restore').onchange=safe(async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return
 const incoming=Registry.decode(await file.text())
 const label=file.name.replace(/\.json$/i,'').replace(/^(?:Horus|NeoHand)-/,'').trim().slice(0,39)||'Импорт'
 let name=label,i=2
 while(fonts.some(f=>f.name===name))name=label+' ('+(i++)+')'
 addFont(name,incoming)
})
click('resolve',()=>{
 const chars=[...new Set([...result.missing,...result.insufficient])]
 $('findChar').value=chars.join('');$('filter').value='all';selected=chars[0]||selected;tab('library')
})
function catalog(){
 const counts=new Map(),alphabet=$('alphabet'),entries=$('entries')
 alphabet.replaceChildren();entries.replaceChildren()
 for(const x of samples)if(x.confirmed)counts.set(x.char,(counts.get(x.char)||0)+1)
 const all=Object.values(groups).join('')
 $('tally').textContent='Образцов · '+samples.length+'   /   Проверено · '+samples.filter(x=>x.confirmed).length
 $('reviewFirst').hidden=!samples.some(x=>!x.confirmed)
 const extra=[...new Set(samples.map(x=>x.char).filter(c=>!all.includes(c)))].join('')
 $('summary').textContent='Готово '+[...all].filter(c=>counts.get(c)>=7).length+' из '+all.length+' · Черновики '+samples.filter(x=>!x.confirmed).length+' · Знак «+» показывает число черновиков.'
 for(const [title,chars] of Object.entries({...groups,'Другие':extra})){
  if(!chars)continue
  const h=document.createElement('h2');h.textContent=title;let shown=false
  for(const c of chars){
   const b=document.createElement('button'),small=document.createElement('small'),n=counts.get(c)||0
   const draft=samples.some(x=>x.char===c&&!x.confirmed)
   if(val('findChar')&&!val('findChar').includes(c))continue
   if(({draft:!draft,ready:n<7,short:n>=7})[val('filter')])continue
   if(!shown){alphabet.append(h);shown=true}
   b.textContent=c;small.textContent=n+'/7'+(samples.some(x=>x.char===c&&!x.confirmed)?' +'+samples.filter(x=>x.char===c&&!x.confirmed).length:'')
   b.append(small);b.className=c===selected?'active':n>=7?'ready':draft?'hasDraft':''
   b.onclick=()=>{selected=c;catalog();entries.scrollIntoView({block:'nearest'})};alphabet.append(b)
  }
 }
 if(!alphabet.childElementCount)alphabet.textContent='Подходящих знаков нет'
 const btn=document.createElement('button');btn.textContent='+ Образец «'+selected+'»'
 btn.onclick=()=>{tab('editor');$('char').value=selected;newCrop()}
 entries.append(btn)
 for(const x of samples.filter(x=>x.char===selected)){
  const b=document.createElement('button'),img=new Image(),del=document.createElement('button')
  img.src=x.photo;b.append(img,x.confirmed?'Проверен':'Черновик '+(/^K\d{3}$/.test(x.id)?x.id:''));b.title='Источник '+x.source.slice(0,12)+' · '+x.rect.map(Math.round).join(', ')
  b.onclick=safe(()=>edit(x));del.textContent='×';del.title='Удалить'
  del.onclick=()=>{if(confirm('Удалить образец?')){persist(samples.filter(y=>y!==x));catalog();if(current?.id===x.id)newCrop()}}
  const pair=document.createElement('span');pair.className='sample';pair.append(b,del);entries.append(pair)
 }
}
function point(el,e){
 const r=el.getBoundingClientRect()
 return [Math.max(0,Math.min(el.width,(e.clientX-r.left)*el.width/r.width)),Math.max(0,Math.min(el.height,(e.clientY-r.top)*el.height/r.height))]
}
function box(a,b){return [Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1])]}
function line(c,p,color,width){
 c.beginPath();for(const [x,y] of p)c.lineTo(x,y)
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function profile(){
 return {width:num('pw'),height:num('ph'),origin:val('origin'),clearance:num('clearance'),reverseX:check('rx'),reverseY:check('ry'),drawSpeed:num('drawSpeed'),travelSpeed:num('travelSpeed'),up:val('up').trim(),down:val('down').trim(),confirmed:check('approved')}
}
function build(){
 $('length').textContent='Знаков  '+[...val('copy')].length
 $('resolve').hidden=true
 $('startHere').hidden=!!(samples.length||val('copy').trim())
 $('randomize').disabled=!val('copy').trim()
 $('zip').disabled=$('svg').disabled=$('gcode').disabled=true
 const p=profile()
 $('lock').textContent='G-code заблокирован. Нужен проверенный профиль.'
 $('smoothPct').textContent=$('editPct').textContent=val('smoothing')+' %'
 $('percent').textContent=val('variation')+' %'
 try{
  s={paper:val('paper'),seed:val('seed'),smoothing:+val("smoothing")/100,variation:+val('variation')/100,printGrid:check('printGrid')}
  for(const k of ['width','height','gridStep','left','right','top','bottom','size','step'])s[k]=num(k)
  result=Core.layout(val('copy'),samples,s)
  page=Math.min(page,result.pages.length-1)
  view=[0,0,s.width,s.height]
  render()
  const msg=[]
  $('resolve').hidden=!(result.missing.length||result.insufficient.length)
  if(result.missing.length)msg.push('Нет подтверждённых образцов для '+result.missing.join(' '))
  if(result.insufficient.length)msg.push('Меньше семи вариантов для '+result.insufficient.join(' '))
  if(!val('copy').trim()&&samples.length&&!samples.some(x=>x.confirmed))msg.push('В библиотеке только черновики. Проверьте и подтвердите первые образцы.')
  $('warnings').textContent=msg.join('. ')
  try{Core.svg(result,page,s);$('svg').disabled=false;$('zip').disabled=!result.pages.some(pg=>pg.paths.length)}catch(err){
   if(!msg.length&&val('copy').trim())$('warnings').textContent=err.message
  }
  try{Core.gcode(result,page,s,p);$('gcode').disabled=false;$('lock').textContent='Можно сохранить файл текущей страницы.'}
  catch(err){$('lock').textContent=err.message}
 }catch(err){
  result=null;$('warnings').textContent=err.message;$('preview').width=1;$('stats').textContent='';$('counter').textContent='—'
 }
}
function render(){
 if(!result)return
 const el=$('preview'),c=ctx('preview'),pg=result.pages[page]
 const [x,y,w,h]=view,k=1800/Math.max(w,h)
 el.width=Math.max(1,w*k);el.height=Math.max(1,h*k)
 const desk=el.parentElement
 const fit=Math.min((desk.clientWidth-40)/w,(desk.clientHeight-40)/h)
 el.style.width=Math.max(1,w*fit)+'px';el.style.height=Math.max(1,h*fit)+'px'
 c.scale(k,k);c.translate(-x,-y)
 c.lineCap=c.lineJoin='round'
 const grid=Core.grid(s)
 for(const p of grid)line(c,p,'#bfd1ed',.15)
 c.setLineDash([1,1]);c.strokeStyle='#e99b93';c.lineWidth=.2
 c.strokeRect(s.left,s.top,s.width-s.left-s.right,s.height-s.top-s.bottom)
 for(const g of pg.glyphs)if(!g.id)c.strokeRect(g.x,g.y-s.size,s.size*.6,s.size)
 if(check('moves')){
  let end
  for(const p of (s.printGrid?grid.concat(pg.paths):pg.paths)){
   if(end)line(c,[end,p[0]],'#ef784e',.22)
   end=p[p.length-1]
  }
 }
 c.setLineDash([])
 for(const p of pg.paths)line(c,p,'#15377c',.34)
 $('stats').textContent=s.width+' × '+s.height+' мм  ·  '+pg.paths.length+' штр.'
 $('counter').textContent=(page+1)+' / '+result.pages.length
 $('prev').disabled=!page;$('next').disabled=page===result.pages.length-1
}
function drag(el,start,move,finish){
 let a=null
 el.onpointerdown=e=>{a=point(el,e);el.setPointerCapture(e.pointerId);start(a)}
 el.onpointermove=e=>{if(a)move(a,point(el,e))}
 el.onpointerup=e=>{if(a)finish(a,point(el,e));a=null}
 el.onpointercancel=()=>{a=null}
}
function selectBox(el,b){
 const c=el.getContext('2d');c.save();c.resetTransform();c.fillStyle='#255fe726';c.fillRect(...b);c.strokeStyle='#255fe7';c.lineWidth=el.width/300;c.strokeRect(...b);c.restore()
}
window.addEventListener('resize',()=>{if(!$('studio').hidden)render()})
const preview=$('preview')
drag(preview,()=>{},(a,b)=>{if(result){render();selectBox(preview,box(a,b))}},(a,b)=>{
 if(!result)return
 const [x,y,w,h]=box(a,b),k=view[2]/preview.width
 if(Math.min(w,h)>15)view=[view[0]+x*k,view[1]+y*k,w*k,h*k]
 render()
})
click('resetZoom',build);click('prev',()=>{page--;build()});click('next',()=>{page++;build()})
$('moves').onchange=render
document.querySelector('#studio aside').oninput=()=>{page=0;build()}
$('machine').oninput=e=>{if(e.target.id!=='approved')$('approved').checked=false;build()}
for(const ext of ['svg','gcode'])click(ext,()=>download('NeoHand-'+(page+1)+'.'+ext,Core[ext](result,page,s,profile()),ext==='svg'?'image/svg+xml':'text/plain'))

// ZIP32, stored entries. SVG file names contain only ASCII.
function pageArchive(){
 const parts=[],directory=[],encoder=new TextEncoder()
 let offset=0
 function record(...fields){
  const b=new Uint8Array(fields.reduce((n,f)=>n+f[0],0)),v=new DataView(b.buffer)
  let pos=0
  for(const [size,value] of fields){v['setUint'+size*8](pos,value,true);pos+=size}
  return b
 }
 const crcTable=Array.from({length:256},(_,i)=>{
  for(let n=0;n<8;n++)i=(i>>>1)^((i&1)?0xedb88320:0)
  return i
 })
 let count=0
 result.pages.forEach((pg,n)=>{
  if(!pg.paths.length)return
  const data=encoder.encode(Core.svg(result,n,s)),name=encoder.encode('NeoHand-'+String(n+1).padStart(3,'0')+'.svg')
  let crc=-1
  for(const byte of data)crc=crcTable[(crc^byte)&255]^(crc>>>8)
  const fields=[[2,20],[2,0],[2,0],[2,0],[2,33],[4,~crc],[4,data.length],[4,data.length],[2,name.length],[2,0]]
  const header=record([4,0x04034b50],...fields)
  parts.push(header,name,data)
  directory.push(record([4,0x02014b50],[2,20],...fields,[2,0],[2,0],[2,0],[4,0],[4,offset]),name)
  offset+=header.length+name.length+data.length;count++
 })
 if(count>=65535||offset>=4294967295)throw Error('Разделите документ на части')
 const end=record([4,0x06054b50],[2,0],[2,0],[2,count],[2,count],[4,directory.reduce((n,d)=>n+d.length,0)],[4,offset],[2,0])
 download('NeoHand-pages.zip',new Blob([...parts,...directory,end]),'application/zip')
}
click('zip',pageArchive)
// Photo and source coordinates
const sheet=$('sheet'),crop=$('crop'),vector=$('vector')
$('zoom').oninput=()=>{sheet.style.width=(100*num('zoom'))+'%'}
let raw,image,source,corners=null,plane=null,rect,current,paths=[],i=0,j=0,mode='',history=[]
function paint(){
 if(!image)return
 $('noPhoto').hidden=true
 sheet.width=image.width;sheet.height=image.height
 const c=ctx('sheet');c.drawImage(image,0,0)
 if(rect)selectBox(sheet,rect)
 if(corners)for(const [x,y] of corners){c.fillStyle='#ff6535';c.beginPath();c.arc(x,y,sheet.width/95,0,7);c.fill()}
}
function original(){
 image=raw;corners=plane=rect=null;paint()
 $('hint').textContent='Обведите мышью один знак без рамки, затем нажмите «Вырезать знак».'
}
function newCrop(){
 current=null;reviewStatus();paths=[];history=[];mode='';i=j=0
 crop.width=crop.height=vector.width=vector.height=200
 for(const key of ['independent','joinIn','joinOut'])$(key).checked=false
 for(const k of ['base','unit','advance'])$(k).value=''
 $('position').value='any';$('saved').textContent='';draw()
}
function loadImage(url){return new Promise((resolve,reject)=>{
 const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Не удалось прочитать изображение'));img.src=url
})}
window.addEventListener('dragover',e=>{
 if(!e.dataTransfer.types.includes('Files'))return
 e.preventDefault()
 if(!document.querySelector('dialog[open]'))$('dropZone').hidden=false
})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('dropZone').hidden=true})
window.addEventListener('drop',safe(async e=>{
 e.preventDefault();$('dropZone').hidden=true
 if(document.querySelector('dialog[open]')||!loaded)return
 const files=e.dataTransfer.files
 if(files.length!==1)throw Error('Перетащите один файл за раз')
 const f=files[0],json=/\.json$/i.test(f.name)
 if(!json&&!/\.(jpe?g|png|webp)$/i.test(f.name))throw Error('Поддерживаются JPEG, PNG, WebP и JSON NeoHand.')
 if(!json)tab('editor')
 await $(json?'restore':'file').onchange({target:{files}})
}))
$('file').onchange=safe(async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return
 if(current&&!$('saved').textContent&&!confirm('Открыть новый снимок без сохранения правок?'))return
 const owner=fonts[active]
 const url=URL.createObjectURL(file)
 try{
 const img=await loadImage(url)
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
 if(fonts[active]!==owner)return
 source=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
 raw=document.createElement('canvas')
 const k=Math.min(1,3400/Math.max(img.width,img.height))
 raw.width=Math.round(img.width*k);raw.height=Math.round(img.height*k)
 const c=raw.getContext('2d');c.fillStyle='white';c.fillRect(0,0,raw.width,raw.height)
 c.drawImage(img,0,0,raw.width,raw.height);$('zoom').value=1;rangePaint($('zoom'));$('zoom').oninput();newCrop();original()
 }finally{URL.revokeObjectURL(url)}
})
click('original',original)
click('persp',()=>{
 if(!raw)throw Error('Сначала откройте фото')
 original();corners=[];$('hint').textContent='Щёлкните четыре угла по часовой стрелке, начиная с левого верхнего.'
})
drag(sheet,()=>{},(a,b)=>{if(image&&!corners){rect=box(a,b);paint()}},(a,b)=>{
 if(!image)return
 if(corners){
  corners.push(b);paint()
  if(corners.length===4){
   try{image=Vision.rectify(raw,corners);plane=corners;corners=null;paint();$('hint').textContent='Перспектива исправлена. Выделите один знак.'}
   catch(err){original();notice(err.message)}
  }
 }else{rect=box(a,b).map(Math.round);paint()}
})
function project([x,y,w,h]){
 if(!plane)return [x,y,w,h]
 const [[a,b],[c,d],[e,f],[g,h0]]=plane
 const det=(c-e)*(h0-f)-(g-e)*(d-f)
 const u=((a-c+e-g)*(h0-f)-(b-d+f-h0)*(g-e))/det
 const v=((b-d+f-h0)*(c-e)-(a-c+e-g)*(d-f))/det
 const pts=[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([X,Y])=>{
  X/=image.width;Y/=image.height
  const z=1+u*X+v*Y
  return [(a+((1+u)*c-a)*X+((1+v)*g-a)*Y)/z,(b+((1+u)*d-b)*X+((1+v)*h0-b)*Y)/z]
 })
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
 return box([Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)])
}
click('cut',()=>{
 if(!rect||Math.min(...rect.slice(2))<4)throw Error('Обведите знак на фото')
 const [x,y,w,h]=rect
 if(w*h>4000000)throw Error('Выберите меньший фрагмент')
 newCrop();crop.width=w;crop.height=h
 ctx('crop').drawImage(image,x,y,w,h,0,0,w,h)
 current={source,rect:project(rect),plane,id:crypto.randomUUID(),photo:crop.toDataURL()}
 extract()
})
function requireCrop(){if(!current)throw Error('Сначала вырежьте знак')}
function extract(){
 requireCrop()
 const p=Vision.trace(ctx('crop').getImageData(0,0,crop.width,crop.height),+val('threshold'),num('noise'))
 if(paths.length)remember()
 paths=p;i=j=0;mode=''
 let t=crop.height,b=0
 for(const path of paths)for(const [,y] of path){b=Math.max(y,b);t=Math.min(y,t)}
 $('base').value=b||crop.height*.8;$('unit').value=Math.max(1,b-t<crop.height*.12?Math.round(crop.height*.5):b-t)
 draw()
 if(!paths.length)notice('Нет штрихов. Измените порог или добавьте траекторию вручную.')
}
click('trace',extract)
async function edit(x){
 const img=await loadImage(x.photo);if(!samples.includes(x))return;newCrop();current=x;tab('editor')
 selected=x.char;reviewStatus()
 crop.width=img.width;crop.height=img.height;ctx('crop').drawImage(img,0,0)
 paths=JSON.parse(JSON.stringify(x.paths))
 for(const k of ['base','unit','advance','position','char'])$(k).value=x[k]??''
 for(const k of ['joinIn','joinOut'])$(k).checked=x[k]
 draw();$('saved').textContent=x.confirmed?'Проверен':'Черновик'
}
function remember(){
 history.push(JSON.stringify({paths,i,j}));if(history.length>30)history.shift()
 $('independent').checked=false;$('saved').textContent=''
}
$('editSmooth').oninput=()=>{$('smoothing').value=val('editSmooth');rangePaint($('smoothing'));draw();build()}
$('smoothing').oninput=()=>{$('editSmooth').value=val('smoothing');rangePaint($('editSmooth'));draw()}
$('hideNodes').onchange=draw
$('overlay').onchange=draw
function draw(){
 const compare=!!current&&!raw
 $('largeCompare').hidden=!compare
 $('photoWork').hidden=compare
 for(const name of ['persp','original','cut'])$(name).hidden=compare
 if(compare){
  const g=ctx('clean'),s=Math.min(850/crop.width,660/crop.height)
  g.save();g.fillStyle='#fffcf5';g.fillRect(0,0,1000,780)
  g.translate(500-crop.width*s/2,390-crop.height*s/2);g.scale(s,s)
  if(check('overlay')){g.globalAlpha=.55;g.drawImage(crop,0,0);g.globalAlpha=1}
  if(Number.isFinite(num('base')))line(g,[[-500/s,num('base')],[crop.width+500/s,num('base')]],'#cbdce7',2/s)
  g.lineCap='round';g.lineJoin='round'
  for(const p of paths)line(g,Core.smooth(p,+val('smoothing')/100,num('unit')>0?num('unit'):crop.height),'#183782',9/s)
  g.restore()
 }
 const list=$('stroke');list.replaceChildren()
 paths.forEach((p,n)=>list.add(new Option('Штрих '+(n+1),n)))
 list.selectedIndex=i
 const k=650/Math.max(crop.width,crop.height)
 const maxW=Math.max(50,Math.round(220*crop.width/crop.height))
 for(const el of [vector,crop])el.style.maxWidth=maxW+'px'
 vector.width=Math.round(crop.width*k);vector.height=Math.round(crop.height*k)
 const c=ctx('vector');c.scale(k,k);c.lineCap='round'
 c.globalAlpha=check('hideNodes')?0:.16;c.drawImage(crop,0,0);c.globalAlpha=1
 c.setLineDash([9/k,9/k])
 if(!check('hideNodes')&&Number.isFinite(num('base')))line(c,[[0,num('base')],[crop.width,num('base')]],'#64809c',2/k)
 c.setLineDash([])
 function dot([x,y],color,r){c.beginPath();c.arc(x,y,r/k,0,7);c.fillStyle=color;c.fill()}
 paths.forEach((p,n)=>{
  line(c,Core.smooth(p,+val('smoothing')/100,num('unit')>0?num('unit'):crop.height),check('hideNodes')?'#143b79':n===i?'#224ad4':'#56728f',4/k)
  if(!check('hideNodes')&&n===i)p.forEach((q,m)=>dot(q,j===m?'#c8327c':'#284ee0',j===m?11:6))
 })
 if(!check('hideNodes')&&paths.length){dot(paths[0][0],'#079764',8);dot(paths.at(-1).at(-1),'#ed7323',8)}
 $('add').classList.toggle('active',mode==='add')
 $('node').classList.toggle('active',mode==='node')
 $('editHint').textContent=mode?'Щёлкайте для добавления точек. Повторно нажмите активную кнопку для выхода.':'Перетащите узел. Вход зелёный, выход оранжевый. Пунктир показывает базовую линию.'
}
$('stroke').onchange=()=>{i=+val('stroke');j=0;mode='';draw()}
$('unit').oninput=$('base').oninput=draw
$('editor').oninput=e=>{if(e.target.id!=='independent'){$('independent').checked=false;$('saved').textContent=''}}
let moving=false
const localPoint=([x,y])=>[x*crop.width/vector.width,y*crop.height/vector.height]
drag(vector,a=>{
 moving=false
 if(check('hideNodes')){$('hideNodes').checked=false;draw();return}
 if(!current)return
 const p=localPoint(a)
 if(mode){
  remember()
  if(mode==='add'){i=paths.length;paths.push([p]);j=0;mode='node'}
  else paths[i].splice(++j,0,p)
 }else{
  let d=26*crop.width/vector.getBoundingClientRect().width
  paths.forEach((path,n)=>path.forEach(([x,y],m)=>{
   const dist=Math.hypot(p[0]-x,p[1]-y)
   if(dist<d){moving=true;d=dist;i=n;j=m}
  }))
  if(moving)remember()
 }
 draw()
},(a,b)=>{if(moving){paths[i][j]=localPoint(b);draw()}},()=>{moving=false})
for(const id of ['node','add'])click(id,()=>{
 requireCrop();if(id==='node'&&!paths.length)throw Error('Добавьте штрих')
 mode=mode===id?'':id;draw()
})
for(const id of ['earlier','later','reverse','removePath','removeNode'])click(id,()=>{
 if(!paths.length)return
 mode='';remember()
 if(id==='earlier'||id==='later'){
  const n=i+(id==='earlier'?-1:1)
  if(paths[n]){[paths[i],paths[n]]=[paths[n],paths[i]];i=n}
 }else if(id==='reverse')paths[i].reverse()
 else if(id==='removePath'||paths[i].length<=1){paths.splice(i,1);i=Math.max(0,i-1)}
 else paths[i].splice(j,1)
 j=0;draw()
})
click('undo',()=>{if(history.length){({paths,i,j}=JSON.parse(history.pop()));mode='';$('independent').checked=false;draw()}})
function save(confirmed){
 requireCrop()
 if(confirmed&&!check('independent'))throw Error('Подтвердите проверку и независимость образца')
 const char=val('char').normalize('NFC')
 if([...char].length!==1||/\s/.test(char))throw Error('Укажите ровно один знак')
 if(samples.some(y=>y.id===current.id&&y.char!==char)&&!confirm('Перенести сохранённый образец к другому знаку?'))return
 const x={...current,char,confirmed,position:val('position'),paths:JSON.parse(JSON.stringify(paths)),base:num('base'),unit:num('unit'),joinIn:check('joinIn'),joinOut:check('joinOut')}
 if(val('advance'))x.advance=num('advance');else delete x.advance
 const next=samples.slice(),n=next.findIndex(t=>t.id===x.id)
 if(n<0)next.push(x);else next[n]=x
 persist(next);selected=char;current=x;reviewStatus()
 $('saved').textContent=confirmed?'Сохранено · '+samples.filter(y=>y.char===char&&y.confirmed).length+'/7':'Черновик сохранён'
 $('independent').checked=false
}
click('save',()=>save(true));click('draft',()=>save(false))
// Sketch-only nib simulation. Does not change saved paths or machine output.
function inkStroke(c,path,amount){
 if(!amount){c.stroke(new Path2D(path));return}
 const args=path.match(/[MLQC]|-?[0-9.]+/g),width=c.lineWidth
 let i=0,op,prev,points=[]
 const read=()=>[+args[i++],+args[i++]]
 function flush(){
  let slope=0
  for(let n=1;n<points.length;n++){
   const [x,y]=points[n-1],[u,v]=points[n]
   const length=Math.hypot(u-x,v-y)
   if(!length)continue
   slope=.65*slope+.35*(v-y)/length
   const taper=Math.max(0,1-Math.min(n,points.length-n)/9)
   c.lineWidth=width*(1+amount*(.49*slope-.46*taper))
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  points=[]
 }
 while(i<args.length){
  if(/[MLQC]/.test(args[i]))op=args[i++]
  if(op==='M'){flush();prev=read();points.push(prev);op='L';continue}
  const a=prev,b=read(),d=op==='L'?b:read(),e=op==='C'?read():d
  const steps=op==='L'?8:28
  for(let j=1;j<=steps;j++){
   const t=j/steps,r=1-t
   points.push([0,1].map(k=>op==='C'?r**3*a[k]+3*r*r*t*b[k]+3*r*t*t*d[k]+t**3*e[k]:
    op==='Q'?r*r*a[k]+2*r*t*b[k]+t*t*d[k]:r*a[k]+t*b[k]))
  }
  prev=e
 }
 flush();c.lineWidth=width
}
function paintProof(el,arts,options){
 const {ink='#233d84',angle=0,space=0,weight=1,grain=1,seed=0,focus=0,paper='line',detail=false}=options
 const c=el.getContext('2d')
 const W=2400,H=focus? (detail?1350:560):1420
 el.width=W;el.height=H
 c.fillStyle='#fffef9';c.fillRect(0,0,W,H)
 c.lineJoin=c.lineCap='round'
 const rowStep=246
 if(paper!=='blank'){
  c.strokeStyle=paper==='line'?'#d4dfeb':'#dce4ee'
  c.lineWidth=2
  c.beginPath()
  const step=paper==='line'?123:61.5
  const base=focus?(detail?960:310):269
  for(let y=base%step;y<H;y+=step){c.moveTo(0,y);c.lineTo(W,y)}
  if(paper==='square')for(let x=0;x<W;x+=step){c.moveTo(x,0);c.lineTo(x,H)}
  c.stroke()
  c.strokeStyle='#eabeb7';c.lineWidth=2.2;c.beginPath();c.moveTo(137,0);c.lineTo(137,H);c.stroke()
 }
 const {hello,me,name,shcha,surname}=arts
 for(let row=0;row<5;row++){
  if(focus&&row!==focus-1)continue
  const ix=(row+seed)%5, a=(ix+seed)%3
  const h=hello[[0,2,1,0,2][ix]],n=name[[1,0,2,2,0][ix]],sn=surname[(ix+seed)%2]
  const gap=17+space
  const startN=(h===hello[1]?108:119)+gap
  const startK=startN+23+gap,startS=startK+108+gap
  const words=[[0,h],[startN,me[a]],[startK,n],[startS,[shcha[ix],...sn]]]
  const total=startS+157
  const seedPhase=seed*47.53+row*7.09
  const width=[.986,.93,1,.957,.978][ix]
  const K=2080/total*width, L=K*[1.14,.99,1.26,1.06,1.11][ix]
  const tilt=angle/48+[.14,.36,-.09,.24,.055][ix]
  const base=focus?310:269+row*rowStep
  c.save()
  if(detail){
    c.translate(650,820);c.scale(24,24)
  }else{
    c.translate(206+(2080-total*K)*.36+Math.sin(seedPhase)*12,base)
    c.scale(K,L)
  }
  c.strokeStyle=ink
  words.forEach(([left,parts],j)=>{
   if(detail&&j!==3)return
   const phase=seedPhase+5.23*j
   c.save()
   c.translate(detail?0:left,grain*.63*Math.sin(phase))
   const sh=tilt+.049*Math.cos(phase)*grain
   c.transform(1,grain*.011*Math.cos(phase*3),-sh,1+.07*grain*Math.sin(phase*4),0,0)
   for(let [z,d] of parts.entries()){
    if(detail&&z>0)continue
    const path=d.replace(/(-?[0-9.]+) +(-?[0-9.]+)/g,(_,xx,yy)=>{
     let x=+xx,y=+yy
     const dx=.62*Math.sin(phase+x*.235+y*.08)+.24*Math.cos(phase*3+x*.41-y*.2)
     const dy=.72*Math.sin(x*.19+phase*1.6)+.34*Math.cos(phase*2+x*.49+y*.2)+.68*Math.cos(x*.06+phase)
     return (x+dx*grain).toFixed(3)+' '+(y+dy*grain).toFixed(3)
    })
    c.lineWidth=weight*(.92+.085*Math.cos(phase+z*2.7))
    inkStroke(c,path,options.pressure)
   }
   c.restore()
  })
  c.restore()
 }
}
const opts={angle:0,weight:1,space:0,grain:1,seed:0,focus:0,detail:false,paper:'line',ink:'#233d84'}
let rowNo=1
function rangePaint(el){
 el.style.setProperty('--pct',100*(+el.value-Number(el.min))/(Number(el.max||100)-Number(el.min))+'%')
}
for(const el of document.querySelectorAll('input[type=range]')){
 rangePaint(el)
 el.addEventListener('input',()=>rangePaint(el))
}
function fitProof(){
 if(!study||$('sketch').hidden)return
 const desk=$('frame').parentElement
 $('frame').style.width=Math.max(1,Math.min(desk.clientWidth*.89,(desk.clientHeight-135)*$('proof').width/$('proof').height))+'px'
}
function proof(){
 if(!study)return
 for(const el of $('modes').children)el.setAttribute('aria-pressed',el.dataset.mode===(opts.detail?'detail':opts.focus?'one':'all'))
 for(const el of $('rows').children)el.setAttribute('aria-pressed',+el.textContent===opts.focus)
 for(const el of $('colors').children){
  el.style.setProperty('--col',el.dataset.color)
  el.setAttribute('aria-pressed',el.dataset.color===opts.ink)
  if(el.dataset.color===opts.ink)$('inkName').textContent=el.getAttribute('aria-label')
 }
 for(const el of $('paperStyle').children)el.setAttribute('aria-pressed',el.dataset.paper===opts.paper)
 $('unshuffle').disabled=!opts.seed
 for(const key of ['angle','space','weight','grain','pressure']){
  const n=+val(key)
  opts[key]=['weight','grain','pressure'].includes(key)?n/100:n
  $(key+'Out').textContent=key==='angle'?(n>0?'+':'')+n+'°':(key==='space'?Math.round(100*(17+n)/17):n)+' %'
  rangePaint($(key))
 }
 paintProof($('proof'),study,opts)
 $('proofInfo').textContent=(opts.focus?'Вариант '+rowNo:'Пять эскизов')+'  ·  2400 × '+$('proof').height+' px'
 $('proof').style.cursor=opts.detail?'zoom-out':'zoom-in'
 fitProof()
}
function chooseRow(i){rowNo=((i+4)%5)+1;opts.focus=rowNo;proof()}
for(let n=1;n<=5;n++){
 const b=document.createElement('button');b.textContent=n;b.onclick=()=>chooseRow(n);$('rows').append(b)
}
for(const el of $('modes').children)el.onclick=()=>{
 opts.detail=el.dataset.mode==='detail';opts.focus=el.dataset.mode==='all'?0:rowNo;proof()
}
for(const el of $('colors').children)el.onclick=()=>{opts.ink=el.dataset.color;proof()}
for(const el of $('paperStyle').children)el.onclick=()=>{opts.paper=el.dataset.paper;proof()}
$('tune').oninput=proof
click('proof',e=>{
 if(opts.focus){opts.detail=!opts.detail;if(!opts.detail)opts.focus=0;proof()}
 else chooseRow(Math.max(1,Math.min(5,Math.round((point($('proof'),e)[1]-235)/246)+1)))
})
click('rowLeft',()=>chooseRow(opts.focus?rowNo-1:5))
click('rowRight',()=>chooseRow(opts.focus?rowNo+1:1))
click('unshuffle',()=>{opts.seed=Math.max(0,opts.seed-1);proof()})
click('shuffle',()=>{opts.seed++;proof()})
click('restartProof',()=>{
 for(const id of ['angle','space','weight','grain','pressure'])$(id).value=$(id).defaultValue
 Object.assign(opts,{ink:'#233d84',seed:0,focus:0,detail:false,paper:'line'});rowNo=1;proof()
})
click('saveProof',()=>$('proof').toBlob(blob=>download('NeoHand-'+(opts.detail?'detail-':'study-')+opts.seed+'-'+(opts.focus||'all')+'.png',blob,'image/png')))
click('storage',()=>tab('library'))
click('randomize',()=>{$('seed').value=crypto.getRandomValues(new Uint32Array(1))[0]%1000000;build()})
click('goPhoto',()=>{tab('editor');$('file').click()})
click('openLarge',()=>$('file').click())
click('loadStart',()=>$('restore').click())
$('findChar').oninput=()=>{if([...val('findChar')].length===1)selected=val('findChar');catalog()}
$('filter').onchange=catalog
function reviewStatus(){
 const stored=current&&samples.find(t=>t.id===current.id)
 $('reviewLine').hidden=!stored
 if(stored)$('reviewName').textContent=stored.char+' · '+(/^K\d+$/.test(stored.id)?stored.id+' · ':'')+(stored.confirmed?'Проверен':'Черновик')
}
async function flip(step){
 if(!current)return
 const at=samples.findIndex(t=>t.id===current.id)
 const other=samples.map((_,n)=>samples[(samples.length+at+(n+1)*step)%samples.length]).filter(x=>!x.confirmed&&x.id!==current.id)
 const entry=other.find(x=>x.char===current.char)||other[0]
 if(!entry)return notice('Других черновиков нет')
 if(!$('saved').textContent&&!confirm('Оставить несохранённые изменения и открыть другой образец?'))return
 await edit(entry)
}
click('prevDraft',()=>flip(-1));click('nextDraft',()=>flip(1))
$('proofTab').hidden=!study
window.addEventListener('resize',fitProof)
tab(study?'sketch':'studio');init()
})()
