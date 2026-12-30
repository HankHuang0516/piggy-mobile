from pathlib import Path
import os,subprocess,time,json,re,xml.etree.ElementTree as ET
R=Path(__file__).resolve().parents[1];O=R/'evidence';ADB=os.environ.get('ADB','adb');SER=os.environ['SIM_MANAGER_SERIAL'];APP='com.hankhuang.piggygrowth.dev'
def adb(*a):return subprocess.check_output([ADB,'-s',SER,*a]).decode()
def js(s):return json.loads(subprocess.check_output(['node',str(R/'tests/android_cdp.mjs'),s]).decode())
def dump():
 adb('shell','uiautomator','dump','/sdcard/piggy-choose.xml');return ET.fromstring(adb('shell','cat','/sdcard/piggy-choose.xml'))
def tap(match):
 root=dump();n=next((n for n in root.iter('node') if match(n)),None)
 if n is None:raise RuntimeError(ET.tostring(root).decode())
 x1,y1,x2,y2=map(int,re.findall(r'\d+',n.get('bounds')));adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2));time.sleep(.7)
subprocess.run([ADB,'-s',SER,'install','-r',str(R/'android/app/build/outputs/apk/debug/app-debug.apk')],check=True)
adb('shell','am','force-stop',APP);adb('shell','am','start','-W','-n',APP+'/.MainActivity');time.sleep(2)
info=js('({ua:navigator.userAgent,body:document.body.innerText,url:location.href})');(O/'android-picker-environment.json').write_text(json.dumps(info,ensure_ascii=False,indent=2))
name='piggy-migration-520.json';subprocess.run([ADB,'-s',SER,'push',str(R/'tests/fixtures/from-5.2.0.piggy.json'),'/sdcard/Download/'+name],check=True)
adb('shell','am','broadcast','-a','android.intent.action.MEDIA_SCANNER_SCAN_FILE','-d','file:///sdcard/Download/'+name);time.sleep(1)
js('document.querySelector(\'[data-route="parent"]\').click()');js('document.querySelector(\'[data-parent-tab="storage"]\').click()')
js("document.querySelector('#importBackup').scrollIntoView()");time.sleep(.3)
b=js("(()=>{const r=document.querySelector('#importBackup').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");adb('shell','input','tap',str(round(b['x'])),str(round(b['y'])));time.sleep(1)
tap(lambda n:n.get('content-desc') in ['Show roots','Open navigation drawer'])
tap(lambda n:n.get('text')=='Downloads')
time.sleep(2)
root=dump()
if not any(n.get('text')==name for n in root.iter('node')):
 tap(lambda n:n.get('content-desc')=='Search')
 adb('shell','input','text','piggy-migration-520');time.sleep(1)
 adb('shell','input','keyevent','66');time.sleep(1)
tap(lambda n:n.get('text')==name)
js("document.querySelector('#confirmImport').scrollIntoView()");time.sleep(.3)
b=js("(()=>{const r=document.querySelector('#confirmImport').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");adb('shell','input','tap',str(round(b['x'])),str(round(b['y'])))
time.sleep(1);s=js("PiggyDB.get('app','state')");assert s['piggies']==json.loads((R/'tests/fixtures/from-5.2.0.piggy.json').read_text())['data']['piggies']
with open(O/'android-picker-imported.png','wb') as f:subprocess.run([ADB,'-s',SER,'exec-out','screencap','-p'],stdout=f,check=True)
print('PASS Native Android DocumentsUI Downloads selection imports original 5.2.0 export')
