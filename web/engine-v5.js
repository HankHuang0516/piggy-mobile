/* Piggy v5 — pure, deterministic ledger replay. No network, DOM or storage.
 * Compatibility: preserves v4's daily ordering and APR/365 rounding.
 * Cash transactions -> daily accrual -> settlement -> interest withdrawals.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PiggyEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DAY = 86400000;
  const TYPES = ['deposit', 'withdraw', 'task', 'interest_withdraw', 'adjustment'];
  function localToday(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function dayNumber(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error('日期格式不正確。');
    const [y,m,d] = s.split('-').map(Number), t = Date.UTC(y,m-1,d);
    if (new Date(t).toISOString().slice(0,10) !== s) throw Error('日期不存在。');
    return t/DAY;
  }
  const dateFromDay = n => new Date(n*DAY).toISOString().slice(0,10);
  const addDays = (s,n) => dateFromDay(dayNumber(s)+n);
  const round = n => Math.round(n*100)/100;
  function amount(s, zero=false) {
    const txt=String(s).trim();
    if (!/^\d+(?:\.\d{1,2})?$/.test(txt)) throw Error('請輸入金額，最多到小數點後兩位。');
    const n=Number(txt);
    if (!Number.isFinite(n) || n>100000000 || (zero?n<0:n<=0)) throw Error('金額必須大於 0，且不超過一億元。');
    return round(n);
  }
  function scheduleOf(p, ds) {
    let s = p.settlement || {type:'monthly',day:1};
    for (const r of [...(p.scheduleHistory||[])].sort((a,b)=>a.date.localeCompare(b.date))) {
      if(r.date<=ds) s=r.schedule; else break;
    }
    return s;
  }
  function isSettlement(p, ds) {
    if(ds<p.createdAt) return false;
    const d=new Date(dayNumber(ds)*DAY), s=scheduleOf(p,ds), n=d.getUTCDate();
    const target=Math.min(28,Math.max(1,Number(s.day||s.monthlyDay||s.yearDay||1)));
    switch(s.type) {
      case 'weekly': return d.getUTCDay()===Number(s.weekday??s.weeklyDay??0);
      case 'monthly': return n===target;
      case 'quarterly': return [0,3,6,9].includes(d.getUTCMonth())&&n===target;
      case 'yearly': return d.getUTCMonth()+1===Number(s.month??s.yearMonth??1)&&n===target;
      case 'custom': {
        const days=Number(s.days??s.customDays??30), delta=dayNumber(ds)-dayNumber(s.anchor||p.createdAt);
        return days>=1&&delta>0&&delta%days===0;
      }
      default: throw Error('不支援的結息週期。');
    }
  }
  function nextSettlement(p, from=localToday()) {
    for(let n=1;n<=3660;n++) { const d=addDays(from,n); if(isSettlement(p,d)) return d; }
    return null;
  }
  function lastSettlement(p, until=localToday()) {
    for(let n=0;n<=3660;n++) {const d=addDays(until,-n);if(d<p.createdAt) return null;if(isSettlement(p,d))return d;}
    return null;
  }
  function rateOn(p, date) {
    const list=[...p.rateHistory].sort((a,b)=>a.date.localeCompare(b.date));
    let rate=Number(list[0]?.apr||0);
    for(const r of list){if(r.date<=date)rate=Number(r.apr);else break;}
    return rate;
  }
  function replay(p, until=localToday()) {
    const start=dayNumber(p.createdAt), end=dayNumber(until);
    if(end-start>50000)throw Error('日期範圍過大，請檢查帳本日期。');
    const events=[...(p.events||[])].filter(e=>e.date<=until).sort((a,b)=>a.date.localeCompare(b.date)||(a.createdAt||0)-(b.createdAt||0));
    const grouped=new Map(), warnings=[], rows=[];
    for(const e of events) {
      if(e.date<p.createdAt)warnings.push({id:e.id,date:e.date,message:'交易日期早於存錢筒建立日，舊版不會將這笔交易計入餘額。'});
      if(!grouped.has(e.date))grouped.set(e.date,[]);grouped.get(e.date).push(e);
    }
    const rates=[...p.rateHistory].sort((a,b)=>a.date.localeCompare(b.date));
    let ri=0, apr=Number(rates[0]?.apr||0), principal=0,interest=0,accrued=0,lifetime=0, todayInterest=0, todayTaken=0;
    const synthetic=[];
    for(let n=start;n<=end;n++) {
      const date=dateFromDay(n);
      while(ri<rates.length&&rates[ri].date<=date){apr=Number(rates[ri].apr);ri++;}
      const dayEvents=grouped.get(date)||[];
      for(const e of dayEvents.filter(e=>e.type!=='interest_withdraw')) {
        let a=Math.max(0,Number(e.amount)||0), usedInterest=0, usedPrincipal=0;
        if(['deposit','task','adjustment'].includes(e.type)) principal+=a;
        else if(e.type==='withdraw') {
          if(a>principal+interest+0.000001) warnings.push({id:e.id,date,message:`${date} 的提款超過當時餘額。請先修正這筆提款。`});
          usedInterest=Math.min(interest,a);interest-=usedInterest;a-=usedInterest;
          usedPrincipal=Math.min(principal,a);principal=Math.max(0,principal-a);
        }
        rows.push({...e,usedInterest,usedPrincipal,balance:principal+interest,order:0});
      }
      accrued+=(principal+interest)*(apr/100)/365;
      let settled=0;
      if(isSettlement(p,date)&&accrued>0) {
        settled=round(accrued);interest+=settled;accrued=0;lifetime+=settled;
        const row={id:'s'+date,date,type:'interest_settlement',amount:settled,apr,synthetic:true,balance:principal+interest,order:1};
        synthetic.push(row);rows.push(row);
      }
      let taken=0;
      for(const e of dayEvents.filter(e=>e.type==='interest_withdraw')) {
        const a=Math.max(0,Number(e.amount)||0);
        if(a>interest+0.000001)warnings.push({id:e.id,date,message:`${date} 的利息提領超過當時剩餘利息。`});
        if(taken+a>settled+0.000001)warnings.push({id:e.id,date,message:`${date} 的利息提領超過當天結息額；請改成一般提款或修正金額。`});
        interest=Math.max(0,interest-a);taken+=a;
        rows.push({...e,balance:principal+interest,order:2});
      }
      if(date===until){todayInterest=settled;todayTaken=taken;}
    }
    return {principal,interest,accrued,total:principal+interest,lifetime,synthetic,
      todayInterest,todayTaken,availableInterest:Math.max(0,Math.min(interest,todayInterest-todayTaken)),warnings,
      ledger:rows.sort((a,b)=>b.date.localeCompare(a.date)||b.order-a.order||(b.createdAt||0)-(a.createdAt||0))};
  }
  // Read-only calendar-month estimate. Keep already configured future rates and
  // settlement changes, but assume no future deposits, withdrawals or rewards.
  function monthlyInterestForecast(p, asOf=localToday()) {
    dayNumber(asOf);
    const date=new Date(dayNumber(asOf)*DAY), y=date.getUTCFullYear(), m=date.getUTCMonth();
    const monthStart=dateFromDay(Date.UTC(y,m,1)/DAY);
    const monthEnd=dateFromDay(Date.UTC(y,m+1,0)/DAY);
    const assumed={...p,events:(p.events||[]).filter(e=>e.date<=asOf)};
    const before=replay(assumed,addDays(monthStart,-1));
    const current=replay(assumed,asOf), projected=replay(assumed,monthEnd);
    const warnings=[...current.warnings,...projected.warnings];
    // lifetime keeps withdrawn interest; accrued includes income awaiting settlement.
    // Subtract the carry-in so prior-month interest is not counted as this month's.
    const generated=s=>s.lifetime+s.accrued;
    return {asOf,monthStart,monthEnd,remainingDays:dayNumber(monthEnd)-dayNumber(asOf),
      estimatedInterest:warnings.length?null:round(Math.max(0,generated(projected)-generated(before))),
      earnedToDate:warnings.length?null:round(Math.max(0,generated(current)-generated(before))),
      monthEndAccrued:warnings.length?null:round(projected.accrued),warnings};
  }
  function validateSchedule(s) {
    if(!s||!['weekly','monthly','quarterly','yearly','custom'].includes(s.type))throw Error('結息週期不正確。');
    if(s.type==='weekly' && (!Number.isInteger(Number(s.weekday??s.weeklyDay??0))||Number(s.weekday??s.weeklyDay??0)<0||Number(s.weekday??s.weeklyDay??0)>6))throw Error('請選擇星期幾結息。');
    if(['monthly','quarterly','yearly'].includes(s.type)) {const d=Number(s.day??s.monthlyDay??s.yearDay??1);if(!Number.isInteger(d)||d<1||d>28)throw Error('結息日期請使用 1～28 號。');}
    if(s.type==='yearly'){const m=Number(s.month??s.yearMonth??1);if(!Number.isInteger(m)||m<1||m>12)throw Error('結息月份請使用 1～12 月。');}
    if(s.type==='custom'){const n=Number(s.days??s.customDays??30);if(!Number.isInteger(n)||n<1||n>365)throw Error('自訂週期請使用 1～365 天。');}
  }

  // Task cycles are local-calendar periods, NOT interest-settlement schedules.
  // Old tasks without recurrence remain daily. No cash is issued automatically.
  function taskRecurrence(t, fallback=localToday()) {
    const r=t.recurrence||{};
    return {type:r.type||'daily',mode:r.mode||'interval',days:r.days??3,
      weekdays:r.weekdays??[1,3,5],startDate:r.startDate||fallback,endDate:r.endDate||null};
  }
  function validateTask(t) {
    if(typeof t.id!=='string'||!t.id||typeof t.name!=='string'||!t.name.trim()||t.name.length>120||
       !Number.isFinite(Number(t.reward))||t.reward<0||t.reward>100000000)throw Error('任務名稱或獎勵格式不正確。');
    if(t.oneTime!=null&&typeof t.oneTime!=='boolean')throw Error('一次性任務設定不正確。');
    if(t.unlimited!=null&&typeof t.unlimited!=='boolean')throw Error('不限完成次數設定不正確。');
    if(t.recurrence!=null){
      const r=taskRecurrence(t);
      if(!['daily','weekly','monthly','custom'].includes(r.type))throw Error('任務週期不正確。');
      dayNumber(r.startDate);
      if(r.endDate!=null){
        try{dayNumber(r.endDate);}catch{throw Error('結束日期格式不正確，請重新選擇日期。');}
        if(r.endDate<r.startDate)throw Error('結束日期不能早於開始日期。');
      }
      if(r.type==='custom'){
        if(!['interval','weekdays'].includes(r.mode))throw Error('客製化任務週期不正確。');
        if(r.mode==='interval'&&(!Number.isInteger(Number(r.days))||r.days<1||r.days>365))throw Error('請設定每 1～365 天一次。');
        if(r.mode==='weekdays'&&(!Array.isArray(r.weekdays)||!r.weekdays.length||r.weekdays.length>7||
          new Set(r.weekdays).size!==r.weekdays.length||r.weekdays.some(v=>!Number.isInteger(v)||v<0||v>6)))throw Error('請至少選擇一個星期，且不要重複。');
      }
    }
    return true;
  }
  function taskScheduleLabel(t) {
    if(t.oneTime)return '一次性 · 完成後自動移除';
    const r=taskRecurrence(t);
    if(t.unlimited===true){
      if(r.type==='custom'&&r.mode==='weekdays')return '每週'+[1,2,3,4,5,6,0].filter(d=>r.weekdays.includes(d)).map(d=>'日一二三四五六'[d]).join('、')+' · 指定日不限次數';
      return '不限完成次數 · 開始日起可重複完成';
    }
    if(r.type==='daily')return '每日一次';
    if(r.type==='weekly')return '每週一次 · 週一重置';
    if(r.type==='monthly')return '每月一次 · 1 日重置';
    if(r.mode==='weekdays')return '每週'+[1,2,3,4,5,6,0].filter(d=>r.weekdays.includes(d)).map(d=>'日一二三四五六'[d]).join('、')+' · 指定日各一次';
    return `每 ${r.days} 天一次`;
  }
  function taskWindow(t, date=localToday(), fallback=date) {
    const r=taskRecurrence(t,fallback),day=dayNumber(date),anchor=dayNumber(r.startDate);
    const firstWeekday=(from)=>{for(let n=0;n<8;n++){const d=from+n;if(r.weekdays.includes(new Date(d*DAY).getUTCDay()))return dateFromDay(d);}return null;};
    if(r.endDate&&day>dayNumber(r.endDate))return {eligible:false,ended:true,endDate:r.endDate,start:r.startDate,end:null,next:null,unit:'已結束',key:null};
    if(day<anchor)return {eligible:false,start:r.startDate,end:null,next:r.type==='custom'&&r.mode==='weekdays'&&!t.oneTime?firstWeekday(anchor):r.startDate,unit:'尚未開始',key:null};
    if(t.oneTime)return {eligible:true,start:r.startDate,end:null,next:null,unit:'一次性',key:'once'};
    if(r.type==='daily')return {eligible:true,start:date,end:date,next:addDays(date,1),unit:'今天',key:date};
    if(r.type==='weekly'){
      const start=day-(new Date(day*DAY).getUTCDay()+6)%7;
      return {eligible:true,start:dateFromDay(start),end:dateFromDay(start+6),next:dateFromDay(start+7),unit:'本週',key:'w'+start};
    }
    if(r.type==='monthly'){
      const d=new Date(day*DAY),y=d.getUTCFullYear(),m=d.getUTCMonth(),start=Date.UTC(y,m,1)/DAY,next=Date.UTC(y,m+1,1)/DAY;
      return {eligible:true,start:dateFromDay(start),end:dateFromDay(next-1),next:dateFromDay(next),unit:'本月',key:'m'+date.slice(0,7)};
    }
    if(r.mode==='weekdays')return {eligible:r.weekdays.includes(new Date(day*DAY).getUTCDay()),start:date,end:date,next:firstWeekday(day+1),unit:'今天',key:date};
    const days=Number(r.days),start=anchor+Math.floor((day-anchor)/days)*days;
    return {eligible:true,start:dateFromDay(start),end:dateFromDay(start+days-1),next:dateFromDay(start+days),unit:'本期',key:'c'+start};
  }
  function taskStatus(p,t,date=localToday()) {
    const w=taskWindow(t,date,p.createdAt),events=(p.events||[]).filter(e=>e.type==='task'&&e.taskId===t.id);
    const done=t.oneTime?events.length>0:t.unlimited===true?false:events.some(e=>e.date>=w.start&&e.date<=(w.end||date));
    const hidden=Boolean((t.archived&&t.archiveReason!=='completed')||(t.oneTime&&done));
    const r=taskRecurrence(t,p.createdAt);
    const next=w.next&&r.endDate&&w.next>r.endDate?null:w.next;
    return {...w,next,endDate:r.endDate,ended:Boolean(w.ended),done,hidden,ready:!hidden&&w.eligible&&!done,label:taskScheduleLabel(t)};
  }
  function migrateWebTasks(p) {
    // Website 5.2.2 stores "unlimited" as a recurrence type; the app keeps it as a
    // separate switch. Daily + unlimited behaves the same: claimable from startDate,
    // any number of times. One-off tasks stay one-off.
    for(const t of p.tasks||[]){
      if(t?.recurrence?.type!=='unlimited')continue;
      t.recurrence={...t.recurrence,type:'daily'};
      t.unlimited=t.oneTime!==true;
    }
  }
  function syncTaskArchives(p) {
    // Keep the task definition and ledger for backup/audit; hide completed one-offs.
    // Removing its income from the ledger brings an automatically-removed task back.
    for(const t of p.tasks||[]){
      const completed=(p.events||[]).find(e=>e.type==='task'&&e.taskId===t.id);
      if(t.oneTime&&completed){
        if(!t.archived||t.archiveReason==='completed'){t.archived=true;t.archiveReason='completed';t.completedEventId=completed.id;}
      }else if(t.archiveReason==='completed'){
        t.archived=false;delete t.archiveReason;delete t.completedEventId;
      }
    }
  }

  function validateState(state) {
    if(!state || !Array.isArray(state.piggies)||!state.piggies.length||state.piggies.length>100)throw Error('備份的存錢筒資料不完整。');
    const ids=new Set();
    for(const p of state.piggies) {
      if(typeof p.id!=='string'||!p.id||ids.has(p.id))throw Error('存錢筒 ID 重複或遺失。');ids.add(p.id);
      if(typeof p.name!=='string'||!p.name.trim()||p.name.length>120)throw Error('存錢筒名稱不正確。');
      if(!Number.isFinite(Number(p.age))||p.age<0||p.age>120)throw Error('年齡不正確。');
      dayNumber(p.createdAt); validateSchedule(p.settlement);
      if(!Array.isArray(p.rateHistory)||!p.rateHistory.length)throw Error('缺少年利率歷史。');
      for(const r of p.rateHistory){dayNumber(r.date);if(!Number.isFinite(Number(r.apr))||r.apr<0||r.apr>10000)throw Error('年利率不正確。');}
      for(const s of p.scheduleHistory||[]){dayNumber(s.date);validateSchedule(s.schedule);}
      if(!Array.isArray(p.events)||p.events.length>50000)throw Error('交易數量或格式不正確。');
      const eids=new Set();
      for(const e of p.events) {
        if(typeof e.id!=='string'||eids.has(e.id)||!TYPES.includes(e.type))throw Error('交易 ID 或類型不正確。');eids.add(e.id);
        dayNumber(e.date);if(!Number.isFinite(Number(e.amount))||e.amount<0||e.amount>100000000)throw Error('交易金額不正確。');
        if(e.note!=null&&typeof e.note!=='string')throw Error('記事格式不正確。');
      }
      for(const w of p.wishes||[]){if(typeof w.name!=='string'||!Number.isFinite(Number(w.target))||w.target<=0)throw Error('願望格式不正確。');}
      const taskIds=new Set();for(const t of p.tasks||[]){validateTask(t);if(taskIds.has(t.id))throw Error('任務 ID 重複。');taskIds.add(t.id);}
      for(const s of p.stickers||[]){if(!['x','y','scale','rot'].every(k=>Number.isFinite(Number(s[k])))||s.scale<=0||s.scale>20)throw Error('貼紙的位置或大小格式不正確。');}
    }
    return true;
  }
  function scheduleLabel(s) {
    switch(s.type){
      case 'weekly':return `每週${'日一二三四五六'[Number(s.weekday??s.weeklyDay??0)]}結息`;
      case 'monthly':return `每月 ${s.day??s.monthlyDay??1} 日結息`;
      case 'quarterly':return `每季首月 ${s.day??s.monthlyDay??1} 日結息`;
      case 'yearly':return `每年 ${s.month??s.yearMonth??1}/${s.day??s.yearDay??1} 結息`;
      case 'custom':return `每 ${s.days??s.customDays??30} 天結息`;
    }
  }
  return {DAY,TYPES,localToday,dayNumber,dateFromDay,addDays,round,amount,scheduleOf,isSettlement,nextSettlement,lastSettlement,rateOn,replay,monthlyInterestForecast,validateSchedule,validateState,scheduleLabel,taskRecurrence,validateTask,migrateWebTasks,taskScheduleLabel,taskWindow,taskStatus,syncTaskArchives};
});
