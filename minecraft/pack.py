from pathlib import Path as P
import base64,json,subprocess
import os,sys
os.chdir(P(__file__).resolve().parent)
web='--web' in sys.argv
def url(f,m):
 if web and (f.name.startswith('p') or f.suffix=='.ttf'): return '/'+f.name
 return 'data:'+m+';base64,'+base64.b64encode(f.read_bytes()).decode()
css=P('style.css').read_text().split('[hidden]')[0]+P('qa.css').read_text()
for f in P('fonts').glob('*.ttf'):css=css.replace(str(f),url(f,'font/ttf'))
imgs={f.stem:url(f,'image/webp') for f in P('assets').glob('*.webp') if f.stem.startswith(('mc','craft','p'))}
js=subprocess.check_output(['esbuild','main.js','--bundle','--minify','--charset=utf8']).decode()
P('../server/public/minecraft.html' if web else 'MC-009.html').write_text('''<!doctype html><html lang=ru><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1, viewport-fit=cover"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' data:; font-src 'self' data:; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><title>Убежище · Сигнал 7-Б · Minecraft</title><style>'''+css+'</style><div id=app></div><dialog></dialog><script>const images='+json.dumps(imgs)+';'+js.replace('</script','<\\/script')+'</script></html>')
