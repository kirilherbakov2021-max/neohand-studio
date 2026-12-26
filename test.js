const g=require('./inventory'),a=require('node:assert/strict'),fs=require('fs')
let chars=[...Object.values(g).join('')]
a.equal(chars.length,new Set(chars).size)
a.equal(g.Кириллица.length,66);a.equal(g.Латиница.length,52)
let m='# Инвентаризация при поставке\n\nФото не приложены. Форма, наклон, высота, пропорции, интервалы и соединения пока неизвестны. Для оценки нужны заполненные бланки и строки естественного письма. Каждый знак пишите заново семь раз. Пробелы и переводы строк задают расположение. Текущий учёт после импорта доступен в библиотеке.\n\n'+chars.length+' знаков, '+7*chars.length+' пустых клеток.\\n'.replace('\\n','\n')
for(let [name,s] of Object.entries(g)){
m+='\n## '+name+'\n\nЗнак | Код | Найдено | Не хватает\n---|---|---:|---:\n'
for(let c of s)m+='&#'+c.codePointAt(0)+'; | U+'+c.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')+' | 0 | 7\n'}
if(process.argv.includes('--init'))fs.writeFileSync('MISSING.md',m)
a.equal(fs.readFileSync('MISSING.md','utf8').replace(/\r/g,''),m)
console.log(chars.length,chars.length*7)