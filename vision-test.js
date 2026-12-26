'use strict';
const assert = require('node:assert/strict');
const {rectify, trace} = require('./vision.js');

function raster(ink) {
  const data = new Uint8ClampedArray(40*40*4).fill(255);
  for (let y=0; y<40; y++) for (let x=0; x<40; x++) {
    const p = (40*y+x)*4;
    if (ink(x,y)) data.fill(0,p,p+3);
  }
  return {data, width:40, height:40};
}

const stripe = raster((x,y) => y>=18 && y<=22 && x>=3 && x<=36 || x===2 && y===3);
const lines = trace(stripe);
assert.equal(lines.length,1);
assert.equal(lines[0].length,2);
assert.ok(lines[0].every(p=>Math.abs(p[1]-20.5)<1));
assert.ok(Math.abs(lines[0][0][0]-lines[0][1][0])>25);
assert.equal(trace(stripe,150,1).length,2);
assert.equal(trace(raster((x,y)=>x===20 || y===20)).length,2);
assert.equal(trace(raster((x,y)=>x===y)).length,1);
assert.equal(trace(raster((x,y)=>x<2 && y<2))[0].length,2);
const loop = trace(raster((x,y)=>Math.abs(Math.hypot(x-20,y-20)-10)<2));
assert.equal(loop.length,1);
assert.deepEqual(loop[0][0],loop[0][loop[0].length-1]);
assert.deepEqual(trace(raster(()=>false)),[]);
assert.throws(()=>trace(stripe,-1),/Порог/);
assert.throws(()=>rectify(stripe,[[0,0],[40,40],[40,0],[0,40]]),/выпуклую/);

// Canvas подменяется в Node только для проверки численной проекции.
const canvas = {width:40,height:40,getContext:()=>({getImageData:()=>stripe})};
const prev = globalThis.document;
try {
  globalThis.document = {createElement:()=>({
    getContext(){ return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:result=>{this.result=result;}
    }; }
  })};
  const copy = rectify(canvas,[[0,0],[40,0],[40,40],[0,40]]);
  assert.deepEqual(copy.result.data,stripe.data);
  const tilted = rectify(canvas,[[10,1],[30,1],[39,39],[1,39]]);
  assert.equal(tilted.width,38);
  assert.equal(tilted.height,39);
  assert.equal(trace({width:38,height:39,data:tilted.result.data}).length,1);
} finally {
  if (prev === undefined) delete globalThis.document;
  else globalThis.document = prev;
}
console.log('Готово: перспектива, очистка фона, осевая линия, точки, пересечения и петли.');
