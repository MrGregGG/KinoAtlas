"""Generate a self-contained prototype from the same UI and fixtures as Android."""
from pathlib import Path
import base64,json,sys,subprocess,concurrent.futures,shutil
root=Path(__file__).resolve().parents[1]
src=root/'app/src/main/assets'
def read(filename):return (src/filename).read_text('utf-8')
def encode(data):return base64.b64encode(data).decode('ascii')
def safe_json(data):return json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def picture(path):
    if shutil.which('magick'):
        size='182x274>' if path.parent.name=='posters' else '850x620>'
        data=subprocess.check_output(['magick',str(path),'-thumbnail',size,'-strip','-quality','77','webp:-'])
        uri='data:image/webp;base64,'+encode(data)
    else:uri='data:image/jpeg;base64,'+encode(path.read_bytes())
    return path.relative_to(src).as_posix(),uri
with concurrent.futures.ThreadPoolExecutor(5) as pool:
    media=dict(pool.map(picture,sorted(src.glob('*/*.jpg'))))
data={f.stem:json.loads(f.read_text('utf-8')) for f in src.glob('*.json')}
body=read('index.html').split('<body>')[1].split('</body>')[0]
style=read('leaflet.css')+read('atlas.css').replace('Manrope.ttf','data:font/ttf;base64,'+encode((src/'Manrope.ttf').read_bytes()))
core='<!DOCTYPE html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+style+'</style><body>'+body+'<script>window.kinopack=parent.pack;</script>'
for script in ('leaflet.js','services.js','app.js'):
    core+='<script>'+read(script)+'\n</script>'
core+='</body></html>'
wrapper=(root/'tools/shell.html').read_text('utf-8')
out=Path(sys.argv[1] if len(sys.argv)>1 else 'KinoAtlas_Prototype.html')
out.write_text(wrapper.replace('/* LICENSES */',safe_json(read('LICENSE')+'\n'+read('OFL.txt'))).replace('/* APP */',safe_json(core)).replace('/* PACK */',safe_json(dict(media=media,data=data))),encoding='utf-8')
print(out, out.stat().st_size)
