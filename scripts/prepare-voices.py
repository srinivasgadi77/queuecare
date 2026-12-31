import pathlib, json, subprocess as sp, concurrent.futures as cf, numpy as np,base64,sys
# Run from project root with a folder of generic recordings named te-next.mp3, en-next.mp3, etc.
root=pathlib.Path(sys.argv[1])
def clip(arg):
 lang,k=arg
 src=root/(lang+'-'+k+'.mp3')
 out=src.with_suffix('.clip')
 if not src.exists():raise FileNotFoundError(src)
 if out.exists() and out.stat().st_mtime>max(src.stat().st_mtime,pathlib.Path(__file__).stat().st_mtime):return
 pcm=sp.check_output(['ffmpeg','-v','error','-threads','1','-i',str(src),'-ar','24000','-ac','1','-f','f32le','pipe:1'])
 a=np.frombuffer(pcm,dtype='<f4').astype(float)
 active=np.where(np.abs(a)>0.008)[0]
 a=a[max(0,active[0]-720):active[-1]+920]
 rms=np.sqrt(np.mean(a**2))
 a=.88*np.tanh(a*.215/(.88*rms))
 rest=0.2 if k in ('next','called','minutes','minute','go','paused','held','rest') else .04 if len(k)>2 else 0
 a=np.pad(a,(0,int(rest*24000)))
 data=sp.check_output(['ffmpeg','-v','error','-threads','1','-f','f32le','-ar','24000','-ac','1','-i','pipe:0','-af','atempo=1.13' if lang=='te' else 'atempo=1.04','-b:a','48k','-write_xing','0','-id3v2_version','0','-f','mp3','pipe:1'],input=a.astype('<f4').tobytes())
 out.write_bytes(data)
items=json.load(open('scripts/voice-phrases.json'))
with cf.ThreadPoolExecutor(4) as ex:list(ex.map(clip,[(lang,k) for lang,w in items.items() for k in w]))
for lang,name in [('te','telugu'),('en','english')]:
 missing=[k for k in items[lang] if not (root/(lang+'-'+k+'.clip')).exists()]
 print(lang,'missing',len(missing),missing[:5])
 if not missing:
  bank={k:base64.b64encode((root/(lang+'-'+k+'.clip')).read_bytes()).decode() for k in items[lang]}
  pathlib.Path('app/visit/'+name+'.json').write_text(json.dumps(bank,indent=1)+'\n')
