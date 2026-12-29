import os,json
from unittest.mock import patch,Mock
import requests
from routing import route,validate,_paused
from app import generate
parts=['Build a website','Maybe add payments later']
items=[dict(id=0,category='Deliverables',unclear=False),dict(id=1,category='Features',unclear=True,reason='tentative')]
good=json.dumps({'hints':items})
partial=json.dumps({'hints':items[:1]})
keys=dict(GEMINI_API_KEY='testA',GEMINI_MODEL='auto',GROQ_API_KEY='testB',GROQ_MODEL='test',OLLAMA_MODEL='test')
def response(data):
    m=Mock()
    m.json.return_value=data
    return m
assert not validate(json.dumps({'hints':[dict(items[0],quote='fabrication'),dict(items[1],id=9),dict(items[1],unclear='false')]}),parts)
with patch.dict(os.environ,keys,clear=True),patch('requests.get',return_value=response({'models':[{'name':'models/gemini-2.5-flash','supportedGenerationMethods':['generateContent']}]})),patch('requests.post') as post:
    gem=response({'candidates':[{'content':{'parts':[{'text':good}]}}]})
    groq=response({'choices':[{'message':{'content':good}}]})
    ollama=response({'response':good})
    post.side_effect=[gem]
    assert route(parts,generate)['mode']=='Gemini + rules'
    post.side_effect=[requests.Timeout(),groq]
    assert route(parts,generate)['mode']=='Groq + rules'
    post.side_effect=[requests.Timeout(),requests.ConnectionError(),ollama]
    r=route(parts,generate)
    assert r['mode']=='Ollama + rules' and r['hints'][1]['quote']==parts[1]
    assert not any(x in json.dumps(r) for x in ['testA','testB'])
    assert route(parts,Mock(side_effect=[partial,good,good]))['mode']=='Groq + rules'
    assert route(parts,Mock(side_effect=[partial,'{}','bad']))['matched']==1
    assert route(parts,Mock(return_value='bad'))['mode']=='Local fallback'
    err=requests.HTTPError(response=Mock(status_code=429))
    route(parts,Mock(side_effect=[err,good]))
    assert route(parts,Mock(return_value=good))['attempts'][0]['status']=='cooldown'
    _paused.clear()
with patch.dict(os.environ,{},clear=True):
    assert route(parts,None)['mode']=='Local rules'
print('All simulated provider paths, validation, cooldown and local-only tests passed.')
