from pathlib import Path
import json,tempfile,zipfile,threading,http.server,functools
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless=True)
 for version in ['5.2.0','5.2.1']:
  if version=='5.2.0':
   d=Path(tempfile.mkdtemp(prefix='piggy-fixture-'))
   with zipfile.ZipFile('/Volumes/codex_2T/codex_project/piggy_v5_2_Codex_handoff/piggy_pwa_v5_2_source.zip') as z:z.extractall(d)
  else:d=ROOT.parent/'piggy-unlimited'
  server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(d)));threading.Thread(target=server.serve_forever,daemon=True).start()
  c=b.new_context(accept_downloads=True);p=c.new_page();p.goto(f'http://127.0.0.1:{server.server_port}');p.wait_for_selector('#depositBtn')
  p.evaluate('''async version=>{const s=await PiggyDB.get('app','state'),q=s.piggies[0];q.name='合成搬家 '+version;q.rateHistory[0].apr=0;q.events=[{id:'migration-deposit',type:'deposit',date:q.createdAt,amount:100,note:'合成測試帳目',photoIds:['fixture-photo']}];q.stickers=[{id:'fixture-sticker',mediaId:'fixture-photo',x:.2,y:.3,scale:1,rot:0,z:1,unit:'ratio'}];q.tasks=[{id:'legacy-daily',name:'舊每日任務',reward:5}];if(version==='5.2.1')q.tasks.push({id:'import-unlimited',name:'舊不限次任務',reward:7,unlimited:true,cycle:'daily'});s.preferences={...s.preferences,sound:{enabled:true,volume:.3}};const blob=await(await fetch('icons/icon-192.png')).blob();await PiggyDB.commit(s,s._revision,[['fixture-photo',blob]]);}''',version)
  p.reload();p.wait_for_selector('#depositBtn');p.locator('[data-route="parent"]').click();p.locator('[data-parent-tab="storage"]').click();p.locator('#exportBackup').click()
  with p.expect_download() as dl:p.locator('#backupDownload').click()
  dl.value.save_as(ROOT/'tests/fixtures'/f'from-{version}.piggy.json');c.close();server.shutdown();print('exported',version,flush=True)
 b.close()
