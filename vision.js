// Локальная обработка. Входные холсты и пиксели остаются без изменений.
(function () {
  'use strict';

  function rectify(canvas, corners) {
    const w = canvas.width, h = canvas.height;
    if (!Array.isArray(corners) || corners.length !== 4 ||
        !corners.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
          && p[0] >= 0 && p[0] <= w && p[1] >= 0 && p[1] <= h)) {
      throw Error('Укажите четыре угла внутри снимка.');
    }
    const lengths = corners.map(([x, y], i) => {
      const [u, v] = corners[(i+1)%4], [a, b] = corners[(i+2)%4];
      if ((u-x)*(b-y) - (v-y)*(a-x) < 1)
        throw Error('Обведите выпуклую область по часовой стрелке от левого верхнего угла.');
      return Math.hypot(u-x, v-y);
    });
    const width = Math.round(Math.max(lengths[0], lengths[2]));
    const height = Math.round(Math.max(lengths[1], lengths[3]));
    if (Math.min(width, height) < 2) throw Error('Область слишком мала.');
    if (Math.max(w*h, width*height) > 16000000 || Math.max(width,height) > 16384)
      throw Error('Уменьшите снимок перед коррекцией перспективы.');

    // Обратная проекция из единичного квадрата на четыре угла.
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]] = corners;
    const dx = x0-x1+x2-x3, dy = y0-y1+y2-y3;
    const det = (x1-x2)*(y3-y2) - (x3-x2)*(y1-y2);
    const g = (dx*(y3-y2)-dy*(x3-x2))/det;
    const k = (dy*(x1-x2)-dx*(y1-y2))/det;
    const a = (1+g)*x1-x0, b = (1+k)*x3-x0;
    const c = (1+g)*y1-y0, d = (1+k)*y3-y0;
    const src = canvas.getContext('2d').getImageData(0,0,w,h).data;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    if (!ctx) throw Error('Не хватает памяти. Уменьшите снимок.');
    const result = ctx.createImageData(width,height);
    for (let j=0, p=0; j<height; j++) {
      const v = (j+0.5)/height;
      for (let i=0; i<width; i++) {
        const u = (i+0.5)/width, z = 1+g*u+k*v;
        const x = Math.min(w-1, Math.max(0, (a*u+b*v+x0)/z-0.5));
        const y = Math.min(h-1, Math.max(0, (c*u+d*v+y0)/z-0.5));
        const X = Math.floor(x), Y = Math.floor(y);
        const f = x-X, t = y-Y;
        const left = 4*(Y*w+X), right = left+(X+1<w ? 4 : 0);
        const next = Y+1<h ? 4*w : 0;
        for (let n=0; n<4; n++)
          result.data[p++] = (1-t)*((1-f)*src[left+n]+f*src[right+n])
                          + t*((1-f)*src[left+n+next]+f*src[right+n+next]);
      }
    }
    ctx.putImageData(result,0,0);
    return out;
  }

  // Одновременное удаление граничных пикселей двумя проходами Чжана — Суэня.
  function thin(mask, stride, active, count) {
    const remove = new Uint8Array(mask.length);
    let changed;
    do {
      changed = false;
      for (let pass=0; pass<2; pass++) {
        for (let i=0; i<count; i++) {
          const p = active[i];
          const n=mask[p-stride], e=mask[p+1], s=mask[p+stride], w=mask[p-1];
          if (pass ? (w*n*(e+s)) : (e*s*(n+w))) continue;
          const ne=mask[p-stride+1], se=mask[p+stride+1];
          const sw=mask[p+stride-1], nw=mask[p-stride-1];
          const sum = n+ne+e+se+s+sw+w+nw;
          if (sum < 2 || sum > 6) continue;
          const rises = (!n*ne)+(!ne*e)+(!e*se)+(!se*s)+(!s*sw)+(!sw*w)+(!w*nw)+(!nw*n);
          if (rises === 1) remove[p] = 1;
        }
        let kept = 0;
        for (let i=0; i<count; i++) {
          const p = active[i];
          if (remove[p]) mask[p] = 0;
          else active[kept++] = p;
        }
        if (kept !== count) changed = true;
        count = kept;
      }
    } while (changed);
  }

  function simplify(line) {
    const last = line.length-1, stack = [0,last];
    const keep = new Uint8Array(line.length);
    keep[0] = keep[last] = 1;
    while (stack.length) {
      const end = stack.pop(), start = stack.pop();
      const [x,y] = line[start], dx = line[end][0]-x, dy = line[end][1]-y;
      const square = dx*dx+dy*dy || 1;
      let max = 0.75**2, pivot;
      for (let i=start+1; i<end; i++) {
        const u = line[i][0]-x, v = line[i][1]-y;
        const t = Math.max(0,Math.min(1,(u*dx+v*dy)/square));
        const dist = (u-dx*t)**2+(v-dy*t)**2;
        if (dist > max) { pivot = i; max = dist; }
      }
      if (pivot !== undefined) {
        keep[pivot] = 1;
        stack.push(start,pivot,pivot,end);
      }
    }
    return line.filter((_,i) => keep[i]);
  }

  function trace(imageData, threshold = 150, minPixels = 4) {
    const {width:w, height:h, data} = imageData || {};
    if (!Number.isInteger(w) || !Number.isInteger(h) || w<1 || h<1 || !data || data.length !== 4*w*h)
      throw Error('Некорректный фрагмент снимка.');
    if (w*h > 4000000 || Math.max(w,h)>16384)
      throw Error('Выберите меньший фрагмент с одним знаком.');
    if (!Number.isFinite(threshold) || threshold<0 || threshold>255 ||
        !Number.isInteger(minPixels) || minPixels<1)
      throw Error('Порог должен быть от 0 до 255, площадь пятна — от 1 пикселя.');
    const stride = w+2, mask = new Uint8Array(stride*(h+2));
    const offsets = [-stride,1-stride,1,stride+1,stride,stride-1,-1,-stride-1];
    for (let y=1, j=0; y<=h; y++) {
      for (let x=1; x<=w; x++, j+=4) {
        const gray = (299*data[j]+587*data[j+1]+114*data[j+2])/1000;
        if (255-(255-gray)*data[j+3]/255 < threshold) mask[y*stride+x] = 1;
      }
    }
    // Фильтруем компоненты до утончения, иначе потеряются точки над буквами.
    const active = new Int32Array(w*h), ends = [];
    let count = 0;
    for (let p=stride+1; p<mask.length-stride; p++) {
      if (mask[p] !== 1) continue;
      const start = count;
      active[count++] = p;
      mask[p] = 2;
      for (let i=start; i<count; i++) {
        for (const step of offsets) {
          const q = active[i]+step;
          if (mask[q] === 1) { active[count++] = q; mask[q] = 2; }
        }
      }
      if (count-start < minPixels) {
        while (count>start) mask[active[--count]] = 0;
      } else ends.push(count);
    }
    for (let i=0; i<count; i++) mask[active[i]] = 1;
    thin(mask, stride, active.slice(0,count), count);
    // Малая симметричная точка (например, 2×2) может исчезнуть целиком.
    let start = 0;
    for (const end of ends) {
      let i = start;
      while (i<end && !mask[active[i]]) i++;
      if (i===end) mask[active[start+Math.floor((end-start)/2)]] = 1;
      start = end;
    }
    const edges = new Uint8Array(mask.length), lines = [];
    const point = p => [p%stride-0.5, Math.floor(p/stride)-0.5];
    for (let i=0; i<count; i++) {
      const p = active[i];
      if (!mask[p]) continue;
      for (let dir=0; dir<8; dir++) {
        // Запрет диагонального среза через уже связанный прямой угол.
        if ((dir&1) && (mask[p+offsets[dir-1]] || mask[p+offsets[(dir+1)%8]])) continue;
        if (mask[p+offsets[dir]]) edges[p] |= 1<<dir;
      }
      if (!edges[p]) {
        const [x,y] = point(p);
        lines.push([[x-0.2,y],[x+0.2,y]]);
      }
    }
    // Сначала открытые линии, затем циклы. Пересечение проходим прямо,
    // снимая каждое ребро в обе стороны. Порядок проверяет автор образца.
    for (let pass=0; pass<2; pass++) {
      for (let i=0; i<count; i++) {
        const origin = active[i];
        if (!pass && (edges[origin] & (edges[origin]-1))) continue;
        while (edges[origin]) {
          let p = origin, dir = 0;
          const line = [point(p)];
          while (edges[p]) {
            for (const turn of [0,1,-1,2,-2,3,-3,4]) {
              const next = (dir+turn+8)%8;
              if (edges[p] & (1<<next)) { dir = next; break; }
            }
            edges[p] &= ~(1<<dir);
            p += offsets[dir];
            edges[p] &= ~(1<<((dir+4)%8));
            line.push(point(p));
          }
          lines.push(simplify(line));
        }
      }
    }
    return lines;
  }
  globalThis.Vision = {rectify, trace};
  if (typeof module !== 'undefined') module.exports = globalThis.Vision;
})();
