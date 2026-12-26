// Offline geometry oracle. No device connection, code files or real machine settings.
'use strict';
const assert = require('node:assert/strict');
const {layout, svg, gcode} = require('./core');

const epsilon = 0.000011; // Each export rounds independently to five decimal places.
const close = (x,y) => assert.ok(Math.abs(x-y) <= epsilon, 'coordinate mismatch');
const inRange = (x,a,b) => assert.ok(x >= a-epsilon && x <= b+epsilon, 'out of bounds');

// Parse only the exact path subset produced by NeoHand. Reject extra geometry.
function readPage(xml, s) {
  const [header,...body] = xml.trim().split('\n');
  assert.ok(header.includes('width="'+s.width+'mm" height="'+s.height+'mm"'));
  assert.ok(header.includes('viewBox="0 0 '+s.width+' '+s.height+'"'));
  assert.ok(header.includes('fill="none"'));
  assert.equal(body.pop(),'</svg>');
  assert.ok(body.length > 0);
  return body.map(line=>{
    const m=/^<path d="M([0-9. ]+(?: L[0-9. ]+)+)"\/>$/.exec(line);
    assert.ok(m,'unexpected SVG geometry');
    return m[1].split(' L').map(pair=>{
      const xy=pair.split(' ').map(Number);
      assert.equal(xy.length,2);
      inRange(xy[0],s.left,s.width-s.right);
      inRange(xy[1],s.top,s.height-s.bottom);
      return xy;
    });
  });
}

// Invert machine coordinates into page space, tracking lifts, feed and travel.
function replay(code, p, expected) {
  const lines=code.trim().split('\n');
  assert.deepEqual(lines.slice(0,3),['G21','G90',p.up]);
  const originX={tl:0,tr:p.width,bl:0,br:p.width}[p.origin];
  const originY={tl:0,tr:0,bl:p.height,br:p.height}[p.origin];
  let state='travel',stroke=0,point=0,drawn=0,travelled=0;
  let x=originX,y=originY;
  for (const command of lines.slice(3)) {
    if(command===p.down) {
      assert.equal(state,'positioned');
      state='inking';
    } else if(command===p.up) {
      assert.equal(state,'inking');
      assert.equal(point,expected[stroke].length);
      stroke++;point=0;state='travel';
    } else {
      const m=/^G1 X(-?[0-9.]+) Y(-?[0-9.]+) F([0-9.]+)$/.exec(command);
      assert.ok(m,'unexpected command');
      const X=originX+Number(m[1])*(p.reverseX?-1:1);
      const Y=originY+Number(m[2])*(p.reverseY?-1:1);
      inRange(X,p.clearance,p.width-p.clearance);
      inRange(Y,p.clearance,p.height-p.clearance);
      const length=Math.hypot(X-x,Y-y);
      if(state==='travel') {
        close(+m[3],p.travelSpeed);
        travelled+=length;state='positioned';
      } else {
        assert.equal(state,'inking');
        close(+m[3],p.drawSpeed);
        drawn+=length;
      }
      const target=expected[stroke][point++];
      close(X-p.clearance,target[0]);
      close(Y-p.clearance,target[1]);
      x=X;y=Y;
    }
  }
  assert.equal(state,'travel');
  assert.equal(stroke,expected.length);
  assert.ok(travelled>0 && drawn>0);
  return {stroke,drawn};
}

// The mock pen tokens are placeholders for parser tests only.
const mock={confirmed:true,clearance:3.47,up:'M99999999 S1',down:'M99999999 S0',
  drawSpeed:41.5,travelSpeed:739.25,origin:'tl',reverseX:false,reverseY:false};
const samples=Array.from('АМ').flatMap(char=>Array.from({length:7},(_,i)=>({
  char,id:char+i,confirmed:true,base:19,unit:18+i/20,
  joinIn:char==='М',joinOut:char==='М',
  paths:char==='А'?[[[0,19],[7+i/2,1],[19,19]],[[5,13],[15,i/3+12]]]:
    [[[0,19],[4,2+i/5],[10,15],[15+i/4,2],[20,18]]]
})));
let pages=0,runs=0,lifts=0;
for(const [width,height,paper,printGrid] of [
  [210,297,'blank',false],[297,210,'line',true],
  [165,205,'square',false],[91.3,68.2,'square',true]
]) {
  const s={width,height,left:12.33,top:8.1,right:7.2,bottom:9.11,step:9.7,size:4.37,
    paper,printGrid,gridStep:5,seed:'movement',smoothing:.78,variation:.9};
  const p={...mock,width:width+21.2,height:height+30.7};
  const result=layout('АМ ММ А\n'.repeat(35),samples,s);
  assert.ok(result.pages.length>=2);
  for(const [i,page] of result.pages.entries()) {
    const expected=readPage(svg(result,i,s),s);
    const ruledY=Math.floor((height-s.top-s.bottom)/s.gridStep)+1;
    const ruledX=Math.floor((width-s.left-s.right)/s.gridStep)+1;
    const added=printGrid?ruledY+(paper==='square'?ruledX:0):0;
    assert.equal(expected.length,page.paths.length+added);
    for (const [k,path] of page.paths.entries()) {
      const exported=expected[k+added];
      assert.equal(exported.length,path.length);
      for (let j=0;j<path.length;j++) {
        close(exported[j][0],path[j][0]);
        close(exported[j][1],path[j][1]);
      }
    }
    let length=0;
    for (const path of expected) for(let j=1;j<path.length;j++) {
      length+=Math.hypot(path[j][0]-path[j-1][0],path[j][1]-path[j-1][1]);
    }
    for(const origin of ['tl','tr','bl','br']) for(const reverseX of [true,false])
      for(const reverseY of [true,false]) {
        const config={...p,origin,reverseX,reverseY};
        const data=replay(gcode(result,i,s,config),config,expected);
        assert.ok(Math.abs(data.drawn-length)<.001,'ink length drift');
        runs++;lifts+=data.stroke;
      }
    pages++;
  }
  for(const override of [{confirmed:false},{width:width+2*p.clearance-.1},
    {height:height+2*p.clearance-.1},{clearance:NaN},{drawSpeed:0},{down:p.up}]) {
    assert.throws(()=>gcode(result,0,s,{...p,...override}));
  }
  const first=readPage(svg(result,0,s),s),original=gcode(result,0,s,p);
  assert.throws(()=>replay(original.replace(p.down+'\n',''),p,first));
  assert.throws(()=>replay(original.replace(/G1 X[^ ]+/,'G1 X-99999'),p,first));
  assert.throws(()=>replay(original.trimEnd().slice(0,-p.up.length),p,first));
}
console.log('Software motion checks OK:',{pages,runs,lifts});
