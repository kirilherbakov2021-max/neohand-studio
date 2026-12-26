const ru='АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ',en='ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const groups={'Кириллица':ru+ru.toLowerCase(),'Латиница':en+en.toLowerCase(),'Цифры':'0123456789','Пунктуация':".,:;!?…-–—()[]{}«»\"'„“”№@#&_*|/\\",'Математика':'+−×÷=≠≈<>≤≥±√∞∑∫π°%‰^·∓∆∂∈∉∩∪→⇒⇔∏∠∝²³'}
globalThis.groups=groups
if(typeof module!='undefined')module.exports=groups