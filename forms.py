import json,subprocess,math
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics as pm
from reportlab.pdfbase.ttfonts import TTFont
import pypdfium2 as pdf
groups=json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./inventory'))"]))
for name,font in [('A','arial'),('B','arialbd'),('S','seguisym')]:
 pm.registerFont(TTFont(name,'C:/Windows/Fonts/'+font+'.ttf'))
def label(x,y,t,z=11,f='A'):
 c.setFillColor('#193553')
 c.setFont(f,z)
 c.drawString(x*mm,(297-y)*mm,t)
def start(n,title,desc):
 label(13,17,'NEOHAND    /    '+title,15,'B')
 label(181,17,'%02d'%n,14,'B')
 label(13,26,desc,10)
 c.setLineWidth(.55)
 c.setStrokeColor('#94b2c8')
def verify(file,n):
 c.save()
 doc=pdf.PdfDocument(file)
 assert len(doc)==n
 for i,page in enumerate(doc):
  assert 'NEOHAND' in page.get_textpage().get_text_range()
  page.render(scale=.67).to_pil().save(file+str(i)+'.png')
c=Canvas('forms.pdf',pagesize=(210*mm,297*mm))
n=count=0
for group,chars in groups.items():
 for k in range(0,len(chars),12):
  n+=1
  start(n,group,'По одному знаку в клетке. Пишите естественно, сохраняя размер. Не касайтесь рамки.')
  for j in range(7):label(41+j*23,35,str(j+1),9)
  for i,s in enumerate(chars[k:k+12]):
   y=39+i*20
   f=next(f for f in ['A','S'] if ord(s) in pm.getFont(f).face.charWidths)
   label(15,y+11,s,18,f)
   for j in range(7):
    count+=1
    c.rect((32+j*23)*mm,(297-y-17)*mm,21*mm,17*mm)
  label(13,286,'Снимите весь лист сверху при ровном освещении. Сохраните все четыре угла.',9)
  c.showPage()
assert count==1379
verify('forms.pdf',n)
c=Canvas('joins.pdf',pagesize=(210*mm,297*mm))
start(1,'Соединения','Повторите сочетания несколько раз. Последние две строки заполните своим текстом.')
for i,t in enumerate(['оо  оа  ао  ам  ма  ии','ли  ил  ши  ин  ни  им','пр  ро  ст  тр  то  те','ве  де  ел  ль  ья  юн','Жи  Щу  Ча  Ёл  Её','ра  кр  ск  сл  кл  вы','минимум  облако  учёба','Съешь ещё этих мягких французских булок.','an  on  in  th  st  ll  oo  ry','The quick brown fox jumps over the lazy dog.','Свободная строка','Свободная строка']):
 label(13,39+i*21,t)
 c.line(13*mm,(243-i*21)*mm,196*mm,(243-i*21)*mm)
c.showPage()
verify('joins.pdf',1)
print(n,count)