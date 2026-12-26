(function(){
'use strict'
function check(ok,msg='Некорректная запись библиотеки'){if(!ok)throw Error(msg)}
// Compare ordered geometry after removing translation, rotation and uniform scale.
function shape(paths){
 const [x,y]=paths[0][0]
 let u=0,v=0,m=0
 for(const p of paths)for(const [a,b] of p){
  const n=(a-x)**2+(b-y)**2
  if(n>m){m=n;u=a-x;v=b-y}
 }
 check(m>0,'Нужен непустой след пера')
 return JSON.stringify(paths.map(p=>p.map(([a,b])=>[Math.round(10000*((a-x)*u+(b-y)*v)/m),Math.round(10000*((b-y)*u-(a-x)*v)/m)])))
}
function overlap([x,y,w,h],[a,b,c,d]){
 return Math.max(0,Math.min(x+w,a+c)-Math.max(x,a))*Math.max(0,Math.min(y+h,b+d)-Math.max(y,b))>.6*Math.min(w*h,c*d)
}
function validate(samples){
 check(Array.isArray(samples))
 const ids=new Set(),photos=new Set(),sources=new Map(),shapes=new Set()
 for(const s of samples){
  check(s&&typeof s.id==='string'&&s.id.length>0&&!ids.has(s.id))
  ids.add(s.id)
  check(typeof s.char==='string'&&[...s.char].length===1&&!/\s/.test(s.char))
  check(['any','single','start','middle','end'].includes(s.position))
  check([s.joinIn,s.joinOut,s.confirmed].every(x=>typeof x==='boolean'))
  check(Number.isFinite(s.unit)&&s.unit>0&&Number.isFinite(s.base)&&(!('advance'in s)||Number.isFinite(s.advance)&&s.advance>0))
  check(typeof s.photo==='string'&&/^data:image\/png;base64,[a-zA-Z0-9+/=]+$/.test(s.photo))
  check(/^[0-9a-f]{64}$/.test(s.source)&&Array.isArray(s.rect)&&s.rect.length===4&&s.rect.every(Number.isFinite)&&s.rect[2]>0&&s.rect[3]>0)
  check(Array.isArray(s.paths)&&s.paths.length&&s.paths.every(p=>Array.isArray(p)&&p.length>=2&&p.every(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite))),'Каждому штриху нужны минимум две точки')
  const key=shape(s.paths),boxes=sources.get(s.source)||[]
  check(!photos.has(s.photo)&&!boxes.some(r=>overlap(s.rect,r)),'Этот фрагмент уже есть в библиотеке')
  // A single segment carries no shape information after normalization.
  check((s.paths.length===1&&s.paths[0].length===2)||!shapes.has(key),'Повторная геометрия. Нужен другой рукописный оригинал')
  photos.add(s.photo);boxes.push(s.rect);sources.set(s.source,boxes);shapes.add(key)
 }
 return samples
}
function encode(samples){return JSON.stringify({version:1,samples:validate(samples)})}
function decode(s){const o=JSON.parse(s);check(o.version===1,'Неизвестный формат');return validate(o.samples)}
globalThis.Registry={validate,encode,decode}
if(typeof module!='undefined')module.exports=Registry
})()