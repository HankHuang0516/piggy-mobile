const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const E=require('../web/engine-v5.js');
const src=fs.readFileSync(path.join(__dirname,'../web/app-v5.js'),'utf8');
// Run the real normalize() from the app, so the test breaks if import stops migrating.
const line=src.split('\n').find(l=>l.trim().startsWith('function normalize(raw)'));
const normalize=vm.runInNewContext(`(${line.trim()})`,{clone:x=>structuredClone(x),E,Sound:{normalizeSettings:v=>v||{}},Math,Number});
const task=(over={},rule={})=>({id:'t',name:'收書包',reward:5,oneTime:false,...over,recurrence:{type:'unlimited',mode:'interval',days:3,weekdays:[1,3,5],startDate:'2026-10-02',...rule}});
const state=(tasks,events=[])=>({schema:3,current:0,piggies:[{id:'p',name:'測試',age:6,createdAt:'2026-10-01',settlement:{type:'monthly',day:1},rateHistory:[{date:'2026-10-01',apr:5}],events,wishes:[],stickers:[],tasks}]});
const earn=(id,date)=>({id,date,type:'task',taskId:'t',amount:5,note:'完成任務：收書包',taskRule:{type:'unlimited',startDate:'2026-10-02'}});
test('website 5.2.2 unlimited task is rejected without migration and imports with it',()=>{
  const raw=state([task()]);assert.throws(()=>E.validateState(raw),/任務週期不正確/);
  const d=normalize(raw);assert.equal(E.validateState(d),true);
  assert.equal(d.piggies[0].tasks[0].unlimited,true);assert.equal(d.piggies[0].tasks[0].recurrence.type,'daily');assert.equal(d.piggies[0].tasks[0].recurrence.startDate,'2026-10-02');
});
test('stays claimable any number of times on the same day, not before its start date',()=>{
  const d=normalize(state([task()],[earn('e1','2026-12-31'),earn('e2','2026-12-31')])),p=d.piggies[0];
  assert.equal(E.validateState(d),true);
  assert.equal(E.taskStatus(p,p.tasks[0],'2026-12-31').ready,true);assert.equal(E.taskStatus(p,p.tasks[0],'2026-10-01').ready,false);
  assert.equal(E.replay(p,'2026-12-31').principal,10);assert.equal(p.events.length,2);
});
test('removed and one-off tasks keep their meaning',()=>{
  const d=normalize(state([task({archived:true}),task({id:'o',oneTime:true})])),[a,o]=d.piggies[0].tasks;
  assert.equal(E.validateState(d),true);assert.equal(a.archived,true);assert.equal(E.taskStatus(d.piggies[0],a,'2026-12-31').ready,false);
  assert.equal(o.unlimited,false);assert.equal(E.taskScheduleLabel(o),'一次性 · 完成後自動移除');
});
test('other tasks are untouched and genuinely unknown types still fail',()=>{
  const t=task({unlimited:false},{type:'weekly'}),before=structuredClone(t);
  assert.deepEqual(JSON.parse(JSON.stringify(normalize(state([t])).piggies[0].tasks[0])),before);
  assert.throws(()=>E.validateState(normalize(state([task({}, {type:'hourly'})]))),/任務週期不正確/);
});
