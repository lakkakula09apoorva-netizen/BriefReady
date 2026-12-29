"""Interactive setup for a single-user local development machine."""
from pathlib import Path
import os, subprocess, sys, getpass
from dotenv import dotenv_values,set_key
import requests

def setup():
    path=Path(__file__).resolve().with_name('.env')
    old=dotenv_values(path)
    changes={}
    print('BriefReady AI setup. Press Enter to keep an existing setting.')
    print('Only enable providers authorised to receive client messages. Each enabled provider may see the whole text during failover.')
    for provider,default in [('Gemini','auto'),('Groq','openai/gpt-oss-20b')]:
        prefix=provider.upper()
        model=prefix+'_MODEL'
        key=prefix+'_API_KEY'
        answer=input(f'Use {provider} for text? [y/n/Enter to keep] ').strip().lower()
        if answer=='n':
            changes[model]='off'
        if answer!='y':continue
        secret=getpass.getpass(provider+' key (hidden, Enter keeps current): ').strip()
        if secret:changes[key]=secret
        if not (secret or old.get(key) or os.getenv(key)):
            print('No key supplied. Skipping '+provider)
            continue
        current=old.get(model)
        if not current or current=='off':current=default
        changes[model]=input(f'Model [{current}]: ').strip() or current
    answer=input('Use a local Ollama model? [y/n/Enter to keep] ').strip().lower()
    if answer=='n':changes['OLLAMA_MODEL']='off'
    if answer=='y':
        try:
            r=requests.get('http://127.0.0.1:11434/api/tags',timeout=3)
            r.raise_for_status()
            names=[m['name'] for m in r.json()['models'] if 'cloud' not in m['name'].lower() and 'embed' not in m['name'].lower()]
            if names:
                print('Installed models:',', '.join(names))
                name=input('Local text model ['+names[0]+']: ').strip() or names[0]
                if name in names:changes['OLLAMA_MODEL']=name
                else:print('Unknown model, leaving Ollama unchanged.')
            else:print('No local text models found. Install one and rerun setup.')
        except (requests.RequestException,ValueError,KeyError,TypeError):
            print('Ollama unavailable. Start Ollama locally, then rerun setup.')
    if changes:
        path.touch(mode=0o600,exist_ok=True)
        for k,v in changes.items():set_key(str(path),k,v)
        print('Saved settings locally in .env. Restart the server to use them. Never share .env.')
    live=input('Test configured providers with a synthetic request now? May consume quota. [y/N] ').strip().lower()=='y'
    subprocess.run([sys.executable,'check_setup.py']+(['--live'] if live else []),cwd=path.parent)

if __name__=='__main__':
    setup()
