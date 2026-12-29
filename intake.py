import io, os, shutil, subprocess, threading, zipfile
from pathlib import Path
from functools import lru_cache
import requests
from flask import request
from PIL import Image, ImageOps
import pypdfium2 as pdf
from docx import Document

lock=threading.Lock()
def ocr(image):
    cmd=os.getenv('TESSERACT_CMD') or shutil.which('tesseract') or r'C:\Program Files\Tesseract-OCR\tesseract.exe'
    if not Path(cmd).is_file():
        raise ValueError('Install Tesseract OCR with English data, then restart BriefReady.')
    if image.width*image.height>16000000:
        raise ValueError('Image too large. Resize to under 16 megapixels.')
    image=ImageOps.exif_transpose(image).convert('RGB')
    buffer=io.BytesIO()
    image.save(buffer,'PNG')
    return subprocess.run([cmd,'stdin','stdout','-l','eng'],input=buffer.getvalue(),capture_output=True,timeout=18,check=True).stdout.decode().strip()

@lru_cache(maxsize=1)
def whisper():
    from faster_whisper import WhisperModel
    return WhisperModel(os.environ['WHISPER_MODEL'],device='cpu',compute_type='int8')

def audio(data,name):
    if os.getenv('WHISPER_MODEL'):
        with lock:
            parts,info=whisper().transcribe(io.BytesIO(data),beam_size=1)
            if info.duration>180:raise ValueError('Use a recording under three minutes.')
            return [(f'{int(p.start)}–{int(p.end)}s · transcript',p.text.strip()) for p in parts]
    if os.getenv('GROQ_API_KEY') and request.form.get('cloud')=='yes':
        r=requests.post('https://api.groq.com/openai/v1/audio/transcriptions',headers={'Authorization':'Bearer '+os.environ['GROQ_API_KEY']},files={'file':(name,data)},data={'model':'whisper-large-v3-turbo','response_format':'verbose_json'},timeout=50)
        r.raise_for_status()
        return [(f"{int(p['start'])}–{int(p['end'])}s · transcript",p['text'].strip()) for p in r.json()['segments']]
    raise ValueError('Enable local Whisper on the server, or configure Groq and allow audio upload.')

def extract(data,name):
    ext=Path(name).suffix.lower()
    if ext=='.txt':return [('text',data.decode('utf-8-sig'))]
    if ext=='.docx':
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            if sum(i.file_size for i in z.infolist())>25000000:raise ValueError('Document too large.')
        d=Document(io.BytesIO(data))
        return [('document','\n'.join([p.text for p in d.paragraphs]+[c.text for t in d.tables for r in t.rows for c in r.cells]))]
    if ext in ['.jpg','.jpeg','.webp','.png']:
        with Image.open(io.BytesIO(data)) as image:return [('OCR',ocr(image))]
    if ext=='.pdf':
        result=[]
        with lock,pdf.PdfDocument(data) as d:
            if len(d)>12:raise ValueError('Upload at most 12 pages at a time.')
            for i in range(len(d)):
                page=d[i]
                text=page.get_textpage().get_text_bounded().strip()
                label=f'page {i+1}'
                if not text:
                    label+=' · OCR'
                    text=ocr(page.render(scale=min(2.5,3200/max(page.get_size()))).to_pil())
                result.append((label,text))
                page.close()
        return result
    if ext in ['.wav','.mp3','.ogg','.m4a','.webm','.mp4','.flac']:return audio(data,name)
    raise ValueError('Unsupported file type.')

def intake():
    f=request.files.get('file')
    if not f:return {'error':'Choose a file.'},400
    name=Path(f.filename).name[:140]
    try:
        parts=extract(f.read(),name)
        items=[dict(label=name+' · '+k,text=v.strip()) for k,v in parts if v.strip()]
        if not items:raise ValueError('No readable words. Use a clearer copy or describe the reference.')
        if sum(len(x['text']) for x in items)>24000:raise ValueError('Please split this file into smaller sections.')
        return {'items':items,'skipped':len(parts)-len(items)}
    except ValueError as e:return {'error':str(e)[:150]},422
    except Exception:return {'error':'Unable to extract this file. Check format, encryption and server dependencies.'},422
