import os,tempfile,threading
from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server
with tempfile.TemporaryDirectory() as tmp:
 os.environ['BRIEF_DB']=os.path.join(tmp,'test.db')
 from app import app
 server=make_server('127.0.0.1',0,app)
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
  p=b.new_page()
  p.set_default_timeout(6500)
  p.set_viewport_size({'width':390,'height':844})
  p.on('pageerror',lambda e:print(e))
  p.goto('http://127.0.0.1:'+str(server.server_port))
  def click(x):p.get_by_text(x,exact=True).first.click()
  def fill(k,v):p.locator('[name='+k+']').fill(v)
  def auth():
   fill('email','test@example.org')
   fill('password','demopassword123')
   if p.locator('[name=confirm]').count(): fill('confirm','demopassword123')
   p.locator('form .main').click()
   p.get_by_text('Log out').wait_for()
  click('Lights on')
  p.wait_for_timeout(850)
  click('Sign up')
  fill('name','Test')
  p.get_by_label('Show password').first.click()
  assert p.locator('[name=password]').get_attribute('type')=='text'
  auth()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  click('Test · Settings')
  fill('name','Updated')
  click('Save settings')
  p.get_by_text('Updated · Settings').wait_for()
  q='We need a modern website for our clinic with appointment booking and maybe online payments. No login. Budget ₹35000. Launch by 15 June.'
  p.locator('textarea').fill(q)
  click('Build brief ↗')
  p.locator('.source').wait_for()
  assert p.locator('.source').inner_text()==q
  print(p.locator('.source mark').evaluate_all('els=>els.map(x=>[x.innerText,x.className])'))
  p.set_viewport_size({'width':1366,'height':720})
  field=p.locator('[aria-label=Requirement]').first
  field.fill('First')
  field.fill('Second')
  p.get_by_text('Change log (1)',exact=True).wait_for()
  p.evaluate('window.scrollTo(0,0)')
  before=p.locator('aside>details').bounding_box()['y']
  p.evaluate('window.scrollTo(0,400)')
  after=p.locator('aside>details').bounding_box()['y']
  assert abs(before-after-p.evaluate('scrollY'))<2
  assert p.locator('aside article').evaluate("e=>getComputedStyle(e).position")=='static'
  p.set_viewport_size({'width':390,'height':844})
  click('Edit message ✎')
  p.locator('textarea').fill(q.replace('15 June','21 July'))
  click('Rebuild brief →')
  p.locator('.source').wait_for()
  assert '21 July' in p.locator('.source').inner_text()
  click('＋ New brief')
  p.locator('input[type=file]').wait_for(state='attached')
  assert p.locator('textarea').input_value()==''
  click('Log out')
  click('Sign in')
  auth()
  click('Saved briefs')
  assert p.locator('.file').count()>=2
  p.locator('.file button').first.click()
  assert '21 July' in p.locator('.source').inner_text()
  assert app.test_client().get('/api/me').json['user']==None
  print('Account flow passed')
  click('＋ New brief')
  p.locator('input[type=file]').wait_for(state='attached')
  p.locator('input[type=file]').set_input_files(dict(name='idea.txt',mimeType='text/plain',buffer=b'Use a glassmorphism website.'))
  p.get_by_text('Check the extracted wording before analysis.').wait_for()
  click('Expand ↗')
  assert p.locator('dialog textarea').bounding_box()['height']>300
  click('Done ✓')
  click('Build brief ↗')
  p.get_by_text('idea.txt · text',exact=True).first.wait_for()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print('Mobile upload passed')
  click('Questions')
  click('＋ Review reply')
  p.locator('textarea').fill('Maybe later')
  assert p.get_by_label('Reply status').input_value()=='Unclear'
  click('Apply reply')
  click('Questions')
  click('＋ Review reply')
  p.locator('textarea').fill('No online payments')
  assert p.get_by_label('Reply status').input_value()=='Excluded'
  click('Apply reply')
  click('Brief')
  preview=p.locator('.printBrief').inner_text()
  assert 'No online payments' in preview.split('Exclusions')[1]
  assert 'idea.txt' in preview
  with p.expect_download() as download:click('Save .md')
  assert download.value.suggested_filename=='Brief.md'
  pdf=p.pdf(format='A4')
  assert pdf.startswith(b'%PDF') and len(pdf)>5000
  print('Reply review and exports passed')
  click('＋ New brief')
  p.locator('input[type=file]').wait_for(state='attached')
  from pathlib import Path
  demo='We need a modern website for our bakery. Customers must browse the menu and order cakes. Maybe add online payments later. Our team will provide photos. Budget is ₹40,000. Launch by 10 June.'
  p.locator('textarea').fill(demo)
  with p.expect_file_chooser() as chooser:click('↑ Upload audio')
  assert '.mp3' in p.locator('input[type=file]').get_attribute('accept')
  p.locator('input[type=file]').set_input_files(dict(name='update.txt',mimeType='text/plain',buffer=b'Launch by 20 June. Use glassmorphism. Include a contact form.'))
  p.get_by_text('Check the extracted wording before analysis.').wait_for()
  click('Expand ↗')
  assert p.locator('dialog textarea').bounding_box()['height']>300
  click('Done ✓')
  click('Build brief ↗')
  click('Questions')
  for key,answer in [('10 June','Launch by 20 June'),('online payments','No online payments')]:
   card=p.locator('article').filter(has_text=key).filter(has_text='Review reply').first
   card.get_by_text('＋ Review reply').click()
   p.locator('textarea').fill(answer)
   if key=='10 June':p.get_by_role('checkbox').check()
   click('Apply reply')
  click('Brief')
  preview=p.locator('.printBrief').inner_text()
  assert '10 June' not in preview and '20 June' in preview
  assert 'No online payments' in preview.split('Exclusions')[1].split('To be confirmed')[0]
  assert 'payments' not in preview.split('Delivery checklist')[1].split('Evidence')[0]
  p.locator('.format select').select_option('client')
  assert 'update.txt' not in p.locator('.printBrief').inner_text()
  assert '[E1]' not in p.locator('.printBrief').inner_text()
  print('Scope review and client export passed')
  b.close()
 server.shutdown()
