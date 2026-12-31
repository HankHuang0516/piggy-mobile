const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../web/engine-v5.js');
const pig=(over={})=>({id:'p',name:'測試',age:6,createdAt:'2026-10-01',settlement:{type:'monthly',day:1},rateHistory:[{date:'2026-10-01',apr:36.5}],events:[{id:'d',date:'2026-10-01',type:'deposit',amount:1000}],wishes:[],tasks:[],stickers:[],...over});
const near=(a,b,m)=>assert.ok(Math.abs(a-b)<=.011,`${m||''} ${a} vs ${b}`);
// 36.5% a year on 1000 is 1 a day. Settling on the 1st adds that day's 1 to the balance,
// so every later day earns 1.001; expected amounts are counted by hand from that.
test('first day of the month already shows the whole month',()=>{
  const f=E.monthlyInterestForecast(pig(),'2026-10-01');
  assert.equal(f.monthStart,'2026-10-01');assert.equal(f.monthEnd,'2026-10-31');assert.equal(f.remainingDays,30);near(f.estimatedInterest,1+30*1.001);
});
test('the estimate stays the same through the month when nothing changes; earned part catches up',()=>{
  const a=E.monthlyInterestForecast(pig(),'2026-10-10'),b=E.monthlyInterestForecast(pig(),'2026-10-31');
  near(a.estimatedInterest,b.estimatedInterest);assert.equal(b.remainingDays,0);near(b.earnedToDate,b.estimatedInterest);assert.ok(a.earnedToDate<b.earnedToDate);
});
test('last month\'s interest settled on the 1st is not counted again',()=>{
  const f=E.monthlyInterestForecast(pig(),'2026-11-15'); // 1000 + 31 settled on 11/1, 30 days
  near(f.estimatedInterest,1031*.001*30,'十一月');
});
test('mid-month deposit and withdrawal count from their own day; later ones are assumed not to happen',()=>{
  const p=pig();const base=E.monthlyInterestForecast(p,'2026-10-15').estimatedInterest;
  p.events.push({id:'x',date:'2026-10-16',type:'deposit',amount:1000});
  near(E.monthlyInterestForecast(p,'2026-10-15').estimatedInterest,base,'未來的存款不先算');
  const more=E.monthlyInterestForecast(p,'2026-10-16').estimatedInterest;near(more-base,16,'多的 1000 只算 16 天');
  p.events.push({id:'y',date:'2026-10-20',type:'withdraw',amount:1000});
  near(E.monthlyInterestForecast(p,'2026-10-20').estimatedInterest-base,4,'只多四天');
});
test('a rate change already set for later this month is included',()=>{
  const f=E.monthlyInterestForecast(pig({rateHistory:[{date:'2026-10-01',apr:36.5},{date:'2026-10-22',apr:73}]}),'2026-10-05');near(f.estimatedInterest,1+20*1.001+10*2.002);
});
test('no settlement this month still estimates the interest earned; it just waits as accrued',()=>{
  const f=E.monthlyInterestForecast(pig({settlement:{type:'yearly',month:1,day:1}}),'2026-10-10');near(f.estimatedInterest,31);near(f.monthEndAccrued,31);
});
test('withdrawing interest does not lower this month\'s interest',()=>{
  const p=pig(),a=E.monthlyInterestForecast(p,'2026-11-01').estimatedInterest;
  p.events.push({id:'i',date:'2026-11-01',type:'interest_withdraw',amount:31});const f=E.monthlyInterestForecast(p,'2026-11-01');
  assert.deepEqual(f.warnings,[]);near(f.estimatedInterest,30*1.001,'領走後仍以本金計');assert.ok(f.estimatedInterest<=a);
});
test('no money or 0% shows zero, not blank',()=>{
  assert.equal(E.monthlyInterestForecast(pig({events:[]}),'2026-10-10').estimatedInterest,0);
  assert.equal(E.monthlyInterestForecast(pig({rateHistory:[{date:'2026-10-01',apr:0}]}),'2026-10-10').estimatedInterest,0);
});
test('a ledger with warnings gives no number; it never edits the ledger',()=>{
  const p=pig();p.events.push({id:'w',date:'2026-10-03',type:'withdraw',amount:5000});const before=structuredClone(p);
  const f=E.monthlyInterestForecast(p,'2026-10-10');assert.equal(f.estimatedInterest,null);assert.ok(f.warnings.length);assert.deepEqual(p,before);
});
test('February in a leap year ends on the 29th',()=>assert.equal(E.monthlyInterestForecast(pig(),'2028-02-10').monthEnd,'2028-02-29'));
