// Artificial geometry only. The profile below is a parser fixture, not device settings.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {layout,svg,grid,gcode} = require('./core');
const s = {
  width:40, height:30, left:5, right:5, top:5, bottom:5, size:5,
  step:10, seed:'Пример', variation:0, paper:'square', gridStep:5, printGrid:false
};
const samples = Array.from('аЁB').flatMap(char=>Array.from({length:7},(_,i)=>({
  char,id:char+i,paths:[[[0,10],[3+i,0],[10,10]]],base:10,unit:10,
  confirmed:true,joinIn:true,joinOut:true,position:'any'
})));
const word = layout('ааа аа\nЁ B',samples,s);
assert.deepEqual(word.missing,[]);
assert.deepEqual(word.insufficient,[]);
assert.equal(word.pages.length,2);
assert.deepEqual(word.pages[0].glyphs.map(g => g.line),[0,0,0,1,1]);
assert.equal(word.pages[0].paths.length,2);
assert.equal(word.pages[1].paths.length,2);
assert.equal(layout('аа',samples.map(v=>({...v,joinIn:false})),s).pages[0].paths.length,2);
assert.equal(layout('аа',samples.map(v=>({...v,joinOut:false})),s).pages[0].paths.length,2);
const positioned = samples.map(v=>({...v,position:v.id==='а2'?'start':v.id==='а6'?'end':'any'}));
assert.deepEqual(layout('аа',positioned,s).pages[0].glyphs.map(g=>g.id),['а2','а6']);

const long = 'аЁB'.repeat(100);
const batch = layout(long,samples,s);
assert.deepEqual(batch,layout(long,samples,s));
assert.notDeepEqual(batch.pages,layout(long,samples,{...s,seed:'2'}).pages);
assert.ok(batch.pages.length>2);
const prior = new Map();
for (const [index,page] of batch.pages.entries()) {
  for (const {char,id} of page.glyphs) {
    assert.ok(id);
    assert.notEqual(id,prior.get(char));
    prior.set(char,id);
  }
  const data = svg(batch,index,s);
  assert.match(data,/width="40mm" height="30mm" viewBox="0 0 40 30"/);
  assert.match(data,/fill="none"/);
  assert.doesNotMatch(data,/<text|<image|<rect|NaN|undefined/);
  for (const [,x,y] of data.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)) {
    assert.ok(x>=5 && x<=35 && y>=5 && y<=25);
  }
}
assert.equal(batch.pages.flatMap(p=>p.glyphs).length,long.length);
const varied = samples.map((v,i)=>({...v,base:10+i*0.02,unit:10+i*0.04}));
const vs = {...s,variation:1};
const fluctuating = layout(long,varied,vs);
assert.deepEqual(fluctuating,layout(long,varied,vs));
assert.notDeepEqual(fluctuating.pages,layout(long,varied,s).pages);
assert.deepEqual(grid({...s,paper:'blank'}),[]);
assert.equal(grid({...s,paper:'line'}).length,5);
assert.equal(grid(s).length,12);
assert.equal(svg(word,0,s).match(/<path/g).length,2);
const printed = {...s,printGrid:true};
assert.equal(svg(layout('а',samples,printed),0,printed).match(/<path/g).length,13);
assert.throws(()=>svg(word,0,printed));
assert.throws(()=>layout('а',samples,{...s,left:36}));
assert.throws(()=>layout('а',samples,{...s,size:40}));
assert.throws(()=>layout('а',samples,{...s,step:0}));
assert.throws(()=>grid({...s,gridStep:0}));
const missing = layout('ББ',samples,s);
assert.deepEqual(missing.missing,['Б']);
assert.throws(()=>svg(missing,0,s));
const short = samples.map(v=>({...v,confirmed:v.id!=='а0'}));
short.push(short[1]);
const draft = layout('а'.repeat(20),short,s);
assert.deepEqual(draft.insufficient,['а']);
assert.ok(draft.pages.every(p=>p.glyphs.every(g=>g.id!=='а0')));
assert.throws(()=>svg(draft,0,s));
assert.throws(()=>svg(layout('',samples,s),0,s));

const profile = {width:50,height:40,clearance:2,origin:'bl',reverseX:false,
  reverseY:true,travelSpeed:200,drawSpeed:100,confirmed:true,up:'M1234 S1',down:'M1234 S0'};
