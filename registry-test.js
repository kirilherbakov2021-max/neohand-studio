const r=require('./registry'),a=require('node:assert/strict')
const s={id:'a',char:'Ё',source:'1'.repeat(64),photo:'data:image/png;base64,AAAA',rect:[1,1,50,50],unit:20,base:33,joinIn:false,joinOut:true,confirmed:true,position:'any',paths:[[[0,0],[1,1],[2,1]]]}
a.deepEqual(r.decode(r.encode([s])),[s])
const t={...s,id:'b',photo:'data:image/png;base64,BBBB',paths:[[[0,0],[2,4]]]}
a.throws(()=>r.validate([s,t]),/фрагмент/)
t.rect=[60,60,30,30]
a.equal(r.validate([s,t]).length,2)
t.paths=[[[4,1],[2,3],[2,5]]]
a.throws(()=>r.validate([s,t]),/геометрия/)
a.throws(()=>r.decode('{}'))
const dots=Array.from({length:7},(_,i)=>({...s,id:String(i),char:'.',photo:'data:image/png;base64,AAA'+i,rect:[60*i,0,50,50],paths:[[[0,0],[1,0]]]}))
a.equal(r.validate(dots).length,7)
a.throws(()=>r.validate([...dots,{...dots[0],id:'z'}]))
console.log('Registry OK')