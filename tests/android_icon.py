from pathlib import Path
import os,subprocess,time,re,json,xml.etree.ElementTree as ET
R=Path(__file__).resolve().parents[1];O=R/'evidence';A=os.environ.get('ADB','adb');S=os.environ['SIM_MANAGER_SERIAL'];APP='com.hankhuang.piggygrowth.dev'
def adb(*args):return subprocess.check_output([A,'-s',S,*args])
adb('install','-r',str(R/'android/app/build/outputs/apk/debug/app-debug.apk'))
adb('shell','am','start','-W','-n',APP+'/.MainActivity');time.sleep(1)
adb('shell','input','keyevent','KEYCODE_HOME');time.sleep(1)
w,h=map(int,re.findall(r'(\d+)x(\d+)',adb('shell','wm','size').decode())[-1]);adb('shell','input','swipe',str(w//2),str(int(h*.85)),str(w//2),str(int(h*.2)),'500');time.sleep(1)
found=None
for _ in range(6):
 adb('shell','uiautomator','dump','/sdcard/piggy-icon-ui.xml');xml=adb('shell','cat','/sdcard/piggy-icon-ui.xml');root=ET.fromstring(xml)
 found=next((n for n in root.iter('node') if n.get('text')=='錢錢長大了' or n.get('content-desc')=='錢錢長大了'),None)
 if found is not None:break
 adb('shell','input','swipe',str(w//2),str(int(h*.8)),str(w//2),str(int(h*.3)),'400');time.sleep(.5)
assert found is not None,'App icon not located'
(O/'android-installed-icon.png').write_bytes(adb('exec-out','screencap','-p'))
bounds=list(map(int,re.findall(r'\d+',found.get('bounds'))));(O/'android-installed-icon-bounds.json').write_text(json.dumps({'bounds':bounds,'label':found.get('text'),'serial':S}))
x1,y1,x2,y2=bounds;adb('shell','input','tap',str((x1+x2)//2),str((y1+y2)//2));time.sleep(2)
assert APP in adb('shell','dumpsys','activity','activities').decode()
print('PASS installed launcher icon visible and launches app; screenshot saved')
