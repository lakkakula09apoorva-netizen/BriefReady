import io, os, tempfile
from unittest.mock import patch
from reportlab.pdfgen.canvas import Canvas
from PIL import Image, ImageDraw, ImageFont
from docx import Document
tmp=tempfile.TemporaryDirectory()
os.environ['BRIEF_DB']=os.path.join(tmp.name,'test.sqlite')
from app import app
c=app.test_client()
h={'X-Brief':'1'}
def post(url,data={}):return c.post(url,json=data,headers=h)
for path in ('/analyze','/extract','/api/save','/api/delete'):
    assert post(path).status_code==401
user=dict(email='client@example.org',password='testpassword99',name='Person')
assert post('/api/signup',user).status_code==200
def upload(name,data,extra={}):
    r=c.post('/extract',headers=h,data={'file':(io.BytesIO(data),name),**extra})
    assert r.status_code==200,r.json
    print(name,r.json)
    return r.json['items']
text='Build a glassmorphism website.'
assert upload('notes.txt',text.encode())[0]['text']==text
doc=Document()
doc.add_paragraph(text)
file=io.BytesIO()
doc.save(file)
assert upload('notes.docx',file.getvalue())[0]['text']==text
im=Image.new('RGB',(950,150),'white')
ImageDraw.Draw(im).text((30,36),'Budget is 20000',font=ImageFont.truetype('DejaVuSans.ttf',48),fill='black')
file=io.BytesIO()
im.save(file,'PNG')
assert '20000' in upload('chat.png',file.getvalue())[0]['text']
file=io.BytesIO()
p=Canvas(file)
p.drawString(40,600,text)
p.showPage()
p.drawInlineImage(im,10,400,500,79)
p.save()
pages=upload('scope.pdf',file.getvalue())
assert len(pages)==2 and '20000' in pages[1]['text'] and 'page 2' in pages[1]['label']
with patch.dict('os.environ',{'GEMINI_MODEL':'a','GEMINI_API_KEY':'x','OLLAMA_MODEL':'b','GROQ_MODEL':''}), patch('app.generate',side_effect=['{"hints":[{"quote":"fiction","category":"Goal","unclear":false}]}','{"hints":[{"quote":"abc","category":"Goal","unclear":true}]}']):
    assert post('/analyze',{'parts':['abc']}).json['mode']=='Ollama + rules'
with patch.dict('os.environ',{'GROQ_API_KEY':'test','WHISPER_MODEL':''}),patch('intake.requests.post') as mock:
    mock.return_value.json.return_value={'segments':[dict(start=1,end=3,text='Launch in June')]}
    assert upload('mock.wav',b'test',{'cloud':'yes'})[0]['text']=='Launch in June'
doc={'source':'abc','rows':[]}
f=post('/api/save',{'doc':doc}).json['files'][0]
assert post('/api/rename',dict(id=f['id'],name='New')).json['files'][0]['doc']['title']=='New'
assert post('/api/password',dict(password=user['password'],new='anotherPassword')).status_code==200
assert post('/api/logout').status_code==200
assert post('/api/login',user).status_code==401
assert post('/api/signup',{**user,'email':'second@example.org'}).json['files']==[]
assert post('/api/delete',{'id':f['id']}).json['files']==[]
assert post('/api/remove',user).status_code==200
assert post('/api/login',{**user,'password':'anotherPassword'}).json['files'][0]['id']==f['id']
print('API tests passed')
