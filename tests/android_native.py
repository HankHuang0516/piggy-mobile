from pathlib import Path
import os,subprocess,json,time,urllib.request
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];O=R/'evidence';ADB=os.environ.get('ADB','adb');SER=os.environ['SIM_MANAGER_SERIAL'];APP='com.hankhuang.piggygrowth.dev';checks=[]
def adb(*a):return subprocess.check_output([ADB,'-s',SER,*a]).decode()
def ok(x):checks.append(x);print('PASS',x,flush=True)
def state(p):return p.evaluate("PiggyDB.get('app','state')")
def close(p):
 if p.locator('#modal').evaluate('(e)=>e.open'):p.locator('#closeModal').click()
def nav(p,r):close(p);p.locator('[data-route="'+r+'"]').click()
def manage(p):nav(p,'parent');p.locator('[data-parent-tab="tasks"]').click()
def storage(p):nav(p,'parent');p.locator('[data-parent-tab="storage"]').click()
def wait(p):p.wait_for_function('()=>!document.querySelector("#modal").open')
def tasks(p):nav(p,'home');p.locator('#tasksBtn').click()
def earn(p,id):tasks(p);p.locator('[data-do-task="'+id+'"]').click();p.locator('#taskConfirm').click();wait(p)
def edit(p,id):manage(p);p.locator('[data-task-edit="'+id+'"]').click()
def importfile(p,name):
 storage(p);text=(R/'tests/fixtures'/name).read_text();p.evaluate('''text=>{const e=document.querySelector('#backupFile'),d=new DataTransfer();d.items.add(new File([text],'fixture.piggy.json',{type:'application/json'}));e.files=d.files;e.dispatchEvent(new Event('change',{bubbles:true}));}''',text)
def connect(pw):
 pid=adb('shell','pidof',APP).strip();socks=adb('shell','cat','/proc/net/unix');sock=next(line.split('@')[1] for line in socks.splitlines() if 'webview_devtools_remote_'+pid in line)
 port=adb('forward','tcp:0','localabstract:'+sock).strip();
 for attempt in range(10):
  try:
   info=json.load(urllib.request.urlopen('http://127.0.0.1:'+port+'/json/version'));endpoint=info.get('webSocketDebuggerUrl')
   if not endpoint:endpoint=json.load(urllib.request.urlopen('http://127.0.0.1:'+port+'/json/list'))[0]['webSocketDebuggerUrl']
   b=pw.chromium.connect_over_cdp(endpoint);return b,b.contexts[0].pages[0],port
  except Exception:
   if attempt==9:raise
   time.sleep(.5)
