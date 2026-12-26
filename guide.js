'use strict'
;(()=>{
const $=id=>document.getElementById(id)
const key='neohand.guide.done.1'
const pages=[
 ['Добро пожаловать в NeoHand','Здесь можно писать своим почерком. Начните со снимка тетради или загрузите готовую библиотеку NeoHand в формате JSON. Файлы остаются на устройстве.'],
 ['Соберите свои буквы','Напишите один знак семь раз в разных клетках. В «Образцах» откройте снимок, выделите одну букву и нажмите «Вырезать знак». Повторите для каждой клетки.'],
 ['Поправьте линию пера','Передвиньте ползунок, чтобы совместить зелёный узел с золотым кольцом. В редакторе узлы можно двигать прямо на линии. Проверяйте каждый образец перед подтверждением.'],
 ['Сохраните страницу','Откройте «Письмо», выберите почерк и введите текст. Для SVG нужно семь подтверждённых образцов каждого знака. В «Библиотеке» можно сохранить резервную копию почерка.']
]
const tour=document.createElement('dialog')
tour.id='tour';tour.setAttribute('aria-labelledby','tourTitle')
tour.innerHTML=`<div class="tourVisual">
<div class="tourTop"><b>NeoHand</b><button id="skip">Пропустить</button></div>
<svg viewBox="0 0 540 210" aria-hidden="true">
<defs><pattern id="ruled" width="520" height="31" patternUnits="userSpaceOnUse"><rect width="520" height="31" fill="#fffdf5"/><path d="M0 30H520" stroke="#d9e3ed"/></pattern></defs>
<g transform="rotate(-5 270 116)"><rect x="113" y="24" rx="6" width="315" height="185" fill="#93b9aa"/><rect x="107" y="15" rx="6" width="315" height="185" fill="url(#ruled)"/><path d="M138 15V200" stroke="#ecbfb0"/></g>
<g stroke="#233f83" stroke-width="3.3" stroke-linecap="round" fill="none" transform="rotate(-5 270 116)">
<g id="introInk"><path class="inkDraw" d="M125 124C179 106 224 33 209 51S146 172 165 150C214 94 283 35 261 54S180 184 234 135C241 128 258 94 269 105C276 111 247 147 246 135S288 105 288 98Q263 145 298 111T308 124Q321 122 343 96C326 119 325 155 358 114T359 121Q374 122 393 106M195 163Q303 135 373 149"/></g>
<g id="cellsInk" stroke-width="2.7"></g>
<g id="curveInk"><path stroke="#b3c2d4" stroke-width="10" d="M175 136Q266 13 352 131"/><path d="M175 136L266 13L352 131" stroke="#87aa9d" stroke-width="1.7" stroke-dasharray="4 5" id="handles"/><path id="tryCurve"/><circle cx="266" cy="13" r="13" stroke="#cd9445"/><circle id="knob" cx="266" r="8" fill="#115348" stroke="white"/></g>
<g id="linesInk"><path d="M162 64l35 -17m-36 24q32 -45 31 -21t28 -4q-18 25 6 11l22 -11q-15 26 10 5t31 -4q-20 24 11 11l45 -20m-183 61q31 -36 21 -10t19 -1q20 -19 13 5t58 -12q-19 35 17 4t26 9l42 -15m-197 54q28 -30 16 -10t33 -3q-10 26 23 1t30 -6q-18 30 29 1m-131 52q51 -50 31 -21t49 0"/></g></g>
<g id="tourPen" transform="translate(367 135) rotate(34)"><rect x="-11" y="-120" rx="9" width="22" height="96" fill="#15322f" stroke="#7ea596"/><path d="M-11 -29H11L0 0Z" fill="#efc68b"/><path d="M-10 -98H10M-11 -35H11" stroke="#efc68b" stroke-width="5"/><path d="M0 -15V0" stroke="#664829"/><circle cy="-14" r="2" fill="#664829"/></g>
<g id="doneInk" transform="translate(381 129)"><circle r="38" fill="#115348" stroke="#fffdf5" stroke-width="4"/><path d="M-16 0l11 12 23 -25" stroke="#f8d59b" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
</svg></div>
<div class="tourBody"><div id="steps"></div><div aria-live="polite"><h2 id="tourTitle"></h2><p id="lesson"></p></div>
<div id="exercise"><label>Изгиб линии <output id="match"></output><input id="bend" type="range" min="0" max="100" value="15"></label></div>
<div id="dest"><button id="tourPhoto">Открыть фото</button><button id="tourJson">Загрузить JSON</button><a href="forms.pdf" download>Бланки PDF</a></div>
<div class="tourBottom"><button id="backLesson">Назад</button><span id="stepCount"></span><button class="primary" id="nextLesson">Далее</button></div></div>`
document.body.append(tour)
let at=0
for(let n=0;n<7;n++){
 const a=151+n%4*63,b=54+Math.floor(n/4)*63
 $('cellsInk').insertAdjacentHTML('beforeend',`<rect x="${a}" y="${b}" width="55" height="52" stroke="${n===2?'#bc863c':'#b8cbdc'}" rx="5"/><path transform="translate(${a+8} ${b+35}) skewX(${-n*2})" d="M0 1Q15 -23 ${19+n} -11Q4 10 7 -2T24 -16Q12 8 37 -6"/>`)
}
function adjust(){
 const v=+$('bend').value,y=13+(78-v)*1.25
 $('bend').style.setProperty('--pct',v+'%')
 $('tryCurve').setAttribute('d','M175 136Q266 '+y+' 352 131')
 $('handles').setAttribute('d','M175 136L266 '+y+' 352 131')
 $('knob').setAttribute('cy',y)
 $('match').textContent=Math.abs(v-78)<5?'Совпало!':v<78?'Правее →':'← Левее'
}
$('bend').oninput=adjust
function show(n){
 at=n
 for(const [id,visible] of Object.entries({introInk:!n,cellsInk:n===1,curveInk:n===2,linesInk:n===3,tourPen:!n,doneInk:n===3}))$(id).style.display=visible?'':'none'
 $('tourTitle').textContent=pages[n][0];$('lesson').textContent=pages[n][1]
 $('steps').replaceChildren()
 pages.forEach(([title],i)=>{
  const b=document.createElement('button');b.setAttribute('aria-label',title);b.setAttribute('aria-current',i===n?'step':'false');b.onclick=()=>show(i);$('steps').append(b)
 })
 $('stepCount').textContent=(n+1)+' из 4'
 $('backLesson').hidden=!n;$('exercise').hidden=n!==2;$('dest').hidden=n!==3
 $('nextLesson').textContent=n===3?'В студию':'Далее →'
 adjust();tour.scrollTop=0
}
function start(){show(0);tour.showModal();$('nextLesson').focus({preventScroll:true})}
function finish(){try{localStorage.setItem(key,'1')}catch{}tour.close()}
$('nextLesson').onclick=()=>at===3?finish():show(at+1)
$('backLesson').onclick=()=>show(at-1)
$('tourPhoto').onclick=()=>{finish();$('goPhoto').click()}
$('tourJson').onclick=()=>{finish();$('loadStart').click()}
$('skip').onclick=finish
tour.oncancel=e=>{e.preventDefault();finish()}
$('teach').onclick=start
let seen=false
try{seen=localStorage.getItem(key)==='1'}catch{}
if(!seen)start()
})()