// All geometry after shaping is in mm, measured from the top left of the page.
(function (root) {
  'use strict';
  const check = (ok, message) => { if (!ok) throw new Error(message); };
  const positive = n => Number.isFinite(n) && n > 0;
  const mm = n => String(+n.toFixed(5));
  const last = a => a[a.length - 1];
  const letter = c => !!c && /\p{L}/u.test(c);
  const gap = c => /\s/u.test(c);

  function random(seed) {
    let n = 2166136261;
    for (const c of String(seed)) n = Math.imul(n ^ c.codePointAt(0), 16777619);
    return () => {
      n = (n + 0x6d2b79f5) | 0;
      let x = Math.imul(n ^ n >>> 15, n | 1);
      x ^= x + Math.imul(x ^ x >>> 7, x | 61);
      return ((x ^ x >>> 14) >>> 0) / 4294967296;
    };
  }

  function area(s) {
    check([s.width, s.height].every(n => positive(n) && n <= 10000) &&
      [s.left, s.right, s.top, s.bottom].every(n => Number.isFinite(n) && n >= 0),
      'Проверьте размер страницы и поля.');
    const r = s.width - s.right, b = s.height - s.bottom;
    check(r > s.left && b > s.top, 'Поля занимают весь лист.');
    if (s.paper !== 'blank') check(['line','square'].includes(s.paper) &&
      positive(s.gridStep) && s.gridStep >= 0.1, 'Проверьте разлиновку и её шаг.');
    return {r, b};
  }

  function grid(s) {
    const {r, b} = area(s), lines = [];
    if (s.paper === 'blank') return lines;
    for (let y = s.top; y <= b; y += s.gridStep) lines.push([[s.left,y],[r,y]]);
    if (s.paper === 'square') {
      for (let x = s.left; x <= r; x += s.gridStep) lines.push([[x,s.top],[x,b]]);
    }
    return lines;
  }

  // Compare only samples for the same character. Bounds, end of the lower
  // extent and horizontal regression are proxies, not observed pen dynamics.
  function measure(sample) {
    const {paths, base, unit} = sample;
    check(positive(unit) && Number.isFinite(base) && paths.length, 'Неверный масштаб образца.');
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    let sx = 0, sy = 0, sxy = 0, syy = 0, count = 0;
    for (const path of paths) {
      check(path.length, 'Пустой штрих.');
      for (const [x,y] of path) {
        check(Number.isFinite(x) && Number.isFinite(y), 'Ошибка координаты узла.');
        l = Math.min(l,x); r = Math.max(r,x); t = Math.min(t,y); b = Math.max(b,y);
        sx += x; sy += y; sxy += x*y; syy += y*y; count++;
      }
    }
    const slope = (count*sxy - sx*sy) / Math.max(1,count*syy - sy*sy);
    return {sample, metrics: [(b-t)/unit, (b-base)/unit, (r-l)/unit, slope]};
  }

  function variants(samples) {
    const groups = new Map(), ids = new Set();
    for (const sample of samples) {
      if (sample.confirmed !== true || sample.id == null || ids.has(sample.id)) continue;
      ids.add(sample.id);
      if (!groups.has(sample.char)) groups.set(sample.char, []);
      groups.get(sample.char).push(measure(sample));
    }
    for (const group of groups.values()) {
      const bounds = [0,1,2,3].map(i => {
        const values = group.map(g => g.metrics[i]);
        return [Math.min(...values), Math.max(...values)];
      });
      for (const v of group) v.bounds = bounds;
    }
    return groups;
  }

  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

  // Remove raster stair steps before rounding. Split long runs in bounded
  // windows so a very long, noisy trace cannot trigger quadratic work.
  function simplify(path,tolerance) {
    const n=path.length-1, keep=new Uint8Array(n+1), stack=[];
    for(let i=0;i<n;i+=192)stack.push(i,Math.min(n,i+192));
    while(stack.length){
      const end=stack.pop(),start=stack.pop();
      keep[start]=keep[end]=1;
      const [x,y]=path[start], dx=path[end][0]-x, dy=path[end][1]-y;
      const den=dx*dx+dy*dy || 1;
      let pivot=-1,limit=tolerance*tolerance;
      for(let j=start+1;j<end;j++){
        const u=path[j][0]-x,v=path[j][1]-y;
        const t=Math.max(0,Math.min(1,(dx*u+dy*v)/den));
        const d=(u-dx*t)**2+(v-dy*t)**2;
        if(d>limit){limit=d;pivot=j;}
      }
      if(pivot>=0)stack.push(start,pivot,pivot,end);
    }
    const points=path.filter((p,i)=>keep[i]);
    // Keep both sides of tiny loops, including the original seam.
    return points.length<4 && dist(path[0],last(path))<=tolerance ? path : points;
  }

  // Rounded quadratic corners. Keep endpoints and stay inside the convex hull.
  function smooth(path, amount=0, unit=1) {
    if (amount===0 || path.length<3) return path;
    check(Number.isFinite(amount) && amount>0 && amount<=1 && positive(unit),'Неверное сглаживание');
    path=simplify(path,amount*Math.min(1.45,unit*.065));
    const out=[path[0]];
    const append=p=>{ if(dist(last(out),p)>1e-8)out.push(p); };
    for(let i=1;i<path.length-1;i++){
      const a=path[i-1],b=path[i],c=path[i+1];
      const u=dist(a,b),v=dist(b,c);
      if(!u||!v)continue;
      const cosine=((b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1]))/(u*v);
      if(cosine<-.82 || cosine>.9998){append(b);continue}
      // Narrow trims on tight bends preserve the shape of hooks and loops.
      const radius=amount*unit*Math.min(.36,.20/Math.sqrt((1-cosine)/2));
      const left=mix(b,a,Math.min(.5*Math.sqrt(amount),radius/u)), right=mix(b,c,Math.min(.5*Math.sqrt(amount),radius/v));
      const bend=dist(b,mix(left,right,.5))/2;
      const steps=Math.max(2,Math.min(12,Math.ceil(Math.sqrt(bend/(unit*.0025)))));
      append(left);
      for(let j=1;j<=steps;j++){
        const t=j/steps;
        append(mix(mix(left,b,t),mix(b,right,t),t));
      }
    }
    append(last(path));
    out[out.length-1]=last(path);
    return out.length>1 ? out : path;
  }

  // Hermite-like pen motion across the gap. Limit the control polygon to
  // the box spanned by the two approved endpoints, including at the margins.
  function connect(previous,next,amount,unit) {
    const a=last(previous),b=next[0],dx=b[0]-a[0],dy=b[1]-a[1];
    if(!amount || dx<.01 || Math.abs(dy)<.005 || previous.length<2 || next.length<2)return;
    function control(p,q,sign) {
      const x=(p[0]-q[0])*sign, y=(p[1]-q[1])*sign;
      const reach=Math.min(.40*dx,.30*unit)*amount;
      const projected=x>0 ? Math.sign(dy)*reach*y/x : 0;
      const lift=Math.sign(dy)*Math.max(0,Math.min(Math.abs(dy)*.5,projected));
      return [p[0]+sign*reach,p[1]+sign*lift];
    }
    const u=control(a,previous[previous.length-2],1),v=control(b,next[1],-1);
    const steps=Math.max(3,Math.min(24,Math.ceil(dist(a,b)/(.07*unit))));
    for(let j=1;j<steps;j++){
      const t=j/steps,m=mix(u,v,t);
      const left=mix(mix(a,u,t),m,t),right=mix(m,mix(v,b,t),t);
      previous.push(mix(left,right,t));
    }
  }

  function shape(v, s, rng, wordStyle) {
    const {sample, metrics, bounds} = v;
    function perturb(i, cap) {
      const [min,max] = bounds[i];
      // A word shares its pen angle, size, spacing and baseline drift.
      const bias=.70*wordStyle[i]+.30*(rng()*2-1);
      const amount = bias * s.variation * Math.min(cap,(max-min)*0.18);
      return Math.max(min-metrics[i],Math.min(max-metrics[i], amount));
    }
    const scale = (1 + perturb(0,metrics[0]*0.035)/(metrics[0] || 1)) * s.size / sample.unit;
    const offset = perturb(1,0.04) * s.size, shear = perturb(3,0.045);
    let l = Infinity, r = -Infinity, top = 0, bottom = 0;
    // v belongs to this layout only. Cache smoothing without editing the registry.
    if(!v.curves)v.curves=sample.paths.map(path=>smooth(path,s.smoothing,sample.unit));
    const paths = v.curves.map(path => path.map(([x,y]) => {
      const dy = (y-sample.base)*scale;
      const X = x*scale + dy*shear, Y = dy+offset;
      l = Math.min(l,X); r = Math.max(r,X);
      top = Math.min(top,Y); bottom = Math.max(bottom,Y);
      return [X,Y];
    }));
    for (const path of paths) for (const p of path) p[0] -= l;
    const width = r-l;
    const advance = positive(sample.advance) ? sample.advance*scale : width+s.size*0.14;
    const spacing = Math.max(0.03*s.size, advance-width + perturb(2,0.055)*s.size);
    return {paths, width, spacing, top, bottom, id:sample.id,
      joinIn:sample.joinIn === true, joinOut:sample.joinOut === true};
  }

  function layout(text,samples,s) {
    const {r,b} = area(s);
    check(positive(s.step) && positive(s.size) && Number.isFinite(s.variation) &&
      s.variation >= 0 && s.variation <= 1, 'Проверьте шаг строки, высоту и вариативность.');
    const rng = random(s.seed), groups = variants(samples), prev = new Map();
    const missing = new Set(), insufficient = new Set(), pages = [];
    const chars = Array.from(text.normalize('NFC').replace(/\r\n?/g,'\n'));
    function choose(char,i,wordStyle) {
      const pool = groups.get(char) || [];
      if (!pool.length) missing.add(char);
      else if (pool.length < 7) insufficient.add(char);
      const before = letter(chars[i-1]), after = letter(chars[i+1]);
      const pos = before ? (after ? 'middle':'end') : (after ? 'start':'single');
      const fresh = pool.filter(v => v.sample.id !== prev.get(char));
      const exact = fresh.filter(v => v.sample.position === pos);
      const any = fresh.filter(v => !v.sample.position || v.sample.position === 'any');
      const choices = exact.length ? exact : any.length ? any : fresh;
      if (!choices.length) {
        prev.delete(char);
        return {char,paths:[],width:s.size*0.6,spacing:s.size*0.14,
          top:-s.size,bottom:0,id:null};
      }
      const least=choices.reduce((min,v)=>Math.min(min,v.uses||0),Infinity);
      const due=choices.filter(v=>(v.uses||0)===least);
      const selected = due[Math.floor(rng()*due.length)];
      selected.uses=least+1;
      prev.set(char,selected.sample.id);
      return {char,...shape(selected,s,rng,wordStyle)};
    }

    let page, line = [], baseline, lineNumber, x = s.left, spaces = 0;
    function newPage() {
      page = {paths:[],glyphs:[]};
      pages.push(page); lineNumber = 0;
    }
    newPage();
    function emit() {
      let ascent = line.length ? 0 : s.size, descent = 0;
      for (const g of line) {
        ascent = Math.max(ascent,-g.top); descent = Math.max(descent,g.bottom);
      }
      check(ascent+descent <= b-s.top+1e-8, 'Строка выше рабочей области листа.');
      if (lineNumber) {
        baseline += s.step;
        if (baseline+descent > b+1e-8 || baseline-ascent < s.top-1e-8) newPage();
      }
      if (!lineNumber) {
        const unit = s.paper === 'blank' ? s.step : s.gridStep;
        baseline = s.top + Math.ceil(ascent/unit)*unit;
        if (baseline+descent > b) baseline = s.top+ascent;
      }
      for (const g of line) {
        page.glyphs.push({char:g.char,id:g.id,line:lineNumber,x:g.x,y:baseline});
        for (let i=0;i<g.paths.length;i++) {
          const stroke = g.paths[i].map(([u,v]) => [g.x+u,baseline+v]);
          if (i===0 && g.link) {
            const prevPath = last(page.paths);
            connect(prevPath,stroke,s.smoothing,s.size);
            for (const point of stroke) prevPath.push(point);
          } else page.paths.push(stroke);
        }
      }
      lineNumber++; line = []; x = s.left; spaces = 0;
    }
    for (let i = 0; i < chars.length;) {
      if (chars[i] === '\n') { emit(); i++; continue; }
      if (gap(chars[i])) { spaces += s.size * (chars[i++] === '\t' ? 2 : 0.5); continue; }
      const word = [];
      const wordStyle=Array.from({length:4},()=>rng()*2-1);
      let width = 0;
      while (i < chars.length && !gap(chars[i])) {
        const glyph = choose(chars[i],i,wordStyle);
        check(glyph.width <= r-s.left+1e-8, 'Знак шире доступной строки. Уменьшите размер.');
        word.push(glyph); width += glyph.width+glyph.spacing; i++;
      }
      width -= last(word).spacing;
      if (x + spaces + width > r+1e-8) {
        if (line.length) emit();
        spaces = 0;
      }
      x += spaces; spaces = 0;
      for (const g of word) {
        if (x+g.width > r+1e-8 && line.length) emit();
        const p = last(line);
        g.link = p && g!==word[0] && letter(g.char) && letter(p.char) && p.joinOut && g.joinIn;
        g.x = x; line.push(g); x += g.width+g.spacing;
      }
    }
    if (line.length) emit();
    return {pages,missing:[...missing],insufficient:[...insufficient],settings:{...s}};
  }

  function drawing(result,index,s) {
    const {r,b} = area(s);
    for (const key of Object.keys(result.settings)) {
      check(s[key] === result.settings[key], 'Обновите предпросмотр после смены настроек.');
    }
    check(!result.missing.length, 'Отсутствуют подтверждённые знаки: '+result.missing.join(' '));
    check(!result.insufficient.length, 'Нужно по 7 подтверждённых образцов: '+result.insufficient.join(' '));
    const page = result.pages[index];
    check(page && page.paths.length, 'На странице нет штрихов.');
    const paths = s.printGrid === true ? grid(s).concat(page.paths) : page.paths;
    for (const path of paths) for (const [x,y] of path) {
      check(x >= s.left-1e-8 && x <= r+1e-8 && y >= s.top-1e-8 && y <= b+1e-8,
        'Траектория за пределами полей.');
    }
    return paths;
  }

  function svg(result,index,s) {
    const paths = drawing(result,index,s);
    const w = mm(s.width), h = mm(s.height);
    const point = ([x,y]) => mm(x)+' '+mm(y);
    const body = paths.map(p => '<path d="M'+p.map(point).join(' L')+
      (p.length === 1 ? ' L'+point(p[0]) : '')+'"/>').join('\n');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'mm" height="'+h+
      'mm" viewBox="0 0 '+w+' '+h+'" fill="none" stroke="#111" stroke-width="0.3" '+
      'stroke-linecap="round" stroke-linejoin="round">\n'+body+'\n</svg>\n';
  }

  function penState(value) {
    if (typeof value !== 'string' || /[\r\n]/.test(value)) return null;
    const z = /^G0?[01] +Z(-?\d+(?:\.\d+)?) +F(\d+(?:\.\d+)?)$/.exec(value);
    if (z) return Number.isFinite(+z[1]) && positive(+z[2]) ? 'Z'+Number(z[1]) : null;
    if (!/^M\d+(?: +[SPTLRQIJKAB]-?\d+(?:\.\d+)?)*$/.test(value)) return null;
    const args = value.split(/ +/);
    if (new Set(args.map(t=>t[0])).size !== args.length) return null;
    if (!args.every(t=>Number.isFinite(Number(t.slice(1))))) return null;
    return args.map(t=>t[0]+Number(t.slice(1))).sort().join(' ');
  }
  function gcode(result,index,s,p) {
    check(p && p.confirmed === true && [p.width,p.height,p.drawSpeed,p.travelSpeed,p.clearance]
      .every(n => positive(n) && +mm(n)>0) && ['tl','tr','bl','br'].includes(p.origin) &&
      typeof p.reverseX === 'boolean' && typeof p.reverseY === 'boolean' &&
      penState(p.up) && penState(p.down) && penState(p.up) !== penState(p.down),
      'G-code заблокирован. Заполните и подтвердите профиль и команды пера.');
    check(s.width+2*p.clearance <= p.width && s.height+2*p.clearance <= p.height,
      'Лист с безопасными зазорами не помещается на станке.');
    const paths = drawing(result,index,s);
    function move([x,y],speed) {
      let X = x+p.clearance-(p.origin[1] === 'r' ? p.width : 0);
      let Y = y+p.clearance-(p.origin[0] === 'b' ? p.height : 0);
      if (p.reverseX) X = -X;
      if (p.reverseY) Y = -Y;
      return 'G1 X'+mm(X)+' Y'+mm(Y)+' F'+mm(speed);
    }
    const code = ['G21','G90',p.up];
    for (const path of paths) {
      code.push(move(path[0],p.travelSpeed),p.down);
      for (let i=1;i<path.length;i++) code.push(move(path[i],p.drawSpeed));
      code.push(p.up);
    }
    return code.join('\n')+'\n';
  }
  const Core = {layout,grid,svg,gcode,smooth};
  root.Core = Core;
  if (typeof module !== 'undefined') module.exports = Core;
})(globalThis);