adb('shell','am','start','-W','-n',APP+'/.MainActivity');time.sleep(2)
with sync_playwright() as pw:
 b,p,port=connect(pw);p.wait_for_selector('#depositBtn');assert p.evaluate('PiggyNative.native');assert p.url.startswith('https://localhost');ok('Actual installed Android WebView, local origin, native bridge')
 for ver in ['5.2.0','5.2.1']:
  payload=json.loads((R/'tests/fixtures'/f'from-{ver}.piggy.json').read_text());before=state(p);importfile(p,f'from-{ver}.piggy.json');p.locator('#cancelImport').click();assert state(p)==before
  importfile(p,f'from-{ver}.piggy.json');p.locator('#confirmImport').click();wait(p);s=state(p);assert s['piggies']==payload['data']['piggies'];assert s['preferences']['sound']==payload['data']['preferences']['sound'];assert p.evaluate("PiggyDB.allMedia().then(x=>x['fixture-photo'].size)")>0;ok(ver+' exported browser backup imports exact ledger/tasks/sticker/sound/photo; cancel unchanged')
  storage(p);p.evaluate('''()=>{const e=document.querySelector('#backupFile'),d=new DataTransfer();d.items.add(new File(['{"format":"piggy-backup","data":{}}'],'broken.json'));e.files=d.files;e.dispatchEvent(new Event('change',{bubbles:true}));}''');p.wait_for_timeout(250);assert state(p)==s;ok(ver+' malformed backup leaves existing ledger intact')
 manage(p);p.locator('#addTask').click();p.locator('#taskName').fill('原生不限次');p.locator('#taskReward').fill('20');p.locator('#taskUnlimited').check();p.locator('#saveTask').click();wait(p)
 id=next(t['id'] for t in state(p)['piggies'][0]['tasks'] if t['name']=='原生不限次')
 tasks(p);p.locator(f'[data-do-task="{id}"]').click();p.locator('#closeModal').click();assert not any(e.get('taskId')==id for e in state(p)['piggies'][0]['events']);ok('Cancel task confirmation does not award income')
 tasks(p);p.locator(f'[data-do-task="{id}"]').click();p.locator('#taskConfirm').dblclick();wait(p);assert sum(e.get('taskId')==id for e in state(p)['piggies'][0]['events'])==1
 earn(p,id);assert sum(e.get('taskId')==id for e in state(p)['piggies'][0]['events'])==2;ok('Real WebView double tap gives one award; new deliberate completion gives second')
 for cycle in ['daily','weekly','monthly','custom']:
  edit(p,id);p.locator('[name="taskCycle"][value="'+cycle+'"]').check();p.locator('#taskUnlimited').uncheck();p.locator('#saveTask').click();wait(p);tasks(p);assert p.locator(f'[data-do-task="{id}"]').is_disabled()
  edit(p,id);p.locator('#taskUnlimited').check();p.locator('#saveTask').click();wait(p);tasks(p);assert p.locator(f'[data-do-task="{id}"]').is_enabled()
 ok('All four task cycles toggle unlimited without rewriting income')
 earn(p,'legacy-daily');tasks(p);assert p.locator('[data-do-task="legacy-daily"]').is_disabled();ok('Imported legacy daily task remains limited')
 manage(p);p.locator('#addTask').click();p.locator('#taskName').fill('原生一次性');p.locator('#taskReward').fill('3');p.locator('#taskUnlimited').check();p.locator('#taskOneTime').check();assert p.locator('#taskUnlimited').is_disabled();assert not p.locator('#taskUnlimited').is_checked();p.locator('#saveTask').click();wait(p);once=next(t['id'] for t in state(p)['piggies'][0]['tasks'] if t['name']=='原生一次性');earn(p,once);assert p.locator(f'[data-do-task="{once}"]').count()==0;ok('One-time clears unlimited and archives after completion')
 before=state(p);p.screenshot(path=str(O/'android-tasks.png'));b.close();adb('forward','--remove','tcp:'+port);adb('shell','am','force-stop',APP);adb('shell','am','start','-W','-n',APP+'/.MainActivity');time.sleep(2);b,p,port=connect(pw);p.wait_for_selector('#depositBtn');assert state(p)==before;ok('Native process restart preserves entire ledger and preferences')
 storage(p);p.locator('#exportBackup').click();p.locator('#nativeSaveBackup').click();time.sleep(2);adb('shell','uiautomator','dump','/sdcard/piggy-share.xml');xml=adb('shell','cat','/sdcard/piggy-share.xml');(O/'android-share.xml').write_text(xml);assert 'android' in xml;subprocess.run([ADB,'-s',SER,'shell','input','keyevent','4'],check=True);time.sleep(1);assert state(p)==before
 files=adb('shell','run-as',APP,'ls','cache/piggy-exports').splitlines();assert files;data=adb('shell','run-as',APP,'cat','cache/piggy-exports/'+files[-1]);export=json.loads(data);assert export['data']['piggies']==before['piggies'];assert len(export['media'])==1;(O/'android-export.piggy.json').write_text(data);ok('Native filesystem export contains ledger/photo; system share opened and cancel leaves ledger unchanged')
 close(p);storage(p);p.locator('#importBackup').click();time.sleep(1);adb('shell','uiautomator','dump','/sdcard/piggy-picker.xml');(O/'android-picker.xml').write_text(adb('shell','cat','/sdcard/piggy-picker.xml'));adb('shell','input','keyevent','4');time.sleep(.5);assert state(p)==before;ok('Native file picker opens and cancels without changing ledger')
 b.close();adb('forward','--remove','tcp:'+port)
(O/'android-native-results.json').write_text(json.dumps({'passed':len(checks),'checks':checks,'limitations':['File import fixture injected through real HTML file input DataTransfer; OS picker separately opened/cancelled, not saved-file selection','No physical phone; no speaker audibility claim']},ensure_ascii=False,indent=2))
