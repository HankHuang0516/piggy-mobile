const checks=[];
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const check=(x,m)=>{if(!x)throw Error(m);checks.push(m);console.log("NATIVE PASS "+m)};
const until=async f=>{for(let i=0;i<100;i++){if(await f())return;await pause(50)}throw Error('Timed out '+f)};
const $=s=>document.querySelector(s);
const click=s=>{const e=$(s);if(!e)throw Error('Missing '+s);e.click()};
const fill=(s,v)=>{const e=$(s);e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))};
const closed=()=>until(()=>!$('#modal').open);
const close=()=>{if($('#modal').open)click('#closeModal')};
const nav=r=>{close();click(`[data-route="${r}"]`)};
const storage=()=>{nav('parent');click('[data-parent-tab="storage"]')};
const manage=()=>{nav('parent');click('[data-parent-tab="tasks"]')};
const state=()=>PiggyDB.get('app','state');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const inject=text=>{const e=$('#backupFile'),d=new DataTransfer();d.items.add(new File([text],'fixture.piggy.json',{type:'application/json'}));e.files=d.files;e.dispatchEvent(new Event('change',{bubbles:true}))};
const tasks=async()=>{nav('home');click('#tasksBtn');await until(()=>$('[data-do-task]'));await pause(30)};
const earn=async id=>{await tasks();click(`[data-do-task="${id}"]`);await until(()=>$('#taskConfirm'));click('#taskConfirm');await closed()};
await until(()=>$('#depositBtn'));
check(PiggyNative.native,'iOS native bridge active');check(location.origin==='capacitor://localhost','iOS bundled origin distinct from PWA');
for(const text of fixtures){
 const pkg=JSON.parse(text),before=await state();storage();inject(text);await until(()=>$('#cancelImport'));click('#cancelImport');check(same(await state(),before),pkg.appVersion+' cancel import unchanged');
 storage();inject(text);await until(()=>$('#confirmImport'));click('#confirmImport');await closed();const s=await state();check(same(s.piggies,pkg.data.piggies),pkg.appVersion+' exact ledger/tasks/stickers import');check(same(s.preferences.sound,pkg.data.preferences.sound),pkg.appVersion+' sound preferences preserved');check((await PiggyDB.allMedia())['fixture-photo'].size>0,pkg.appVersion+' photo bytes available');
 storage();const bad=JSON.parse(text);bad.data.piggies[0].name='checksum tamper';inject(JSON.stringify(bad));await pause(200);check(same(await state(),s),pkg.appVersion+' checksum corruption preserves ledger');
}
manage();click('#addTask');await until(()=>$('#taskName'));fill('#taskName','iOS 合成不限次');fill('#taskReward','20');click('#taskUnlimited');click('#saveTask');await closed();let s=await state();const id=s.piggies[0].tasks.find(t=>t.name==='iOS 合成不限次').id;
await tasks();click(`[data-do-task="${id}"]`);await until(()=>$('#taskConfirm'));click('#taskCancel');check(!(await state()).piggies[0].events.some(e=>e.taskId===id),'Cancel task gives no reward');
await tasks();click(`[data-do-task="${id}"]`);await until(()=>$('#taskConfirm'));const confirm=$('#taskConfirm');confirm.dispatchEvent(new MouseEvent('click',{bubbles:true}));confirm.dispatchEvent(new MouseEvent('click',{bubbles:true}));await closed();confirm.dispatchEvent(new MouseEvent('click',{bubbles:true}));await pause(100);check((await state()).piggies[0].events.filter(e=>e.taskId===id).length===1,'Double confirmation and replay award once');await earn(id);check((await state()).piggies[0].events.filter(e=>e.taskId===id).length===2,'New deliberate confirmation awards again');
for(const cycle of ['daily','weekly','monthly','custom']){
 manage();click(`[data-task-edit="${id}"]`);await until(()=>$('#taskUnlimited'));click(`[name="taskCycle"][value="${cycle}"]`);click('#taskUnlimited');click('#saveTask');await closed();await tasks();check($(`[data-do-task="${id}"]`).disabled,cycle+' limited after existing income');
 manage();click(`[data-task-edit="${id}"]`);await until(()=>$('#taskUnlimited'));click('#taskUnlimited');click('#saveTask');await closed();await tasks();check(!$(`[data-do-task="${id}"]`).disabled,cycle+' unlimited enabled');
}
await earn('legacy-daily');await tasks();check($('[data-do-task="legacy-daily"]').disabled,'Legacy daily task remains limited');
manage();click('#addTask');await until(()=>$('#taskName'));fill('#taskName','iOS 合成一次性');fill('#taskReward','3');click('#taskUnlimited');click('#taskOneTime');check($('#taskUnlimited').disabled&&!$('#taskUnlimited').checked,'One-time wins over unlimited');click('#saveTask');await closed();const once=(await state()).piggies[0].tasks.find(t=>t.name==='iOS 合成一次性').id;await earn(once);await tasks();check(!$(`[data-do-task="${once}"]`),'One-time completion archives');
const snapshot=await state();localStorage.setItem('native-test-expected',JSON.stringify(snapshot));storage();click('#exportBackup');await until(()=>$('#nativeSaveBackup'));check(!!$('#nativeSaveBackup'),'Native backup save action available');close();return {checks,state:snapshot};
