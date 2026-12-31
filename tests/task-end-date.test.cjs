const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../web/engine-v5.js'),B=require('../web/backup-v5.js');
const bank=()=>({id:'p',name:'測試',age:6,createdAt:'2026-01-01',settlement:{type:'monthly',day:1},rateHistory:[{date:'2026-01-01',apr:0}],events:[],tasks:[],stickers:[],wishes:[]});
const mk=(recurrence,extra={})=>({id:'t',name:'整理書櫃',reward:20,recurrence:{startDate:'2026-01-05',endDate:'2026-01-07',...recurrence},...extra});
// 2026-01-05 Mon, 01-07 Wed (end), 01-08 Thu (expired)
const cases=[
 ['daily',{type:'daily'}],['weekly',{type:'weekly'}],['monthly',{type:'monthly'}],
 ['custom interval',{type:'custom',mode:'interval',days:3}],
 ['custom weekdays',{type:'custom',mode:'weekdays',weekdays:[1,3]}],
 ['oneTime',{type:'daily'},{oneTime:true}],
 ['unlimited',{type:'daily'},{unlimited:true}],
];
for(const [name,rec,extra] of cases){
 test(name+': end date completable, next day ended ready=false next=null',()=>{
  const p=bank(),t=mk(rec,extra);p.tasks=[t];
  const onEnd=E.taskStatus(p,t,'2026-01-07');
  assert.equal(onEnd.ready,true,name+' on end');assert.equal(onEnd.ended,false);
  const after=E.taskStatus(p,t,'2026-01-08');
  assert.equal(after.ready,false);assert.equal(after.next,null);assert.equal(after.ended,true);assert.equal(after.unit,'已結束');assert.equal(after.hidden,false);
 });
}
test('no end date behaves as before; legacy task without recurrence works',()=>{
 const p=bank(),t=mk({type:'daily'});delete t.recurrence.endDate;
 assert.equal(E.taskStatus(p,t,'2027-01-01').ready,true);
 const old={id:'old',name:'舊任務',reward:4};
 assert.equal(E.validateTask(old),true);assert.equal(E.taskStatus(p,old,'2026-01-08').ready,true);
});
test('start equals end is legal, only that day',()=>{
 const p=bank(),t=mk({type:'daily',startDate:'2026-01-07',endDate:'2026-01-07'});
 assert.equal(E.validateTask(t),true);
 assert.equal(E.taskStatus(p,t,'2026-01-06').ready,false);
 assert.equal(E.taskStatus(p,t,'2026-01-07').ready,true);
 assert.equal(E.taskStatus(p,t,'2026-01-08').ended,true);
});
test('end before start and bad format rejected',()=>{
 assert.throws(()=>E.validateTask(mk({type:'daily',endDate:'2026-01-04'})),/不能早於開始日期/);
 for(const v of ['2026-02-30','2026/01/07','x',20260107])assert.throws(()=>E.validateTask(mk({type:'daily',endDate:v})),/結束日期格式不正確/);
});
test('done on end date: next capped to null, history reward untouched after expiry',()=>{
 const p=bank(),t=mk({type:'daily'});p.tasks=[t];
 p.events.push({id:'e1',type:'task',taskId:'t',date:'2026-01-07',amount:20});
 const st=E.taskStatus(p,t,'2026-01-07');assert.equal(st.done,true);assert.equal(st.next,null);
 assert.equal(E.replay(p,'2026-01-20').total,20);
 assert.equal(p.events.length,1);
});
test('backup round trip keeps endDate; old backup without it imports',()=>{
 const p=bank();p.tasks=[mk({type:'weekly'}),{id:'old',name:'舊任務',reward:4}];
 const data={schema:3,piggies:[p]};
 const pkg=B.parse(JSON.stringify({format:'piggy-backup',version:3,data,media:{}}));
 E.validateState(pkg.data);assert.deepEqual(pkg.data,data);
 assert.equal(pkg.data.piggies[0].tasks[0].recurrence.endDate,'2026-01-07');
 const bad=bank();bad.tasks=[mk({type:'daily',endDate:'2026-01-01'})];
 assert.throws(()=>E.validateState({piggies:[bad]}),/不能早於開始日期/);
});
test('cross-midnight uses local calendar date',()=>{
 assert.equal(E.localToday(new Date(2026,0,7,23,59)),'2026-01-07');
 assert.equal(E.localToday(new Date(2026,0,8,0,1)),'2026-01-08');
});