for (const key of Object.keys(profile)) {
  const copy = {...profile};
  delete copy[key];
  assert.throws(()=>gcode(word,0,s,copy));
}
for (const bad of [null,{}, {confirmed:false},{width:40},{height:33},{origin:'unknown'},
  {down:profile.up},{up:'M1234 S1\nG1 X-999'},{up:'G1 X5'},{travelSpeed:-1},{clearance:0},
  {down:'M01234   S1.0'},{up:'M1 S2 P3',down:'M1 P3 S2'},
  {up:'G01 Z1.00 F10',down:'G0 Z1 F20'},{up:'G1 Z1 F0'},
  {up:'G1 Z1 F'+'9'.repeat(320)},{up:'M1 S1 S2'}]) {
  assert.throws(()=>gcode(word,0,s,bad && {...profile,...bad,...(!Object.keys(bad).length?{up:''}:{})}));
}
assert.throws(()=>gcode(missing,0,s,profile));
assert.throws(()=>gcode(draft,0,s,profile));
const commands = gcode(word,0,s,profile).trim().split('\n');
assert.deepEqual(commands.slice(0,5),['G21','G90',profile.up,'G1 X7 Y28 F200',profile.down]);
assert.equal(commands.at(-1),profile.up);
assert.equal(commands.filter(cmd=>cmd===profile.down).length,2);
assert.match(gcode(word,0,s,{...profile,origin:'tr',reverseX:true,reverseY:false}),/X43 Y12 F200/);
const calibration = fs.readFileSync(__dirname+'/calibration.svg','utf8');
assert.match(calibration,/width="210mm" height="297mm" viewBox="0 0 210 297"/);
assert.match(calibration,/M60 60 H80 V80 H60 Z/);
const {smooth}=require('./core')
const raw=[[0,0],[4,6],[9,0],[10,10]], before=JSON.stringify(raw)
for(const v of [.25,.7,1]){
 const p=smooth(raw,v,10)
 assert.deepEqual(p[0],raw[0]);assert.deepEqual(p.at(-1),raw.at(-1))
 assert(p.length>raw.length)
 assert(p.every(([x,y])=>x>=0&&x<=10&&y>=0&&y<=10))
 assert.deepEqual(smooth([[1,1],[2,1]],v,5),[[1,1],[2,1]])
 const loop=smooth([...raw,raw[0]],v,10)
 assert.deepEqual(loop[0],loop.at(-1))
}
assert.equal(JSON.stringify(raw),before)
assert.deepEqual(smooth(raw,0),raw)
const sm={...s,smoothing:.7}
const rounded=layout('а',samples,sm)
assert(rounded.pages[0].paths[0].length>3)
assert.equal(svg(rounded,0,sm).match(/[ML](-?\d)/g).length,rounded.pages[0].paths[0].length)
assert.equal(gcode(rounded,0,sm,profile).match(/G1 X/g).length,rounded.pages[0].paths[0].length)

// Filtering is bounded in source coordinates and does not flatten tiny loops.
const stairs=Array.from({length:31},(_,i)=>[Math.ceil(i/2),Math.floor(i/2)]);
assert.deepEqual(smooth(stairs,0,16),stairs);
assert.deepEqual(smooth(stairs,.7,16),[[0,0],[15,15]]);
assert.throws(()=>smooth(stairs,1.01,16));
assert.throws(()=>smooth(stairs,NaN,16));
const tiny=[[0,0],[.5,0],[.5,.5],[0,.5],[0,0]];
const closed=smooth(tiny,1,16);
assert.deepEqual(closed[0],closed.at(-1));
assert(closed.length>3);
function toLine([x,y],points){
  let d=Infinity;
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],dx=points[i][0]-a,dy=points[i][1]-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
    d=Math.min(d,Math.hypot(x-a-t*dx,y-b-t*dy));
  }
  return d;
}
const noisy=[[0,0],[1,.5],[2,1.5],[3,1.5],[5,4],[5,4],[5,10],[8,11],[11,8],[11,1],[10,0]];
for(const strength of [.25,.7,1]){
  const curve=smooth(noisy,strength,10);
  for(const p of noisy)assert(toLine(p,curve)<1.9*strength);
  for(const p of curve)assert(toLine(p,noisy)<1.9*strength);
}
// All equally eligible forms participate once in each cycle of seven.
const sequence=batch.pages.flatMap(p=>p.glyphs.filter(g=>g.char==='а').map(g=>g.id));
for(let i=0;i+7<=sequence.length;i+=7)assert.equal(new Set(sequence.slice(i,i+7)).size,7);
// A bridge is bounded by the approved endpoints and does not cross spaces.
const tails=samples.map(v=>({...v,paths:[[[0,0],[10,0]]],base:v.char==='а'?0:5}));
const joined=layout('аB',tails,sm), path=joined.pages[0].paths[0];
assert.equal(joined.pages[0].paths.length,1);
assert(path.length>4);
assert.deepEqual(path[1],[10,10]);
assert.deepEqual(path.at(-2),[10.7,7.5]);
for(let i=2;i<path.length-1;i++){
  assert(path[i][0]>path[i-1][0]);
  assert(path[i][1]<=path[i-1][1]);
}
assert.equal(layout('аB',tails,{...sm,smoothing:0}).pages[0].paths[0].length,4);
assert.equal(layout('а B',tails,sm).pages[0].paths.length,2);
assert.equal(layout('аB',tails.map(v=>({...v,joinOut:false})),sm).pages[0].paths.length,2);
assert.equal(layout('аB',tails.map(v=>({...v,joinIn:false})),sm).pages[0].paths.length,2);
assert.equal(gcode(joined,0,sm,profile).match(/G1 X/g).length,path.length);
assert.equal(svg(joined,0,sm).match(/[ML](-?\d)/g).length,path.length);
console.log('OK: переносы, варианты, соединения, мм, SVG, профиль и калибровка.');
