/* 錢錢長大了 v5.3.3 — local-only PWA, no analytics or network APIs. */
(function(){
 'use strict';
 const E=globalThis.PiggyEngine, DB=globalThis.PiggyDB, B=globalThis.PiggyBackup;
 const native=globalThis.PiggyNative?.native===true;
 const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
 // Sound is optional: a missing/unsupported sound module must not stop bookkeeping.
 const Sound=globalThis.PiggySound||{
   normalizeSettings(raw){const v=typeof raw?.volume==='number'&&Number.isFinite(raw.volume)?raw.volume:.3;return {enabled:raw?.enabled===true,volume:Math.min(1,Math.max(0,v))};},
   createController(){return {configure(){},prepare(){return null;},complete:async()=>({played:false,reason:'unavailable'}),preview:async()=>({played:false,reason:'unavailable'}),stop(){},supported:()=>false};}
 };
 const sound=Sound.createController();
 const soundSettings=()=>Sound.normalizeSettings(data?.preferences?.sound);
 // Deliberately not awaited by a successful cash flow: audio errors are separate.
 function playFeedback(ticket,eventKey){try{Promise.resolve(sound.complete(ticket,eventKey)).catch(()=>{});}catch{}}

 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const clone=x=>structuredClone(x), uid=p=>p+(crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2));
 const today=()=>E.localToday();
 const num=n=>Number(n||0).toLocaleString('zh-TW',{minimumFractionDigits:0,maximumFractionDigits:2});
 const money=n=>'NT$ '+num(n);
 const fullDate=d=>d?d.replaceAll('-',' / '):'尚未設定';
 const shortDate=d=>d?`${Number(d.slice(5,7))} 月 ${Number(d.slice(8,10))} 日`:'—';
 const amountHTML=n=>{const [whole,cents]=E.round(n).toFixed(2).split('.');return `<span class="currency">NT$</span>${Number(whole).toLocaleString('zh-TW')}${cents!=='00'?`<span class="cents">.${cents}</span>`:''}`;};
 const PATHS={
  speaker:'M4 9h4l5-4v14l-5-4H4V9ZM17 8a6 6 0 0 1 0 8M20 5a10 10 0 0 1 0 14',
  play:'m9 5 11 7-11 7V5Z',
  home:'M3 10 12 3l9 7M5 9v12h5v-7h4v7h5V9',
  book:'M4 3h13a3 3 0 0 1 3 3v15H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3M7 3v18M11 8h5M11 12h5',
  target:'M12 9a3 3 0 1 0 3 3M12 5a7 7 0 1 0 7 7M12 1a11 11 0 1 0 11 11M12 12l8-8M17 2v5h5',
  settings:'m9 3-.7 2-2 .8-2.1-.3-2 3.5 1.4 1.7v2.4L2.2 15l2 3.5 2.1-.3 2 .8.7 2h4l.7-2 2-.8 2.1.3 2-3.5-1.4-1.6v-2.5l1.4-1.7-2-3.5-2.1.3-2-.8L13 3ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  plus:'M12 5v14M5 12h14',minus:'M5 12h14',left:'m14 6-6 6 6 6',right:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',close:'m6 6 12 12M18 6 6 18',
  leaf:'M12 21V10M12 15C3 15 3 8 3 5c6 0 9 3 9 10ZM12 11C12 4 17 2 22 2c0 5-3 9-10 9Z',
  shield:'m12 2 8 3v6c0 6-8 11-8 11S4 17 4 11V5l8-3Zm-4 10 3 3 5-6',
  photo:'M4 3h16v18H4ZM4 16l5-5 4 4 3-3 4 4M14 7h.01',
  camera:'M8 5 9 3h6l1 2h5v15H3V5h5Zm4 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  sparkle:'m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z',
  task:'M8 4V2h8v2h4v18H4V4h4Zm0 0v4h8V4M8 15l3 3 6-7',
  gift:'M3 8h18v5H3ZM5 13v8h14v-8M12 8v13M12 8C3 8 4 1 8 2c3 0 4 6 4 6Zm0 0c9 0 8-7 4-6-3 0-4 6-4 6Z',
  info:'M12 7h.01M12 11v6M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20',
  arrow:'M4 12h16m-6-6 6 6-6 6',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',upload:'M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5',
  check:'m5 12 4 4L19 6',calendar:'M3 5h18v16H3ZM7 2v6M17 2v6M3 10h18',
  clock:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M12 6v6l4 2',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
  rotate:'M20 9a8 8 0 1 0 0 6M20 3v6h-6',layers:'m12 2 10 6-10 6L2 8l10-6ZM2 12l10 6 10-6M2 16l10 6 10-6',
  zoomIn:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 7 7M10 6v8M6 10h8',zoomOut:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 7 7M6 10h8',
  wifi:'M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8 16a6 6 0 0 1 8 0M12 20h.01',heart:'M12 21S2 14 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 6-10 13-10 13Z'
 };
 const icon=(name,cls='')=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PATHS[name]||PATHS.sparkle}"/></svg>`;
 const STYLES=[{id:'pink',asset:'pink',name:'草莓小豬'},{id:'blue',asset:'blue',name:'天空小豬'},{id:'mint',asset:'mint',name:'薄荷小豬'},{id:'gold',asset:'gold',name:'金幣小豬'},{id:'purple',asset:'unicorn',name:'獨角獸'},{id:'robot',asset:'robot',name:'機器人'},{id:'shiba',asset:'shiba',name:'柴犬'},{id:'night',asset:'dino',name:'小恐龍'}];
 const ALIASES={unicorn:'purple',dino:'night',gray:'robot',red:'shiba',wood:'gold',cream:'pink',lilac:'purple',cyan:'blue'};
 const styleInfo=s=>STYLES.find(x=>x.id===(ALIASES[s]||s))||STYLES[0];
 const image=s=>'assets/'+styleInfo(s).asset+'.webp';
 const label=e=>({deposit:'存入一筆錢',withdraw:'拿出一筆錢',task:'完成任務',interest_withdraw:'提領利息',interest_settlement:'利息入帳',adjustment:'帳務調整'}[e.type]||'記錄');
 const eventIcon=e=>({deposit:'plus',withdraw:'minus',task:'task',interest_withdraw:'download',interest_settlement:'leaf',adjustment:'book'}[e.type]||'book');
 let data=null,route='home',parentTab='bank',pageDirty=false,busy=false,renderId=0,editor=null,closeGuard=null,installPrompt=null,swRegistration=null,updateRequested=false,offlineReady=false,channel=null;
 const mediaURLs=new Map();
 function current(){return data.piggies[data.current];}
 function ageCopy(p){if(p.age<=7)return '交給爸媽保管，讓錢錢慢慢長大。';if(p.age<=12)return '利息留下來，也能一起賺下一次利息。';return '讓時間與複利，幫每一筆存款長大。';}
 function seed(){return {schema:3,current:0,lastBackupAt:null,preferences:{sound:Sound.normalizeSettings()},piggies:[{id:uid('p'),name:'我的第一個存錢筒',age:6,createdAt:today(),style:'pink',settlement:{type:'monthly',day:1},rateHistory:[{id:uid('r'),date:today(),apr:5}],events:[],wishes:[],tasks:[],stickers:[]}]};}
 function normalize(raw){const d=clone(raw);d.preferences={...(d.preferences&&typeof d.preferences==='object'?d.preferences:{}),sound:Sound.normalizeSettings(d.preferences?.sound)};for(const p of d.piggies||[]){p.events||=[];p.wishes||=[];p.tasks||=[];p.stickers||=[];p.style||='pink';E.migrateWebTasks(p);E.syncTaskArchives(p);}d.current=Math.max(0,Math.min(Number(d.current)||0,(d.piggies?.length||1)-1));return d;}
 function toast(text){const el=$('#toast');el.textContent=text;el.hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.hidden=true,4200);}
 function errorMessage(err){console.error(err);const msg=err?.name==='QuotaExceededError'?'裝置的網站儲存空間不足，這次變更沒有儲存。請先匯出備份。':String(err?.message||err||'操作失敗，原始帳本未刪除。');const el=$('#modalError');if($('#modal').open&&el){el.textContent=msg;el.hidden=false;el.scrollIntoView({block:'nearest'});}else toast(msg);}
 function on(id,fn,{feedback=null}={}){const el=document.getElementById(id);if(el)el.addEventListener('click',e=>{
   e.preventDefault();let ticket=null;
   // Keep AudioContext creation/resume inside the actual user gesture.
   if(feedback)try{ticket=sound.prepare(feedback);}catch{}
   Promise.resolve().then(()=>fn(e,ticket)).catch(errorMessage);
 });}
 function renderNav(){const items=[['home','home','存錢筒'],['ledger','book','日記'],['wishes','target','願望'],['parent','settings','家長']];$('#tabbar').innerHTML=items.map(([r,i,n])=>`<button data-route="${r}" ${route===r?'aria-current="page"':''}>${icon(i)}<span>${n}</span></button>`).join('');$$('[data-route]').forEach(b=>b.onclick=()=>navigate(b.dataset.route));}
 /* 返回＝回到上一步：換分頁、換家長小分頁、打開視窗各記一筆。返回時視窗先關、再回上一個分頁和原來的位置，第一頁才離開。
    spare：目前這一筆的視窗已經用按鈕關掉，返回時直接跳過，不用多按一次。 */
 let spare=false;
 const here=(extra={})=>({piggy:true,route,parentTab,...extra});
 function record(extra={}){
   if(spare){spare=false;history.replaceState(here({...extra,from:history.state?.from}),'');return;}
   const from=history.state?.route;history.replaceState({...history.state,y:window.scrollY},'');history.pushState(here({...extra,from}),'');
 }
 function navigate(r){if(!data)return;if($('#modal').open){requestClose();return;}if(pageDirty&&!confirm('設定還沒儲存，要放棄這次變更嗎？'))return;pageDirty=false;
   const seen=history.state;route=r;if(seen?.route!==r||(r==='parent'&&seen.parentTab!==parentTab))record();
   render();window.scrollTo({top:0,behavior:'instant'});}
 /* 第一頁再返回就離開：網頁由瀏覽器處理，App 收到背景（資料留在原處）。 */
 function stepBack(){if(globalThis.PiggyNative?.native&&!$('#modal').open&&history.state?.from===undefined)window.dispatchEvent(new Event('piggy-exit'));else history.back();}
 window.addEventListener('popstate',async e=>{
   if(!data)return;const st=e.state;
   if(!st?.piggy){history.replaceState(here(),'');return;}
   if($('#modal').open){requestClose();if($('#modal').open)history.pushState(here({modal:true,from:st.route}),'');return;}
   if(spare){spare=false;stepBack();return;}
   if(pageDirty&&!confirm('設定還沒儲存，要放棄這次變更嗎？')){history.pushState(here({from:st.route}),'');return;}
   pageDirty=false;route=st.route;parentTab=st.parentTab;spare=Boolean(st.modal||st.spare);
   await render();window.scrollTo({top:st.y||0,behavior:'instant'});
 });
 function errorBox(){return '<div id="modalError" class="inline-error" role="alert" hidden></div>';}
 function modal(title,html,{guard=null}={}){$('#modalTitle').textContent=title;$('#modalBody').innerHTML=html+errorBox();$('#modalBody').scrollTop=0;closeGuard=guard;if(!$('#modal').open){record({modal:true});$('#modal').showModal();}$('#modal').scrollTop=0;}
 function closeModal(){if($('#modal').open&&history.state?.modal){spare=true;history.replaceState(here({spare:true,from:history.state.from}),'');}closeGuard=null;editor=null;$('#modal').close();$('#modalBody').innerHTML='';}
 function requestClose(){if(closeGuard&&!closeGuard())return;closeModal();}
 on('closeModal',requestClose);$('#modal').addEventListener('cancel',e=>{e.preventDefault();requestClose();});$('#modal').addEventListener('click',e=>{if(e.target===$('#modal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)requestClose();}});
 on('settingsBtn',()=>{parentTab='bank';navigate('parent');});$('.brand').addEventListener('click',e=>{e.preventDefault();navigate('home');});
 async function mutation(fn,{media=[],check=false,replace=false}={}){
   if(busy)throw Error('正在儲存上一筆，請勿重複操作。');
   busy=true;
   try{
     const draft=clone(data), rev=Number(data._revision||0);const replacement=fn(draft);const next=replacement||draft;
     for(const p of next.piggies)E.syncTaskArchives(p);
     E.validateState(next);
     if(check){for(const p of next.piggies){const result=E.replay(p);if(result.warnings.length)throw Error(result.warnings[0].message);}}
     await DB.commit(next,rev,media,replace);data=next;pageDirty=false;channel?.postMessage({revision:data._revision});await render();
   }finally{busy=false;}
 }
 async function mediaURL(id){if(mediaURLs.has(id))return mediaURLs.get(id);const blob=await DB.get('media',id);if(!(blob instanceof Blob))return null;const url=URL.createObjectURL(blob);mediaURLs.set(id,url);return url;}
 async function hydrateImages(scope,token){for(const img of scope.querySelectorAll('img[data-media]')){try{const url=await mediaURL(img.dataset.media);if(token!==renderId&&!img.closest('#modal'))return;if(url&&img.isConnected)img.src=url;else img.alt='原照片目前無法讀取，請保留備份。';}catch{img.alt='照片讀取失敗';}}}
 function normalizedSticker(s){return {...s,x:s.unit==='ratio'?s.x:s.x/300,y:s.unit==='ratio'?s.y:s.y/205,unit:'ratio',scale:Number(s.scale)||1,rot:Number(s.rot)||0,z:Number(s.z)||0};}
 function stickerHTML(s,selected=false){return `<img class="sticker ${selected?'selected':''}" data-media="${esc(s.mediaId)}" data-sticker="${esc(s.id)}" alt="照片貼紙" draggable="false" style="left:${s.x*100}%;top:${s.y*100}%;transform:scale(${s.scale}) rotate(${s.rot}deg);z-index:${Math.round(s.z||0)};border-radius:${s.shape==='circle'?'50%':'16%'}">`;}
 function heading(title,desc,action=''){return `<div class="page-heading"><div><h2>${title}</h2><p>${desc}</p></div>${action}</div>`;}
 function empty(title,desc,btn=''){return `<section class="card empty"><img src="${image(current().style)}" alt="" width="130" height="130"><h3>${title}</h3><p>${desc}</p>${btn}</section>`;}
 function switcher(){const p=current();return `<section class="bank-switcher"><button class="bank-current" id="chooseBank" aria-label="切換存錢筒"><img src="${image(p.style)}" alt=""><span><strong>${esc(p.name)}</strong><small>${data.current+1} / ${data.piggies.length} 個存錢筒 · ${ageCopy(p)}</small></span>${icon('down')}</button>${data.piggies.length>1?`<div class="bank-arrows"><button class="icon-btn" id="previousBank" aria-label="上一個存錢筒">${icon('left')}</button><button class="icon-btn" id="nextBank" aria-label="下一個存錢筒">${icon('right')}</button></div>`:''}</section>`;}
 function bindSwitcher(){on('chooseBank',bankChooser);on('previousBank',()=>switchBank((data.current-1+data.piggies.length)%data.piggies.length));on('nextBank',()=>switchBank((data.current+1)%data.piggies.length));}
 async function switchBank(i){await mutation(d=>{d.current=i;});closeModal();}
 function bankChooser(){if(pageDirty&&!confirm('設定還沒儲存，要放棄這次變更嗎？'))return;pageDirty=false;modal('選一個存錢筒',`<p>不同孩子、不同計畫，都可以有自己的存錢筒。</p><div class="bank-list">${data.piggies.map((p,i)=>`<button class="bank-select ${i===data.current?'selected':''}" data-bank="${i}"><img src="${image(p.style)}" alt=""><div><b>${esc(p.name)}</b><small>${money(E.replay(p).total)} · ${esc(styleInfo(p.style).name)}</small></div>${i===data.current?icon('check'):icon('right')}</button>`).join('')}</div><button id="newFromChooser" class="btn outline full" style="margin-top:16px">${icon('plus')}新增存錢筒</button>`);$$('[data-bank]').forEach(b=>b.onclick=()=>switchBank(+b.dataset.bank).catch(errorMessage));on('newFromChooser',newBank);}
 async function render(){if(!data)return;try{sound.configure(soundSettings());}catch{}const token=++renderId;renderNav();const p=current(),st=E.replay(p);if(route==='home')renderHome(p,st);else if(route==='ledger')renderLedger(p,st);else if(route==='wishes')renderWishes(p,st);else if(route==='tasks')renderTasks(p);else renderParent(p,st);hydrateImages($('#page'),token);if(st.warnings.length){$('#globalNotice').hidden=false;$('#globalNotice').textContent='舊帳本需要核對：'+st.warnings[0].message+' 原始紀錄已保留。';}else{$('#globalNotice').hidden=true;}updateConnection();}
 function renderHome(p,st){
   const forecast=E.monthlyInterestForecast(p),next=E.nextSettlement(p),w=p.wishes[0],pct=w?Math.min(100,st.total/w.target*100):0,remain=w?Math.max(0,w.target-st.total):0;
   $('#page').innerHTML=`${switcher()}<div class="home-layout"><div class="home-primary"><section class="card hero-card">
    <div class="hero-top"><div class="label">我的存錢筒共有</div><div class="balance-number" id="balance">${amountHTML(st.total)}</div><button class="balance-explainer" id="balanceHelp">自己存的錢 ＋ 留下的利息 ${icon('info')}</button></div>
    <div class="hero-stage"><div class="stage-bubble">${p.events.length?'小小的累積<br>也值得開心。':'從第一枚<br>硬幣開始吧。'}</div><span class="stage-spark">✧</span><span class="stage-spark second">✦</span><img class="mascot" id="heroMascot" src="${image(p.style)}" alt="${esc(styleInfo(p.style).name)}存錢筒"><button class="stage-button" id="coinSlot" aria-label="點存錢筒，記錄一筆存款"></button><div class="sticker-canvas display-stickers">${p.stickers.map(s=>stickerHTML(normalizedSticker(s))).join('')}</div></div>
    <button class="decorate-mini" id="decorateBtn">${icon('photo')}裝飾我的存錢筒</button>
    <div class="money-split"><div><div class="split-label"><i class="split-dot"></i>自己存的錢（剩餘本金）</div><strong id="principal">${money(st.principal)}</strong></div><div><div class="split-label"><i class="split-dot green"></i>留下的利息（已入帳）</div><strong id="interest">${money(st.interest)}</strong></div></div>
    <div class="actions"><button class="btn primary" id="depositBtn">${icon('plus')}存錢</button><button class="btn" id="withdrawBtn">${icon('minus')}拿錢</button></div></section></div>
    <div class="home-secondary"><section class="card card-pad interest-card"><div class="card-title"><div class="title-with-icon"><span class="tile-icon green">${icon('leaf')}</span><h3>錢錢正在長大</h3></div><span class="pill green">本期累積中</span></div><div class="interest-value" id="pending">${amountHTML(st.accrued)}</div><p class="interest-detail">這是還沒入帳的利息，<strong>不包含在上面的總額裡。</strong></p><div class="interest-timeline"><div><span>下一次利息入帳</span><b>${shortDate(next)}</b></div><button class="text-btn" id="interestHelp">年利率 ${num(E.rateOn(p,today()))}%<br><small>怎麼計算 ${icon('right')}</small></button></div>
    <div class="interest-forecast" aria-labelledby="monthlyForecastTitle"><div class="forecast-heading"><b id="monthlyForecastTitle">本月預估利息</b><span>${shortDate(forecast.monthStart)}～${Number(forecast.monthEnd.slice(8))} 日</span></div><div class="monthly-forecast-value" id="monthlyInterestForecast">${forecast.estimatedInterest===null?'待核對帳本':money(forecast.estimatedInterest)}</div><p class="forecast-assumption">${forecast.estimatedInterest===null?'請先核對舊帳本的警示，再查看利息預估。':'假設月底前不再存提款或領取任務獎勵，依已設定的利率與結息規則試算。'}</p><p class="forecast-note">本月已產生的利息也包含在內，實際入帳依結息日。</p></div>
    ${st.todayInterest>0?`<div class="notice success"><b>今天利息已入帳 ${money(st.todayInterest)}</b><br>今天已提領 ${money(st.todayTaken)}，還可領 ${money(st.availableInterest)}。<button class="btn green full" id="takeInterest" ${st.availableInterest<=0?'disabled':''} style="margin-top:10px">${st.availableInterest>0?'提領部分利息':'今天的利息已領完'}</button></div>`:`<p class="footnote">${icon('leaf')} 沒有拿走的利息，會繼續一起長大。</p>`}</section>
    <section class="card wish-card"><div class="section-row"><h3>離願望更近一點</h3><button class="text-btn" id="allWishes">${w?'看全部':'設定願望'} ${icon('right')}</button></div>${w?`<div class="wish-overview"><div class="wish-emoji">${icon('gift')}</div><div class="wish-copy"><b>${esc(w.name)}</b><small>${remain>0?'還差 '+money(remain):'現在的存款已經足夠了'}</small></div></div><div class="progress-track" role="progressbar" aria-label="願望進度" aria-valuenow="${Math.floor(pct)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div><div class="progress-label"><span>${money(st.total)} / ${money(w.target)}</span><b>${Math.floor(pct)}%</b></div>`:`<div class="wish-overview"><div class="wish-emoji">${icon('gift')}</div><div class="wish-copy"><b>想為什麼而存錢？</b><small>從一個想實現的小願望開始。</small></div></div>`}</section>
    <div class="quick-row"><button class="quick-link" id="tasksBtn"><span class="tile-icon gold">${icon('task')}</span><b>今天可以賺</b><small>${p.tasks.filter(t=>E.taskStatus(p,t).ready).length} 個目前可完成的任務</small></button><button class="quick-link" id="futureBtn"><span class="tile-icon lilac">${icon('sparkle')}</span><b>看看未來</b><small>讓時間幫你的存款長大</small></button></div>
    <button class="local-bar" id="storageShortcut">${icon('shield')} 帳本與照片只存在這台裝置 ${icon('right')}</button></div></div>`;
   bindSwitcher();on('depositBtn',()=>moneyDialog('deposit'));on('withdrawBtn',()=>moneyDialog('withdraw'));on('coinSlot',()=>moneyDialog('deposit'));on('decorateBtn',decorate);on('balanceHelp',balanceHelp);on('interestHelp',interestHelp);on('takeInterest',interestDialog);on('allWishes',()=>navigate('wishes'));on('tasksBtn',()=>navigate('tasks'));on('futureBtn',futureDialog);on('storageShortcut',()=>{parentTab='storage';navigate('parent');});
 }
 function balanceHelp(){const s=E.replay(current());modal('這些錢是什麼？',`<div class="status-row"><div><b>自己存的錢（剩餘本金）</b><small>你存入或做任務賺到、而且還留在裡面的錢。</small></div><b>${money(s.principal)}</b></div><div class="status-row"><div><b>留下的利息</b><small>爸媽已經加給你，而且還沒領走的利息。</small></div><b>${money(s.interest)}</b></div><div class="status-row"><div><b>目前可拿出的總額</b><small>剩餘本金＋留下的利息。</small></div><b>${money(s.total)}</b></div><div class="notice">「剩餘本金」不是從以前到現在存入的總和；提款後，它可能減少。累積中但尚未入帳的利息，也還不能領。</div><button id="helpDone" class="btn primary full">我知道了</button>`);on('helpDone',closeModal);}
 function interestHelp(){const p=current(),apr=E.rateOn(p,today());modal('利息怎麼長出來？',`<p>${p.age<=7?'你把錢交給爸媽保管，爸媽會依照約定，加一些「利息」給你。':'這是爸媽銀行約定的利息，不是 App 或真正銀行支付的錢。'}</p><div class="status-row"><div><b>年利率</b><small>不是每天都增加這個百分比。</small></div><span class="pill green">${num(apr)}% / 年</span></div><div class="status-row"><div><b>什麼時候正式入帳？</b><small>${esc(E.scheduleLabel(E.scheduleOf(p,today())))}</small></div><b>${shortDate(E.nextSettlement(p))}</b></div><details open><summary>計算規則</summary><p>每天利息＝當日存款餘額 × 年利率 ÷ 365。累積到結息日，才四捨五入到小數點後兩位並加入帳本。</p><p>為了保持既有帳目一致，這版沿用 v4 的「按日期計算」：同一天先處理一般存提款，再計算一天利息、結息，最後扣除當天提領的利息；不是按小時計算。</p></details><div class="notice">例如年利率 ${num(apr)}%，100 元放一天約累積 ${money(100*apr/100/365)}。利息留下來後，下一天也會一起計息。畫面會把今天當作完整一天試算；金額以你和爸媽的約定為準。</div><button class="btn primary full" id="rulesDone">我知道了</button>`);on('rulesDone',closeModal);}
 async function photoFromFile(file){
   if(!file)throw Error('尚未選擇照片。');
   if(file.size>20*1024*1024)throw Error('照片太大，請選擇 20 MB 以下的圖片。');
   if(!file.type.startsWith('image/')||file.type.includes('svg'))throw Error('請選擇 JPG、PNG 或 WebP 照片。');
   const url=URL.createObjectURL(file);
   try{
     const im=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('瀏覽器無法讀取這種圖片，請轉成 JPG 或 PNG。'));i.src=url;});
     const ratio=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight));
     const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(im.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(im.naturalHeight*ratio));
     canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);
     const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('照片轉換失敗。')),'image/webp',.88));
     return [uid('m'),blob];
   }finally{URL.revokeObjectURL(url);}
 }
 function successDialog(title,description,style=current().style){modal(title,`<div class="success-view"><img class="happy" src="${image(style)}" alt=""><h3>${esc(title)}</h3><p>${description}</p><button id="successDone" class="btn primary full">回到存錢筒</button></div>`);on('successDone',()=>{closeModal();navigate('home');});}
 function validateInputDate(ds){E.dayNumber(ds);if(ds>today())throw Error('不能記錄尚未發生的交易，請選今天或以前的日期。');if(ds<'2000-01-01')throw Error('記帳日期請使用 2000 年以後的日期。');}
 function moneyDialog(type,eventId=null){
   const p=current(),bankId=p.id,old=eventId?p.events.find(e=>e.id===eventId):null,dep=['deposit','task','adjustment'].includes(type),editing=!!old;
   let attached=[...(old?.photoIds||[])], newMedia=[],newPreviewURL=null;
   const bal=E.replay(p).total;
   modal(editing?'編輯這筆記錄':dep?'存進一筆小小的夢想':'拿出一筆錢',`
    <p>${editing?'修改金額或日期，會一起重算後面的餘額和利息。':dep?'把真正交給爸媽保管的錢，記進你的存錢筒。':'花在需要的地方也很好。先看看拿走之後會剩多少。'}</p>
    <div class="amount-panel"><img class="mascot-mini" src="${image(p.style)}" alt=""><label for="amountInput">${editing?'這筆記錄的金額':dep?'這次要存入':'這次要拿出'}</label><div class="amount-input"><span>$</span><input id="amountInput" type="text" inputmode="decimal" autocomplete="off" placeholder="0" value="${old?old.amount:''}" aria-label="${dep?'存入金額':'提款金額'}"></div></div>
    ${!editing?`<div class="denom-label"><span>點一下加一枚，也能直接輸入金額</span><button class="text-btn" id="resetAmount">重選</button></div><div class="coins">${[1,5,10,50].map(n=>`<button class="coin" data-coin="${n}" aria-label="加 ${n} 元"><small>NT$</small>${n}</button>`).join('')}</div><div class="notes">${[100,500,1000].map(n=>`<button class="note-chip" data-coin="${n}">＋ $${num(n)}</button>`).join('')}</div>`:''}
    <div class="money-preview"><div><span>目前共有</span><b>${money(bal)}</b></div>${icon('arrow')}<div><span>${editing?'修改後共有':dep?'存入後共有':'拿出後剩下'}</span><b id="afterAmount">${money(bal)}</b></div></div><p class="small muted" id="moneyHint">${dep?'正式存入後，這筆錢會算在本金。':'按原本規則先使用已入帳利息，再使用本金。'}</p>
    <details ${editing?'open':''}><summary>日期、記事與照片（選填）</summary><label class="field"><span class="field-label">這筆錢的日期</span><input class="input" id="eventDate" type="date" min="2000-01-01" max="${today()}" value="${old?.date||today()}"><span class="field-help">回填舊日期會重新計息；不能填未來日期。</span></label><label class="field"><span class="field-label">想記住的一句話</span><textarea class="input" rows="2" id="eventNote" maxlength="500" placeholder="例如：阿嬤給我的紅包">${esc(old?.note||'')}</textarea></label><div class="photo-tools"><button class="btn outline" id="eventCameraBtn">${icon('camera')}拍照</button><button class="btn outline" id="eventGalleryBtn">${icon('photo')}選照片</button></div><div id="eventPhotoPreview"></div><input id="eventCamera" type="file" accept="image/*" capture="environment" hidden><input id="eventGallery" type="file" accept="image/*" hidden></details>
    <div class="modal-actions"><button class="btn" id="moneyCancel">取消</button><button class="btn primary" id="moneySave">${editing?'儲存並重算':dep?'確認存入':'確認拿出'}</button></div>`);
   function draftEvent(n){return {...old,id:old?.id||'preview',date:$('#eventDate').value,type,amount:n,note:$('#eventNote').value,photoIds:attached,createdAt:old?.createdAt||Date.now()};}
   function preview(){try{const n=E.amount($('#amountInput').value||'0',true),draft=clone(p),entry=draftEvent(n);if(editing)draft.events=draft.events.map(e=>e.id===eventId?entry:e);else draft.events.push(entry);if(entry.date<draft.createdAt&&dep)draft.createdAt=entry.date;const state=E.replay(draft);$('#afterAmount').textContent=money(state.total);$('#moneyHint').textContent=state.warnings[0]?.message||(entry.date<p.createdAt?'較早的存款會把計息起點提前，使用最早一筆利率。':dep?'正式存入後，這筆錢會算在本金。':'按日期先扣已入帳利息，不夠的部分再扣本金。');}catch{$('#afterAmount').textContent='請輸入有效金額';}}
   $('#amountInput').addEventListener('input',preview);$('#eventDate').addEventListener('change',preview);
   $$('[data-coin]').forEach(b=>b.onclick=()=>{$('#amountInput').value=E.round((Number($('#amountInput').value)||0)+Number(b.dataset.coin));preview();});
   on('resetAmount',()=>{$('#amountInput').value='';preview();});
   async function showPhoto(){const box=$('#eventPhotoPreview');if(!attached.length){box.innerHTML='';return;}const id=attached[0],found=newMedia.find(x=>x[0]===id),url=found?URL.createObjectURL(found[1]):await mediaURL(id);if(newPreviewURL)URL.revokeObjectURL(newPreviewURL);newPreviewURL=found?url:null;box.innerHTML=`<div class="photo-preview"><img src="${url}" alt="這筆記錄的照片"><button id="removeEventPhoto" aria-label="移除附加照片">×</button></div>`;on('removeEventPhoto',()=>{attached=[];newMedia=[];showPhoto();});}
   for(const source of ['Camera','Gallery']){on('event'+source+'Btn',()=>$('#event'+source).click());$('#event'+source).addEventListener('change',async e=>{try{const f=e.target.files[0];e.target.value='';if(!f)return;const pair=await photoFromFile(f);newMedia=[pair];attached=[pair[0]];await showPhoto();}catch(err){errorMessage(err);}});}
   if(attached.length)showPhoto().catch(errorMessage);
   on('moneyCancel',closeModal);
   on('moneySave',async(_event,ticket)=>{
     const n=E.amount($('#amountInput').value);const entry=draftEvent(n);validateInputDate(entry.date);entry.id=old?.id||uid('e');
     const b=$('#moneySave');b.disabled=true;
     try{
       await mutation(d=>{const target=d.piggies.find(x=>x.id===bankId);if(editing)target.events=target.events.map(e=>e.id===eventId?entry:e);else target.events.push(entry);if(entry.date<target.createdAt&&dep)target.createdAt=entry.date;},{media:newMedia,check:true});
       if(!editing&&type==='deposit')playFeedback(ticket,bankId+':'+entry.id);
       if(newPreviewURL)URL.revokeObjectURL(newPreviewURL);
       if(editing){closeModal();toast('已更新記錄，後續利息已重新計算。');}
       else successDialog(dep?'存好了！':'已記錄這次提款',`這次${dep?'存入':'拿出'} <strong>${money(n)}</strong><br>現在存錢筒共有 <strong>${money(E.replay(current()).total)}</strong>。`,p.style);
     }finally{if(b.isConnected)b.disabled=false;}
   },{feedback:!editing&&type==='deposit'?'deposit':null});preview();
 }
 function interestDialog(){const p=current(),st=E.replay(p),bankId=p.id;modal('今天的利息，要拿出多少？',`<p>未提領的部分會自動留下，接著一起產生利息。</p><div class="status-row"><div><b>今天入帳利息</b><small>${fullDate(today())}</small></div><b>${money(st.todayInterest)}</b></div><div class="status-row"><div><b>今天已經領走</b><small>同一天多次提領會一起計算。</small></div><b>${money(st.todayTaken)}</b></div><div class="notice success">今天還能領取 <b>${money(st.availableInterest)}</b>。</div><label class="field"><span class="field-label">這次想領取的利息</span><input id="interestAmount" class="input" type="text" inputmode="decimal" placeholder="最多 ${num(st.availableInterest)}"></label><div class="modal-actions"><button class="btn" id="keepInterest">全部留下</button><button class="btn primary" id="confirmInterest">確認領取</button></div>`);on('keepInterest',closeModal);on('confirmInterest',async()=>{const a=E.amount($('#interestAmount').value),available=E.replay(current()).availableInterest;if(a>available+0.000001)throw Error('這次金額超過今天剩餘可領利息。');await mutation(d=>{d.piggies.find(x=>x.id===bankId).events.push({id:uid('e'),date:today(),amount:a,type:'interest_withdraw',createdAt:Date.now(),note:'結息日提領利息'});},{check:true});closeModal();toast('已記錄利息提領 '+money(a)+'。');});}
 function renderLedger(p,st){let last='';$('#page').innerHTML=`<div class="narrow-page">${heading('每一筆，都是成長','存入、拿出和利息，都好好記在這裡。')} ${switcher()}<div class="summary-strip"><div><small>目前共有</small><b>${money(st.total)}</b></div><div><small>累計入帳過的利息</small><b class="muted">${money(st.lifetime)}</b></div></div><div class="small muted">累計利息包含已經領走的部分，不等於目前能拿出的錢。</div>${st.ledger.length?`<div class="ledger-list">${st.ledger.map(e=>{const dt=e.date!==last?`<div class="ledger-date">${icon('calendar')}${fullDate(e.date)}</div>`:'';last=e.date;const neg=['withdraw','interest_withdraw'].includes(e.type),isInt=e.type==='interest_settlement';return `${dt}<article class="ledger-item"><span class="tile-icon ${isInt?'gold':neg?'':'green'}">${icon(eventIcon(e))}</span><div class="details"><h3>${label(e)}</h3><p>${esc(e.note|| (isInt?'這一期的利息正式加入存錢筒。':e.type==='task'?'完成任務得到的錢。':''))}</p><small>這筆之後 ${money(e.balance)}</small>${e.photoIds?.length?`<img class="ledger-photo" data-media="${esc(e.photoIds[0])}" alt="這筆記錄的照片">`:''}${!e.synthetic?`<div><button class="text-btn" data-edit="${esc(e.id)}">編輯</button><button class="text-btn danger" data-delete="${esc(e.id)}">刪除</button></div>`:`<small>系統計算 · 會隨舊帳更正而重算</small>`}</div><span class="amount ${neg?'negative':isInt?'interest':''}">${neg?'−':'＋'}${num(e.amount)}</span></article>`;}).join('')}</div>`:empty('還沒有第一筆記錄','真的把錢交給爸媽後，就來記下第一筆存款吧。','<button id="firstDeposit" class="btn primary">記錄第一筆存款</button>')}</div>`;
   bindSwitcher();on('firstDeposit',()=>moneyDialog('deposit'));$$('[data-edit]').forEach(b=>b.onclick=()=>{const e=p.events.find(x=>x.id===b.dataset.edit);moneyDialog(e.type,e.id);});$$('[data-delete]').forEach(b=>b.onclick=()=>deleteEvent(b.dataset.delete));
 }
 function deleteEvent(id){const p=current(),e=p.events.find(x=>x.id===id);if(!e)return;modal('刪除這筆記錄？',`<p>${fullDate(e.date)} · ${label(e)} <b>${money(e.amount)}</b></p><div class="notice warning">這筆交易會被當成沒有發生過，後面的餘額與利息都會重算。如果會造成後面的提款超支，App 會先擋下刪除。</div><div class="modal-actions"><button id="cancelDelete" class="btn">保留記錄</button><button id="confirmDelete" class="btn danger">刪除並重新計算</button></div>`);on('cancelDelete',closeModal);on('confirmDelete',async()=>{await mutation(d=>{const target=d.piggies.find(x=>x.id===p.id);target.events=target.events.filter(x=>x.id!==id);},{check:true});closeModal();toast('已刪除記錄，並重新計息。');});}
 function renderWishes(p,st){$('#page').innerHTML=`<div class="narrow-page">${heading('我的小小願望','把想要的東西，變成看得見的存錢方向。',`<button class="btn primary" id="addWish">${icon('plus')}新增</button>`)}${switcher()}<div class="notice">每個願望都比較同一筆總額 <b>${money(st.total)}</b>，不是分成幾筆錢。達到目標不會自動扣款。</div>${p.wishes.length?`<div class="goal-list">${p.wishes.map(w=>{const pct=Math.min(100,st.total/w.target*100);return `<article class="card goal-item"><div class="wish-overview"><div class="wish-emoji">${icon('gift')}</div><div class="wish-copy"><b>${esc(w.name)}</b><small>目標 ${money(w.target)}</small></div>${pct>=100?'<span class="pill green">存款足夠</span>':''}</div><div class="progress-track" role="progressbar" aria-label="${esc(w.name)}存錢進度" aria-valuenow="${Math.floor(pct)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div><div class="progress-label"><span>${pct<100?'還差 '+money(w.target-st.total):'購買後再記錄一筆提款就好。'}</span><b>${Math.floor(pct)}%</b></div><div style="margin-top:10px"><button class="text-btn" data-wish-edit="${esc(w.id)}">編輯願望</button><button class="text-btn danger" data-wish-delete="${esc(w.id)}">移除</button></div></article>`;}).join('')}</div>`:empty('你想存到什麼？','一本喜歡的書、一個玩具，或是旅行零用錢。','<button id="emptyWish" class="btn primary">設定第一個願望</button>')}</div>`;bindSwitcher();on('addWish',()=>wishDialog());on('emptyWish',()=>wishDialog());$$('[data-wish-edit]').forEach(b=>b.onclick=()=>wishDialog(b.dataset.wishEdit));$$('[data-wish-delete]').forEach(b=>b.onclick=()=>confirmSimple('移除這個願望？','只移除進度目標，不會拿走或刪除存款。',()=>mutation(d=>{const q=d.piggies.find(x=>x.id===p.id);q.wishes=q.wishes.filter(w=>w.id!==b.dataset.wishDelete);})));}
 function wishDialog(id=null){const p=current(),w=p.wishes.find(x=>x.id===id);modal(w?'編輯願望':'設定一個小願望',`<p>所有願望只看進度，不會把你的存款切成好幾份。</p><label class="field"><span class="field-label">願望名稱</span><input class="input" id="wishName" maxlength="80" placeholder="例如：我的新腳踏車" value="${esc(w?.name||'')}"></label><label class="field"><span class="field-label">需要多少錢？（NT$）</span><input class="input" id="wishTarget" inputmode="decimal" placeholder="例如：3000" value="${w?.target||''}"></label><button id="saveWish" class="btn primary full">儲存願望</button>`);on('saveWish',async()=>{const name=$('#wishName').value.trim(),target=E.amount($('#wishTarget').value);if(!name)throw Error('幫願望取個名字吧。');await mutation(d=>{const q=d.piggies.find(x=>x.id===p.id);const entry={...w,id:w?.id||uid('w'),name,target};if(w)q.wishes=q.wishes.map(x=>x.id===id?entry:x);else q.wishes.push(entry);});closeModal();toast('願望已儲存。');});}
 function confirmSimple(title,desc,fn){modal(title,`<p>${esc(desc)}</p><div class="modal-actions"><button class="btn" id="simpleCancel">取消</button><button class="btn danger" id="simpleConfirm">確認</button></div>`);on('simpleCancel',closeModal);on('simpleConfirm',async()=>{await fn();closeModal();toast('已完成。');});}

 function taskVisible(p,t){return !E.taskStatus(p,t).hidden;}
 function taskButtonText(st){return st.ended?'已結束':st.done?st.unit+'完成了':st.eligible?'我完成了':'尚未到期';}
 function renderTasks(p){
   const active=p.tasks.filter(t=>taskVisible(p,t));
   $('#page').innerHTML=`<div class="narrow-page">${heading('今天可以賺','每個任務都有自己的節奏。完成後，請爸媽確認獎勵。',`<button class="btn outline" id="manageTasks">管理任務</button>`)}${switcher()}
    ${active.length?`<div class="tasks-list">${active.map(t=>{const st=E.taskStatus(p,t);return `<article class="task-item scheduled-task"><span class="tile-icon ${t.oneTime?'lilac':'gold'}">${icon(t.oneTime?'sparkle':'task')}</span><div class="task-copy"><b>${esc(t.name)}</b><small>完成可存入 <strong class="reward">${money(t.reward)}</strong></small><span class="task-cycle-tag">${icon('calendar')}${esc(st.label)}</span>${st.ended?`<small class="task-next">已結束（結束日期：${fullDate(st.endDate)}）</small>`:st.endDate?`<small class="task-next">結束日期：${fullDate(st.endDate)}</small>`:''}${(!st.ready&&st.next)?`<small class="task-next">下次可完成：${fullDate(st.next)}</small>`:''}</div><button class="btn ${st.ready?'green':'outline'}" data-do-task="${esc(t.id)}" ${!st.ready?'disabled':''}>${taskButtonText(st)}</button></article>`;}).join('')}</div><div class="notice">任務不會自動發錢，也不會補發錯過的週期。一般任務每個週期最多領一次；不限次數任務每次完成仍需爸媽確認。一次性任務完成後會移除，收入仍留在日記。</div>`:empty('目前沒有待完成的任務','一次性任務完成後會自動收起。爸媽也可以新增其他任務。')}
    <button id="backHome" class="text-btn" style="margin-top:18px">${icon('left')}回到存錢筒</button></div>`;
   bindSwitcher();on('backHome',()=>{if(!spare&&history.state?.from==='home')stepBack();else navigate('home');});on('manageTasks',()=>{parentTab='tasks';navigate('parent');});
   $$('[data-do-task]').forEach(b=>b.onclick=()=>confirmTask(b.dataset.doTask));
 }
 function confirmTask(id){
   const p=current(),t=p.tasks.find(x=>x.id===id);if(!t||!E.taskStatus(p,t).ready)return;
   // One confirmation intent owns one event ID, including retries after a write failure.
   const rewardEventId=uid('e');let submitting=false,completed=false;
   modal('請爸媽確認任務',`<div class="success-view"><span class="tile-icon gold" style="margin:auto">${icon('task')}</span><h3 style="margin-top:15px">${esc(t.name)}</h3><span class="task-cycle-tag">${esc(E.taskScheduleLabel(t))}</span><div class="success-amount">＋${money(t.reward)}</div><p>確定已完成，且爸媽同意把這筆獎勵存進存錢筒？<br>這是確認步驟，不是密碼保護。</p></div>${t.oneTime?'<div class="notice">這是一次性任務。確認後會從任務清單與任務管理移除，但收入紀錄不會刪掉。</div>':''}<div class="modal-actions"><button class="btn" id="taskCancel">還沒，先返回</button><button class="btn primary" id="taskConfirm">爸媽確認，存入獎勵</button></div>`,{guard:()=>!submitting});
   on('taskCancel',()=>{if(!submitting)closeModal();});on('taskConfirm',async(_event,ticket)=>{
     if(submitting||completed)return;submitting=true;
     const button=$('#taskConfirm'),cancel=$('#taskCancel');if(button)button.disabled=true;if(cancel)cancel.disabled=true;
     try{await mutation(d=>{
       const q=d.piggies.find(x=>x.id===p.id),live=q.tasks.find(x=>x.id===id);
       if(q.events.some(e=>e.id===rewardEventId))throw Error('這次確認已入帳，請關閉視窗後核對日記。');
       if(!live||!E.taskStatus(q,live).ready)throw Error('任務已移除、這個週期已完成，或尚未到可領取的日期。');
       q.events.push({id:rewardEventId,date:today(),type:'task',taskId:id,amount:live.reward,note:'完成任務：'+live.name,taskRule:clone(live.recurrence||{type:'daily'}),taskUnlimited:live.unlimited===true&&!live.oneTime,createdAt:Date.now()});
     },{check:true});completed=true;playFeedback(ticket,p.id+':'+rewardEventId);closeModal();toast('任務收入 '+money(t.reward)+' 已存入。'+(t.oneTime?'一次性任務已移除。':''));}
     finally{submitting=false;if(button?.isConnected)button.disabled=completed;if(cancel?.isConnected)cancel.disabled=false;}
   },{feedback:'task'});
 }
 function futureDialog(){const p=current(),st=E.replay(p),apr=E.rateOn(p,today());modal('看看未來的錢錢',`<p>假設從今天起不再存入或提款，年利率維持 ${num(apr)}%，並按目前週期把利息留下來。</p><div class="forecast-result"><div class="label" id="futureLabel">5 年後，試算共有</div><div class="number" id="futureValue">—</div><div class="small muted">不是保證金額，只是幫你認識複利。</div></div><label class="field"><span class="field-label">想看看幾年後？</span><input id="futureYears" type="range" min="1" max="20" value="5"><span class="slider-label"><span>1 年</span><span>20 年</span></span></label><div class="stat-pair"><span>現在共有</span><b>${money(st.total)}</b></div><div class="stat-pair"><span>期間多出的利息</span><b id="futureGain">—</b></div><div class="notice">${esc(E.scheduleLabel(E.scheduleOf(p,today())))} · 按目前的每日計息規則試算，不只用一年一次的簡化公式。</div>`);const calc=()=>{const y=Number($('#futureYears').value),now=today(),d=new Date(E.dayNumber(now)*E.DAY);d.setUTCFullYear(d.getUTCFullYear()+y);const end=d.toISOString().slice(0,10),q=clone(p);q.rateHistory=q.rateHistory.filter(r=>r.date<=now);q.rateHistory.push({id:'projection',date:E.addDays(now,1),apr});q.scheduleHistory=(q.scheduleHistory||[]).filter(r=>r.date<=now);const result=E.replay(q,end);$('#futureLabel').textContent=`${y} 年後，試算共有` ;$('#futureValue').textContent=money(result.total);$('#futureGain').textContent=money(result.total-st.total);};$('#futureYears').addEventListener('input',calc);calc();}
 function scheduleFields(s){
   let extra='';
   if(s.type==='weekly')extra=`<label class="field"><span class="field-label">每週哪一天入帳？</span><select class="input" id="scheduleWeekday">${['日','一','二','三','四','五','六'].map((n,i)=>`<option value="${i}" ${Number(s.weekday??s.weeklyDay??0)===i?'selected':''}>星期${n}</option>`).join('')}</select></label>`;
   if(['monthly','quarterly','yearly'].includes(s.type))extra=`<div class="field-grid">${s.type==='yearly'?`<label class="field"><span class="field-label">每年幾月？</span><select id="scheduleMonth" class="input">${Array.from({length:12},(_,i)=>`<option value="${i+1}" ${Number(s.month??s.yearMonth??1)===i+1?'selected':''}>${i+1} 月</option>`).join('')}</select></label>`:''}<label class="field"><span class="field-label">${s.type==='quarterly'?'每季首月':'當月'}幾號入帳？</span><input id="scheduleDay" class="input" type="number" min="1" max="28" value="${s.day??s.monthlyDay??s.yearDay??1}"><span class="field-help">使用 1～28 日，避免某些月份沒有這一天。</span></label></div>`;
   if(s.type==='custom')extra=`<label class="field"><span class="field-label">每隔幾天入帳？</span><input class="input" id="scheduleDays" type="number" min="1" max="365" value="${s.days??s.customDays??30}"><span class="field-help">可設定 1～365 天，不是每天的利率。</span></label>`;
   return extra;
 }
 function readSchedule(){const type=$('#scheduleType').value,s={type};if(type==='weekly')s.weekday=Number($('#scheduleWeekday').value);if(['monthly','quarterly','yearly'].includes(type))s.day=Number($('#scheduleDay').value);if(type==='yearly')s.month=Number($('#scheduleMonth').value);if(type==='custom')s.days=Number($('#scheduleDays').value);E.validateSchedule(s);return s;}
 const comparableSchedule=s=>JSON.stringify({type:s.type,day:Number(s.day??s.monthlyDay??s.yearDay??1),weekday:Number(s.weekday??s.weeklyDay??0),month:Number(s.month??s.yearMonth??1),days:Number(s.days??s.customDays??30)});
 function stylePicker(selected){return `<div class="style-grid">${STYLES.map(s=>`<button class="style-option" type="button" data-style="${s.id}" aria-pressed="${styleInfo(selected).id===s.id}"><img src="assets/${s.asset}.webp" alt="${s.name}" width="94" height="88"><span>${s.name}</span></button>`).join('')}</div>`;}
 function bindStylePicker(fn){$$('[data-style]').forEach(b=>b.onclick=()=>{$$('[data-style]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));fn(b.dataset.style);});}
 function renderParent(p){
   const tabs=[['bank','基本與利息'],['tasks','任務管理'],['storage','備份與搬家']];
   $('#page').innerHTML=`<div class="narrow-page">${heading('家長的小幫手','一起約定規則，讓孩子安心練習。這裡不設密碼。')}${switcher()}<div class="segmented" role="tablist" aria-label="家長設定分頁">${tabs.map(([id,name])=>`<button role="tab" data-parent-tab="${id}" aria-selected="${parentTab===id}">${name}</button>`).join('')}</div><div id="parentContent"></div><section id="coffeeSupport" class="coffee-card" aria-label="自願咖啡贊助"></section><div class="ui-build">錢錢長大了 · v5.3.3 · 全離線帳本</div></div>`;
   window.PiggyCoffeeUI?.mount();bindSwitcher();$$('[data-parent-tab]').forEach(b=>b.onclick=()=>{if(pageDirty&&!confirm('設定還沒儲存，要放棄這次變更嗎？'))return;pageDirty=false;if(parentTab!==b.dataset.parentTab){parentTab=b.dataset.parentTab;record();}render();});
   if(parentTab==='bank')renderBankSettings(p);else if(parentTab==='tasks')renderTaskSettings(p);else renderStorage();
 }
 function renderBankSettings(p){pageDirty=false;let selected=p.style;const s=E.scheduleOf(p,today()),apr=E.rateOn(p,today()),tomorrow=E.addDays(today(),1),futureRate=E.rateOn(p,tomorrow),futureSchedule=E.scheduleOf(p,tomorrow);
   $('#parentContent').innerHTML=`<button class="card sound-entry" id="openSoundSettings" type="button"><span class="tile-icon rose">${icon('speaker')}</span><span class="sound-entry-copy"><strong>聲音與回饋</strong><small>${soundSettings().enabled?'操作音效已開啟':'操作音效已關閉'} · 音量 ${Math.round(soundSettings().volume*100)}%</small></span>${icon('right')}</button><section class="card settings-section"><h3>這是誰的存錢筒？</h3><p class="description">名字和外觀方便辨認；年齡只用來調整說明方式。</p><label class="field"><span class="field-label">存錢筒名稱</span><input class="input" id="bankName" maxlength="80" value="${esc(p.name)}"></label><div class="field-grid"><label class="field"><span class="field-label">孩子年齡</span><input class="input" id="bankAge" type="number" min="0" max="18" value="${p.age}"><span class="field-help">年齡不會影響利率。</span></label><div class="field"><span class="field-label">開始記帳日期</span><div class="input" style="font-size:13px;color:var(--muted)">${fullDate(p.createdAt)}</div><span class="field-help">較早的存款可在存錢時回填。</span></div></div><div class="subheading">選一個喜歡的存錢筒</div>${stylePicker(p.style)}<p class="form-note">更換底圖不影響存款，已貼上的照片也會保留。</p></section>
   <section class="card settings-section"><h3>爸媽銀行的利息約定</h3><p class="description">利息是爸媽答應給孩子的錢，不由 App 支付。</p><label class="field"><span class="field-label">年利率（% / 年）</span><input class="input" id="bankApr" type="number" step="0.1" min="0" max="1000" value="${apr}"><span class="field-help">例：5 代表年利率 5%，不是每天增加 5%。</span></label><label class="field"><span class="field-label">多久把利息正式加進來？</span><select class="input" id="scheduleType">${[['weekly','每週'],['monthly','每月'],['quarterly','每季（1、4、7、10 月）'],['yearly','每年'],['custom','自訂間隔天數']].map(([v,t])=>`<option value="${v}" ${v===s.type?'selected':''}>${t}</option>`).join('')}</select></label><div id="scheduleExtra">${scheduleFields(s)}</div>${futureRate!==apr||comparableSchedule(futureSchedule)!==comparableSchedule(s)?`<div class="notice warning">已有明天起生效的設定：年利率 ${num(futureRate)}%，${E.scheduleLabel(futureSchedule)}。本次重新變更會取代同日待生效設定。</div>`:''}<div class="notice">計息沿用既有帳本規則。一般利率調整從明天起生效；若本期設錯，也可選擇重算尚未結算的本期。更改結息週期則從明天起套用。</div></section>
   <button class="btn primary full" id="saveBankSettings">儲存設定</button><button class="btn outline full" id="newBankBtn" style="margin-top:12px">${icon('plus')}新增另一個存錢筒</button>`;
   $('#parentContent').addEventListener('input',()=>pageDirty=true);$('#parentContent').addEventListener('change',()=>pageDirty=true);bindStylePicker(v=>{selected=v;pageDirty=true;});$('#scheduleType').onchange=()=>{$('#scheduleExtra').innerHTML=scheduleFields({...s,type:$('#scheduleType').value});};
   on('openSoundSettings',()=>{if(pageDirty){toast('請先儲存存錢筒設定，再調整音效，避免丟失尚未儲存的內容。');return;}soundDialog();});
   on('newBankBtn',newBank);on('saveBankSettings',()=>{
     const name=$('#bankName').value.trim(),age=Number($('#bankAge').value),newRate=Number($('#bankApr').value),newSchedule=readSchedule();
     if(!name)throw Error('請幫存錢筒取個名字。');if(!Number.isInteger(age)||age<0||age>18)throw Error('年齡請填 0～18 歲。');if(!Number.isFinite(newRate)||newRate<0||newRate>1000)throw Error('年利率請填 0～1000%。');
     const rateChanged=newRate!==apr,scheduleChanged=comparableSchedule(newSchedule)!==comparableSchedule(s),last=E.lastSettlement(p),periodStart=last?E.addDays(last,1):p.createdAt;
     const apply=async(mode='A')=>{
       await mutation(d=>{const q=d.piggies.find(x=>x.id===p.id);q.name=name;q.age=age;q.style=selected;
         if(rateChanged){const date=mode==='B'?periodStart:tomorrow;q.rateHistory=q.rateHistory.filter(r=>r.date<date);q.rateHistory.push({id:uid('r'),date,apr:newRate});}
         if(scheduleChanged){q.scheduleHistory=(q.scheduleHistory||[]).filter(r=>r.date<tomorrow);q.scheduleHistory.push({date:tomorrow,schedule:{...newSchedule,...(newSchedule.type==='custom'?{anchor:today()}:{} )}});}
       },{check:rateChanged&&periodStart<=today()});closeModal();toast('設定已儲存，帳本與照片已保留。');
     };
     if(!rateChanged&&!scheduleChanged)return apply();
     modal('確認利息約定的變更',`<p>${rateChanged?`年利率將從 <b>${num(apr)}%</b> 改成 <b>${num(newRate)}%</b>。`:''}${scheduleChanged?`<br>結息規則將改為：${esc(E.scheduleLabel(newSchedule))}。`:''}</p>${rateChanged?`<label class="option-row"><input type="radio" name="rateMode" value="A" checked><span><b>A．只影響之後</b><small>從 ${fullDate(tomorrow)} 起使用新利率，不動今天及以前的利息。</small></span></label><label class="option-row"><input type="radio" name="rateMode" value="B" ${periodStart>today()?'disabled':''}><span><b>B．重算尚未結算的本期</b><small>${periodStart>today()?'今天已結息，沒有尚未結算的期間可回溯。':`從 ${fullDate(periodStart)} 起改用新利率；已完成的結息日不動。`}</small></span></label>`:''}<div class="notice">${scheduleChanged?'新的結息週期從明天起生效，不會回頭改變以前的結息日期。':'本版按日期而非小時計息，保留 v4 已有帳目。'}</div><div class="modal-actions"><button id="cancelRuleChange" class="btn">取消，不儲存</button><button id="confirmRuleChange" class="btn primary">確認變更</button></div>`);
     on('cancelRuleChange',closeModal);on('confirmRuleChange',()=>apply(document.querySelector('input[name="rateMode"]:checked')?.value||'A'));
   });
 }

 function soundDialog(){
   const saved=soundSettings();let draft={...saved},dirty=false,saving=false,previewSeq=0;
   const stop=()=>{previewSeq++;try{sound.stop();}catch{}};
   const restore=()=>{stop();try{sound.configure(saved);}catch{}};
   const guard=()=>{if(saving)return false;if(dirty&&!confirm('音效設定還沒儲存，要放棄變更嗎？'))return false;restore();return true;};
   modal('聲音與回饋',`<div class="sound-intro"><span class="tile-icon rose">${icon('speaker')}</span><div><h3>讓存好了，有一點聲音。</h3><p>一聲輕輕的叮，陪孩子記住每次存錢。</p></div></div>
    <label class="once-row sound-toggle-row" for="soundEnabled"><span class="once-copy"><b>操作音效</b><small>存款成功、任務獎勵入帳時播放。<br>不會在開啟 App 時自動播放。</small></span><span class="ios-switch"><input type="checkbox" role="switch" id="soundEnabled" ${draft.enabled?'checked':''}><span class="switch-track" aria-hidden="true"></span></span></label>
    <div class="sound-volume-panel"><label for="soundVolume" class="sound-volume-label"><span>音效音量</span><output id="soundVolumeLabel" for="soundVolume">${Math.round(draft.volume*100)}%</output></label><input id="soundVolume" type="range" min="0" max="100" step="1" value="${Math.round(draft.volume*100)}" aria-describedby="soundVolumeHelp"><div class="slider-label"><span>靜音</span><span>大聲</span></div><p class="form-note" id="soundVolumeHelp">這是 App 內的音量，仍會受手機媒體音量影響。</p></div>
    <div class="sound-preview-heading"><h3>先聽聽看</h3><span>不新增帳目</span></div><div class="sound-preview-grid"><button type="button" class="sound-preview" id="previewDeposit"><span class="tile-icon gold">${icon('plus')}</span><strong>試聽存錢</strong><small>柔和陶瓷投幣聲 · 0.64 秒</small><span class="preview-play">${icon('play')}播放</span></button><button type="button" class="sound-preview" id="previewTask"><span class="tile-icon green">${icon('task')}</span><strong>試聽任務</strong><small>三音符完成聲 · 0.84 秒</small><span class="preview-play">${icon('play')}播放</span></button></div>
    <p class="sound-status" id="soundStatus" role="status" aria-live="polite">試聽不會開啟操作音效，也不會更動你的存款。</p><button class="text-btn" id="stopSoundPreview">停止試聽</button>
    <div class="notice"><b>聲音是陪伴，不是入帳的依據。</b><br>只在新存款或任務獎勵儲存成功後響一次。取消、提款、改舊帳和匯入備份都不播放。即使沒有聲音，成功文字與金額仍會顯示。</div>
    <p class="form-note">所有存錢筒共用這項設定，會隨完整備份保存。不需要麥克風權限，也不會錄音。</p>
    <div class="modal-actions"><button class="btn" id="cancelSoundSettings">取消</button><button class="btn primary" id="saveSoundSettings">儲存音效設定</button></div>`,{guard});
   function controls(){
     $('#soundVolumeLabel').textContent=Math.round(draft.volume*100)+'%';
     $('#soundVolume').setAttribute('aria-valuetext',Math.round(draft.volume*100)+'%');
     const unavailable=!sound.supported();
     for(const id of ['previewDeposit','previewTask'])$('#'+id).disabled=unavailable||draft.volume===0;
     if(unavailable)$('#soundStatus').textContent='這個瀏覽器目前無法使用音效，但存款、任務和備份仍能正常操作。';
     else if(draft.volume===0)$('#soundStatus').textContent='目前音量為 0%，調高後就能試聽。';
   }
   function update(){draft=Sound.normalizeSettings({enabled:$('#soundEnabled').checked,volume:Number($('#soundVolume').value)/100});dirty=draft.enabled!==saved.enabled||draft.volume!==saved.volume;sound.configure(draft);controls();}
   $('#soundEnabled').addEventListener('change',()=>{
     stop();update();
     // Prepare both samples in the toggle gesture. This does not play anything.
     if(draft.enabled&&draft.volume>0){sound.prepare('deposit');sound.prepare('task');}
     if(sound.supported()&&draft.volume>0)$('#soundStatus').textContent=draft.enabled?'開啟後請按「儲存音效設定」。開關本身不會播放聲音。':'操作音效已關閉。仍可主動試聽，不會偷偷開啟。';
   });
   $('#soundVolume').addEventListener('input',()=>{update();if(sound.supported()&&draft.volume>0)$('#soundStatus').textContent='已調整試聽音量，喜歡的話再按儲存。';});
   for(const [id,kind]of [['previewDeposit','deposit'],['previewTask','task']]){
     // No microtask or DB await before preview() primes the AudioContext.
     $('#'+id).addEventListener('click',()=>{
       stop();const seq=previewSeq;sound.configure(draft);
       $('#soundStatus').textContent='正在準備試聽…';
       const result=sound.preview(kind);
       Promise.resolve(result).then(out=>{
         if(seq!==previewSeq||!$('#soundStatus'))return;
         $('#soundStatus').textContent=out.played?'已開始試聽。若沒聽到，請檢查手機媒體音量；這不會更動帳本。':'音效尚未播放，請再點一次試聽。聲音受瀏覽器限制時，不影響存錢。';
       }).catch(()=>{if(seq===previewSeq&&$('#soundStatus'))$('#soundStatus').textContent='暫時無法播放；帳本不受影響。';});
     });
   }
   on('stopSoundPreview',()=>{stop();$('#soundStatus').textContent='已停止試聽。';});
   on('cancelSoundSettings',()=>{if(saving)return;restore();closeModal();});
   on('saveSoundSettings',async()=>{
     if(saving)return;saving=true;const button=$('#saveSoundSettings');button.disabled=true;stop();
     for(const id of ['soundEnabled','soundVolume','previewDeposit','previewTask','cancelSoundSettings'])$('#'+id).disabled=true;
     try{
       await mutation(d=>{d.preferences={...(d.preferences||{}),sound:{...draft}};});
       sound.configure(soundSettings());closeModal();toast(draft.enabled?'音效設定已儲存，下次存款成功或任務入帳會播放。':'已儲存：操作音效保持關閉。');
     }catch(err){sound.configure(saved);errorMessage(err);}
     finally{saving=false;if(button.isConnected){button.disabled=false;for(const id of ['soundEnabled','soundVolume','cancelSoundSettings'])$('#'+id).disabled=false;controls();}}
   });
   controls();
 }
 function newBank(){let selected='pink';modal('新增一個存錢筒',`<p>給另一個孩子，或同一個孩子的另一個存錢計畫。</p><label class="field"><span class="field-label">存錢筒名稱</span><input id="newBankName" class="input" maxlength="80" placeholder="例如：妹妹的旅行基金"></label><div class="field-grid"><label class="field"><span class="field-label">孩子年齡</span><input class="input" id="newBankAge" type="number" min="0" max="18" value="6"></label><label class="field"><span class="field-label">年利率（%）</span><input class="input" id="newBankApr" type="number" min="0" max="1000" step="0.1" value="5"></label></div><div class="subheading">選一個存錢筒</div>${stylePicker(selected)}<div class="notice">預設每月 1 日結息，之後可到家長設定調整。初始金額為 0，真實存款請另外記一筆。</div><button id="createBank" class="btn primary full">建立存錢筒</button>`);bindStylePicker(v=>selected=v);on('createBank',async()=>{const name=$('#newBankName').value.trim(),age=Number($('#newBankAge').value),apr=Number($('#newBankApr').value);if(!name)throw Error('請先取個名字。');if(!Number.isInteger(age)||age<0||age>18||!Number.isFinite(apr)||apr<0||apr>1000)throw Error('請檢查年齡與年利率。');await mutation(d=>{d.piggies.push({id:uid('p'),name,age,createdAt:today(),style:selected,settlement:{type:'monthly',day:1},rateHistory:[{id:uid('r'),date:today(),apr}],events:[],wishes:[],tasks:[],stickers:[]});d.current=d.piggies.length-1;});closeModal();navigate('home');toast('新的存錢筒準備好了。');});}

 function renderTaskSettings(p){
   const active=p.tasks.filter(t=>taskVisible(p,t));
   $('#parentContent').innerHTML=`<section class="card settings-section"><div class="task-section-head"><span class="tile-icon lilac">${icon('calendar')}</span><div><h3>任務管理</h3><p class="description">為孩子設定剛剛好的節奏。</p></div></div>
   <div class="tasks-list">${active.map(t=>{const st=E.taskStatus(p,t);return `<div class="status-row task-manage-row"><div class="task-copy"><b>${esc(t.name)}</b><small>${esc(st.label)} · ${money(t.reward)}</small>${st.endDate?`<small>結束日期：${fullDate(st.endDate)}${st.ended?'（已結束，可編輯延長）':''}</small>`:''}${!st.ready&&st.next?`<small>下次可完成：${fullDate(st.next)}</small>`:''}</div><div class="task-manage-actions"><button class="text-btn" data-task-edit="${esc(t.id)}">編輯</button><button class="text-btn danger" data-task-remove="${esc(t.id)}">移除</button></div></div>`;}).join('')||'<div class="task-empty"><span>✦</span><b>從一個小任務開始</b><p>可以每天、每週、每月、只做一次，或不限次數重複完成。</p></div>'}</div>
   <button id="addTask" class="btn primary full" style="margin-top:18px">${icon('plus')}新增任務</button><p class="form-note">一次性任務完成後自動從這裡移除；已領到的獎勵仍保留在日記。若刪除該筆收入，自動移除的任務會恢復。</p></section>`;
   on('addTask',()=>taskDialog());$$('[data-task-edit]').forEach(b=>b.onclick=()=>taskDialog(b.dataset.taskEdit));
   $$('[data-task-remove]').forEach(b=>b.onclick=()=>confirmSimple('移除這個任務？','以前完成任務所得到的錢和帳目，仍然會保留。',()=>mutation(d=>{const t=d.piggies.find(x=>x.id===p.id).tasks.find(x=>x.id===b.dataset.taskRemove);t.archived=true;t.archiveReason='manual';})));
 }
 function taskDialog(id=null){
   const p=current(),t=p.tasks.find(x=>x.id===id),r=E.taskRecurrence(t||{},t?p.createdAt:today());
   let dirty=false;
   modal(t?'編輯任務':'新增任務',`<p class="task-intro">小小的努力，也可以一點一滴存下來。</p>
    <label class="field"><span class="field-label">任務名稱</span><input class="input" id="taskName" maxlength="80" placeholder="例如：幫忙整理書櫃" value="${esc(t?.name||'')}"></label>
    <label class="field"><span class="field-label">完成一次的獎勵（NT$）</span><input class="input" id="taskReward" inputmode="decimal" value="${t?.reward??''}" placeholder="例如：20"></label>
    <label class="once-row" for="taskOneTime"><span class="once-copy"><b>一次性任務</b><small>只做一次，完成後自動從管理中移除</small></span><span class="ios-switch"><input type="checkbox" id="taskOneTime" role="switch" ${t?.oneTime?'checked':''}><span class="switch-track" aria-hidden="true"></span></span></label>
    <label class="once-row" for="taskUnlimited"><span class="once-copy"><b>不限完成次數</b><small>可完成的日子，每次完成都能由爸媽確認獎勵</small></span><span class="ios-switch"><input type="checkbox" id="taskUnlimited" role="switch" ${t?.unlimited===true&&!t?.oneTime?'checked':''}><span class="switch-track" aria-hidden="true"></span></span></label>
    <fieldset id="taskCycleFields" class="task-cycle-fields"><legend class="field-label">任務週期</legend><div class="frequency-control" role="radiogroup" aria-label="任務週期">
    ${[['monthly','每月'],['weekly','每週'],['daily','每日'],['custom','客製化']].map(([key,name])=>`<label><input type="radio" name="taskCycle" value="${key}" ${r.type===key?'checked':''}><span>${name}</span></label>`).join('')}</div>
    <div id="taskCustomFields" class="custom-cycle-fields" ${r.type!=='custom'?'hidden':''}>
     <label class="field"><span class="field-label">客製化方式</span><select id="taskCustomMode" class="input"><option value="interval" ${r.mode==='interval'?'selected':''}>每隔幾天，一個週期</option><option value="weekdays" ${r.mode==='weekdays'?'selected':''}>指定每週的星期</option></select></label>
     <div id="taskIntervalFields"><label class="field"><span class="field-label">每個週期有幾天？</span><div class="interval-control"><button class="btn" id="taskDaysMinus" type="button" aria-label="減少一天">−</button><input class="input" id="taskDays" type="number" min="1" max="365" step="1" value="${Number(r.days)}" aria-label="週期天數"><span>天</span><button class="btn" id="taskDaysPlus" type="button" aria-label="增加一天">＋</button></div></label></div>
     <div id="taskWeekdaysFields"><div class="field-label">選擇可完成任務的日子</div><div class="weekday-control" role="group" aria-label="指定星期">${[1,2,3,4,5,6,0].map(d=>`<label><input type="checkbox" name="taskWeekday" value="${d}" ${r.weekdays.includes(d)?'checked':''} aria-label="星期${'日一二三四五六'[d]}"><span>${'日一二三四五六'[d]}</span></label>`).join('')}</div></div>
    </div></fieldset>
    <label class="field"><span class="field-label" id="taskStartLabel">開始日期</span><input class="input" id="taskStartDate" type="date" value="${esc(r.startDate)}"><span class="field-help">不會自動發放獎勵；到期後仍需爸媽確認。</span></label>
    <label class="field"><span class="field-label">結束日期</span><input class="input" id="taskEndDate" type="date" value="${esc(r.endDate||'')}"><span class="field-help">不填＝沒有結束日；結束日當天仍可完成，隔天起不能再領。</span><button type="button" class="text-btn" id="taskEndClear">清除結束日期</button></label>
    <div class="task-rule-preview" role="status" aria-live="polite"><span class="tile-icon green">${icon('calendar')}</span><div><b id="taskRuleTitle"></b><p id="taskRuleText"></p></div></div>
    ${t?'<p class="form-note">修改金額不會改掉舊收入。改成一次性且過去已完成過的任務，儲存後會移除；未開啟不限次數時，改週期仍會依本期既有收入檢查重複領取。</p>':''}
    <div class="modal-actions"><button id="cancelTaskEdit" class="btn">取消</button><button id="saveTask" class="btn primary">儲存任務</button></div>`,{guard:()=>!dirty||confirm('任務還沒儲存，確定放棄這次變更？')});
   const getRule=()=>({type:document.querySelector('input[name="taskCycle"]:checked').value,mode:$('#taskCustomMode').value,days:Number($('#taskDays').value),weekdays:$$('input[name="taskWeekday"]:checked').map(x=>Number(x.value)),startDate:$('#taskStartDate').value,endDate:$('#taskEndDate').value||null});
   function updateRule(){
     const rule=getRule(),once=$('#taskOneTime').checked;
     $('#taskUnlimited').disabled=once;if(once)$('#taskUnlimited').checked=false;
     const unlimited=$('#taskUnlimited').checked;
     $('#taskCycleFields').disabled=once;$('#taskCycleFields').classList.toggle('is-disabled',once);
     $('#taskCustomFields').hidden=rule.type!=='custom';$('#taskIntervalFields').hidden=rule.mode!=='interval';$('#taskWeekdaysFields').hidden=rule.mode!=='weekdays';
     $('#taskStartLabel').textContent=rule.type==='custom'&&rule.mode==='interval'&&!once?'第一個週期從哪天開始？':'開始日期';
     $('#taskRuleTitle').textContent=once?'只完成一次':E.taskScheduleLabel({recurrence:rule,unlimited});
     let text=once?'完成後移除任務，不會刪除收入紀錄。':'每個週期最多領取一次，未完成的次數不會累積。';
     if(!once&&rule.type==='daily')text='以手機的當地日期計算，每天 00:00 開始新的一次。';
     if(!once&&rule.type==='weekly')text='每週一到週日為一個週期，任選一天完成；下週一才可再領。';
     if(!once&&rule.type==='monthly')text='每月 1 日到月底為一個週期，任選一天完成；下月 1 日才可再領。';
     if(!once&&rule.type==='custom'&&rule.mode==='interval')text=`從開始日期起，每 ${rule.days||'？'} 天為一個週期，期間任選一天完成。不是「完成後再等 ${rule.days||'？'} 天」。`;
     if(!once&&rule.type==='custom'&&rule.mode==='weekdays')text=rule.weekdays.length?'只有勾選的星期可完成，各指定日最多一次；其他日子不補發。':'請至少勾選一個星期。';
     if(!once&&unlimited)text=rule.type==='custom'&&rule.mode==='weekdays'?'只在勾選的星期可不限次數完成；每次都需爸媽確認，不會自動發獎勵。':'從開始日期起，每次完成都可請爸媽確認獎勵，不受本期已完成次數限制。關閉後恢復每期一次，既有收入仍會計入。';
     $('#taskRuleText').textContent=text;
   }
   $$('#modalBody input, #modalBody select').forEach(el=>{el.addEventListener('input',()=>{dirty=true;updateRule();});el.addEventListener('change',()=>{dirty=true;updateRule();});});
   on('taskDaysMinus',()=>{const el=$('#taskDays');el.value=Math.max(1,(Number(el.value)||1)-1);dirty=true;updateRule();});
   on('taskDaysPlus',()=>{const el=$('#taskDays');el.value=Math.min(365,(Number(el.value)||1)+1);dirty=true;updateRule();});
   on('taskEndClear',()=>{const el=$('#taskEndDate');if(el.value){el.value='';dirty=true;updateRule();}});
   on('cancelTaskEdit',requestClose);
   on('saveTask',async()=>{
     const name=$('#taskName').value.trim(),reward=E.amount($('#taskReward').value),oneTime=$('#taskOneTime').checked,recurrence=getRule();
     if(!name)throw Error('請輸入任務名稱。');
     // One-off tasks keep a harmless daily rule; the disabled repeat controls do not apply.
     const rule=oneTime?{type:'daily',startDate:recurrence.startDate,...(recurrence.endDate?{endDate:recurrence.endDate}:{})}:recurrence; if(!rule.endDate)delete rule.endDate;
     const entry={...t,id:t?.id||uid('task'),name,reward,oneTime,unlimited:!oneTime&&$('#taskUnlimited').checked,recurrence:rule};E.validateTask(entry);
     await mutation(d=>{const q=d.piggies.find(x=>x.id===p.id);if(t)q.tasks=q.tasks.map(x=>x.id===id?entry:x);else q.tasks.push(entry);});
     dirty=false;closeModal();toast('任務已儲存。');
   });updateRule();
 }
 function renderStorage(){
  $('#parentContent').innerHTML=`<section class="card settings-section"><h3>帳本在這台裝置裡</h3><p>帳目、照片、任務及音效都能離線使用，不需要帳號。刪除 App、清除資料或遺失裝置仍可能遺失帳本，請另外保存完整備份。</p><div class="notice success">程式、圖片與音效已包含在安裝包內。</div><div class="small muted" id="spaceUsage" style="margin-top:12px"></div></section>
  <section class="card settings-section"><h3>備份與搬家</h3><p>單一備份包含全部存錢筒、帳目、照片、任務與聲音設定。備份沒有加密，請只交給信任的人。</p><div class="status-row"><div><b>上次產生備份</b><small>產生檔案後，仍需要你把它保存好。</small></div><span class="pill gray" id="lastBackup">${data.lastBackupAt?esc(new Date(data.lastBackupAt).toLocaleDateString('zh-TW')):'尚未備份'}</span></div><div class="btn-row" style="margin-top:14px"><button id="exportBackup" class="btn outline">匯出完整備份</button><button id="importBackup" class="btn outline">匯入備份</button></div><input id="backupFile" type="file" hidden><p class="form-note">支援舊版 .piggy.json、.piggy.txt 與符合格式的無副檔名備份。還原會取代本 App 的帳本，不會合併或再發獎勵。</p></section>
  <section class="card settings-section"><h3>從原網站搬過來</h3><p>原網站資料不會自動出現在 App。請先在原網站的「家長 → 備份與安裝」匯出完整備份，保存到裝置，再在這裡匯入。核對餘額、照片及任務之前，請保留原網站與備份。</p></section>
  <section class="card settings-section"><h3>隱私與版本</h3><p>不收集帳目或照片，不含廣告、追蹤或分析。選取的照片僅用於帳目及貼紙；匯出時由你決定保存位置或分享對象。系統裝置備份仍依你自己的裝置設定運作。</p><p>版本 5.3.3</p><p><a href="privacy.html">隱私政策</a> · <a href="support.html">聯絡與支援</a></p><p class="form-note">這是家庭教學帳本，不連接銀行、不轉移帳本中的真實存款；利息由家長約定。自願咖啡贊助另由 App Store／Google Play 處理。</p></section>`;
  on('exportBackup',exportBackup);on('importBackup',()=>$('#backupFile').click());
  $('#backupFile').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)importBackup(f).catch(errorMessage);});refreshStorage();
 }
 async function refreshStorage(){const token=renderId,i=await Promise.race([DB.info(),new Promise(r=>setTimeout(()=>r({usage:0}),2200))]);if(token!==renderId||!$('#spaceUsage'))return;$('#spaceUsage').textContent=i.usage?`目前約使用 ${(i.usage/1024/1024).toFixed(1)} MB（帳本與照片）。`:'';}
 async function installApp(){if(installPrompt){const prompt=installPrompt;installPrompt=null;await prompt.prompt();await prompt.userChoice;render();return;}modal('安裝到手機主畫面',`<p>請用手機的一般瀏覽器，打開你部署後的 HTTPS 網址。</p><div class="status-row"><div><b>Android · Chrome / Edge</b><small>打開瀏覽器選單，選「安裝應用程式」或「加入主畫面」。實際文字依瀏覽器而異。</small></div></div><div class="status-row"><div><b>iPhone · Safari</b><small>點分享，再選「加入主畫面」。</small></div></div><div class="notice">ChatGPT 的檔案預覽或 content:// 開啟方式，不是完整的 PWA 安裝環境。首次載入後，請確認家長設定裡的「離線使用」顯示已就緒。</div><button class="btn primary full" id="installHelpDone">我知道了</button>`);on('installHelpDone',closeModal);}
 async function dataURL(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('備份照片讀取失敗。'));r.readAsDataURL(blob);});}
 function blobFromDataURL(s){if(typeof s!=='string'||s.length>40000000)throw Error('備份照片格式或大小不正確。');const match=/^data:(image\/(?:png|jpeg|webp|gif|avif|bmp|heic|heif));base64,([A-Za-z0-9+/=\s]+)$/.exec(s);if(!match)throw Error('備份包含不支援的照片格式。');const binary=atob(match[2]);const bytes=new Uint8Array(binary.length);for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);return new Blob([bytes],{type:match[1]});}
 async function digest(obj){if(!crypto.subtle)return null;const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(obj)));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
 async function exportBackup(){
   modal('正在整理你的備份',`<p>把這台裝置上的所有存錢筒與照片，整理成一個檔案。資料不會上傳。</p>`);
   const snap=await DB.snapshot();if(!snap.state)throw Error('找不到本機帳本，沒有產生空白備份。');
   const media={};let total=0;for(const [id,b] of Object.entries(snap.media)){if(!(b instanceof Blob))throw Error('有一張照片無法讀取，請保留原資料。');total+=b.size;if(total>150*1024*1024)throw Error('照片量較大，請先在桌面瀏覽器備份，避免手機記憶體不足。');media[id]=await dataURL(b);}
   const exportedAt=new Date().toISOString(),backupData={...snap.state,lastBackupAt:exportedAt};
   const pkg={format:'piggy-backup',version:3,appVersion:'5.3.3',exportedAt,data:backupData,media};pkg.checksum=await digest({data:pkg.data,media});

   const text=JSON.stringify(pkg),names=B.filenames();
   if(native){
     modal('保存完整備份',`<p>${snap.state.piggies.length} 個存錢筒 · ${Object.keys(media).length} 張照片。請在系統選單選擇保存位置；取消不會改動帳本。</p><button id="nativeSaveBackup" class="btn primary full">選擇保存位置</button><p class="form-note">分享選單關閉不代表檔案已保存，請到選擇的位置確認。</p>`);
     on('nativeSaveBackup',async()=>{const button=$('#nativeSaveBackup');button.disabled=true;try{await globalThis.PiggyNative.shareBackup(text,names.json);if(Number(snap.state._revision||0)===Number(data._revision||0))await mutation(d=>{d.lastBackupAt=exportedAt;});toast('請到選擇的位置確認備份已保存。');}finally{if(button.isConnected)button.disabled=false;}});return;
   }
   const blob=new Blob([text],{type:'application/json;charset=utf-8'}),plain=new Blob([text],{type:'text/plain;charset=utf-8'});
   const url=URL.createObjectURL(blob),txtURL=URL.createObjectURL(plain);
   // A generated backup is not proof that the OS saved the file.
   if(Number(snap.state._revision||0)===Number(data._revision||0))await mutation(d=>{d.lastBackupAt=exportedAt;});
   modal('備份已產生，請下載保存',`<div class="backup-ready"><span class="tile-icon green">${icon('shield')}</span><h3>把回憶也一起收好</h3><p>${snap.state.piggies.length} 個存錢筒 · ${Object.keys(media).length} 張照片 · 約 ${(blob.size/1024/1024).toFixed(2)} MB</p>
    <div class="backup-file-card">${icon('book')}<div><span>建議保存的完整檔名</span><b id="backupFilename">${names.json}</b></div></div>
    <a class="btn primary full" id="backupDownload" download="${names.json}" href="${url}">${icon('download')}下載完整備份（.json）</a>
    <a class="btn outline full" id="backupDownloadText" download="${names.text}" href="${txtURL}">${icon('download')}下載手機相容版（.txt）</a>
    ${typeof window.showSaveFilePicker==='function'?'<button class="btn outline full" id="saveBackupAs">選擇位置儲存</button>':''}
    <div class="notice">兩種檔案內容相同，都有完整帳本和照片。手機清單只顯示文字文件時，可使用 .txt 版。舊的 .piggy 或無副檔名備份也能匯入，不必先改名。</div>
    <p class="form-note">下載後請到「下載」資料夾確認。只產生備份不等於已存到手機；檔案未加密，請勿公開上傳。</p><div id="backupSaveStatus" role="status" class="small muted"></div></div>`);
   for(const id of ['backupDownload','backupDownloadText'])$('#'+id).addEventListener('click',()=>{$('#backupSaveStatus').textContent='已交給瀏覽器下載，請檢查下載資料夾。';});
   const saveAs=$('#saveBackupAs');
   if(saveAs)saveAs.addEventListener('click',async()=>{
     try{const handle=await window.showSaveFilePicker({suggestedName:names.json,types:[{description:'存錢筒完整備份',accept:{'application/json':['.json']}}]});const stream=await handle.createWritable();await stream.write(blob);await stream.close();$('#backupSaveStatus').textContent='已寫入你選擇的檔案位置。';}
     catch(err){if(err.name==='AbortError'){$('#backupSaveStatus').textContent='已取消另存，可使用上方下載按鈕。';return;}errorMessage(err);}
   });
   // Kept alive for the page lifetime for Android download-manager handoff.
   window.addEventListener('pagehide',()=>{URL.revokeObjectURL(url);URL.revokeObjectURL(txtURL);},{once:true});
 }
 async function importBackup(file){
   if(file.size>200*1024*1024)throw Error('備份大於 200 MB，請改在桌面瀏覽器還原。');
   const pkg=B.parse(await file.text());
   if(pkg.checksum){const checksum=await digest({data:pkg.data,media:pkg.media||{}});if(checksum&&checksum!==pkg.checksum)throw Error('備份檔校驗不符，可能已損壞；沒有覆蓋目前資料。');}
   let incoming=normalize(pkg.data),media=[];
   for(const [id,value] of Object.entries(pkg.media||{}))media.push([id,blobFromDataURL(value)]);
   // Earlier web backups embedded sticker photos; migrate in memory before committing.
   for(const p of incoming.piggies){
     if(!p.createdAt)p.createdAt=(p.events||p.txns||[]).reduce((d,e)=>e.date<d?e.date:d,today());
     p.rateHistory||=[{id:uid('r'),date:p.createdAt,apr:p.apr??5}];
     p.settlement||={type:'monthly',day:1};
     if(typeof p.settlement==='string')p.settlement={type:p.settlement,day:1};
     for(const s of p.stickers){if(s.src&&!s.mediaId){s.mediaId=uid('m');media.push([s.mediaId,blobFromDataURL(s.src)]);delete s.src;}}
   }
   E.validateState(incoming);
   const keys=new Set(media.map(x=>x[0]));for(const p of incoming.piggies){for(const s of p.stickers)if(!keys.has(s.mediaId))throw Error('備份缺少一張貼紙照片，沒有覆蓋目前資料。');for(const e of p.events)for(const id of e.photoIds||[])if(!keys.has(id))throw Error('備份缺少一張記事照片，沒有覆蓋目前資料。');}
   const warnings=incoming.piggies.flatMap(p=>E.replay(p).warnings),events=incoming.piggies.reduce((n,p)=>n+p.events.length,0);
   modal('還原前，再確認一次',`<div class="backup-source">已選取：${esc(file.name||'未命名備份')}</div><p>這份備份包含 <b>${incoming.piggies.length}</b> 個存錢筒、<b>${events}</b> 筆手動帳目、<b>${media.length}</b> 張照片。</p><div class="notice warning"><b>將完整取代這台裝置目前的資料。</b><br>不是合併帳本；建議先把目前的資料匯出。驗證或儲存失敗時，不會先清空原帳本。</div>${warnings.length?`<div class="notice warning">原備份有 ${warnings.length} 個帳務警示；會保留原紀錄，還原後請到日記核對。</div>`:''}<div class="modal-actions"><button id="cancelImport" class="btn">取消</button><button id="confirmImport" class="btn danger">確認取代並還原</button></div>`);
   on('cancelImport',closeModal);on('confirmImport',async()=>{const button=$('#confirmImport');button.disabled=true;try{await mutation(()=>incoming,{media,replace:true});for(const url of mediaURLs.values())URL.revokeObjectURL(url);mediaURLs.clear();closeModal();navigate('home');toast('備份已還原，帳本與照片都已載入。');}finally{if(button.isConnected)button.disabled=false;}});
 }
 function decorate(){const p=current();editor={bankId:p.id,style:p.style,stickers:p.stickers.map(normalizedSticker),selected:p.stickers[0]?.id||null,newMedia:[],dirty:false,urls:new Map()};renderEditor();}
 function renderEditor(){if(!editor)return;const ed=editor;
   modal('裝飾我的存錢筒',`<p>照片像貼紙一樣貼上去。平常在首頁是固定的，只有這裡可以移動。</p><div class="decoration-board" id="decorationBoard"><img class="mascot" src="${image(ed.style)}" alt="存錢筒裝飾預覽"><div class="sticker-canvas" id="editorStickers">${ed.stickers.map(s=>stickerHTML(s,s.id===ed.selected)).join('')}</div></div><div class="small muted" style="text-align:center">拖曳移動 · 雙指縮放與旋轉 · 也可以用下面的按鈕</div><div class="editor-thumbs" id="stickerThumbs">${ed.stickers.map((s,i)=>`<button data-pick-sticker="${esc(s.id)}" class="${ed.selected===s.id?'selected':''}" aria-label="選取第 ${i+1} 張貼紙"><img data-media="${esc(s.mediaId)}" alt="第 ${i+1} 張貼紙"></button>`).join('')}</div><div class="editor-controls"><button data-transform="bigger" aria-label="放大貼紙">${icon('zoomIn')}放大</button><button data-transform="smaller" aria-label="縮小貼紙">${icon('zoomOut')}縮小</button><button data-transform="rotate" aria-label="旋轉貼紙">${icon('rotate')}旋轉</button><button data-transform="front" aria-label="貼紙移到最上層">${icon('layers')}最上層</button></div><label class="slider-label" for="stickerScale"><span>貼紙大小</span><span id="scaleLabel">100%</span></label><input id="stickerScale" type="range" min="0.25" max="2.5" step="0.05" value="1"><label class="slider-label" for="stickerRotation"><span>旋轉角度</span><span id="rotationLabel">0°</span></label><input id="stickerRotation" type="range" min="-180" max="180" step="1" value="0"><div class="section-row"><button id="toggleStickerShape" class="text-btn">切換圓形／圓角貼紙</button><button id="removeSticker" class="text-btn danger">${icon('trash')}移除這張</button></div><div class="photo-tools"><button class="btn outline" id="stickerCameraBtn">${icon('camera')}拍照</button><button class="btn outline" id="stickerGalleryBtn">${icon('photo')}選照片</button></div><input type="file" accept="image/*" capture="environment" id="stickerCamera" hidden><input type="file" accept="image/*" id="stickerGallery" hidden><div class="small muted" style="margin-top:8px">${ed.stickers.length} / 12 張貼紙 · 儲存前不會改動首頁。</div><div class="modal-actions"><button class="btn" id="cancelDecoration">取消</button><button class="btn primary" id="saveDecoration">儲存裝飾</button></div>`,{guard:()=>!ed.dirty||confirm('裝飾還沒儲存，確定放棄這次變更？')});
   const selected=()=>ed.stickers.find(s=>s.id===ed.selected);
   async function hydrateEditor(){for(const img of $('#modalBody').querySelectorAll('[data-media]')){const id=img.dataset.media;let url;const pair=ed.newMedia.find(x=>x[0]===id);if(pair){if(!ed.urls.has(id))ed.urls.set(id,URL.createObjectURL(pair[1]));url=ed.urls.get(id);}else url=await mediaURL(id);if(img.isConnected&&url)img.src=url;}}
   hydrateEditor().catch(errorMessage);
   function update(){const s=selected();$$('[data-sticker]').forEach(el=>{const t=ed.stickers.find(x=>x.id===el.dataset.sticker);el.classList.toggle('selected',t.id===ed.selected);el.style.left=t.x*100+'%';el.style.top=t.y*100+'%';el.style.transform=`scale(${t.scale}) rotate(${t.rot}deg)`;el.style.zIndex=Math.round(t.z);el.style.borderRadius=t.shape==='circle'?'50%':'16%';});$$('[data-pick-sticker]').forEach(b=>b.classList.toggle('selected',b.dataset.pickSticker===ed.selected));$$('[data-transform]').forEach(b=>b.disabled=!s);for(const id of ['stickerScale','stickerRotation','removeSticker','toggleStickerShape'])$('#'+id).disabled=!s;if(s){$('#stickerScale').value=s.scale;$('#stickerRotation').value=((s.rot+180)%360+360)%360-180;$('#scaleLabel').textContent=Math.round(s.scale*100)+'%';$('#rotationLabel').textContent=Math.round(s.rot)+'°';}}
   const select=id=>{ed.selected=id;update();};
   $$('[data-pick-sticker]').forEach(b=>b.onclick=()=>select(b.dataset.pickSticker));
   $$('[data-transform]').forEach(b=>b.onclick=()=>{const s=selected();if(!s)return;ed.dirty=true;const action=b.dataset.transform;if(action==='bigger')s.scale=Math.min(2.5,s.scale+.1);if(action==='smaller')s.scale=Math.max(.25,s.scale-.1);if(action==='rotate')s.rot=(s.rot+15)%360;if(action==='front')s.z=Math.max(0,...ed.stickers.map(x=>x.z))+1;update();});
   $('#stickerScale').oninput=e=>{const s=selected();if(s){s.scale=Number(e.target.value);ed.dirty=true;update();}};$('#stickerRotation').oninput=e=>{const s=selected();if(s){s.rot=Number(e.target.value);ed.dirty=true;update();}};
   on('toggleStickerShape',()=>{const s=selected();if(s){s.shape=s.shape==='circle'?'rounded':'circle';ed.dirty=true;update();}});
   on('removeSticker',()=>{if(!selected())return;ed.stickers=ed.stickers.filter(s=>s.id!==ed.selected);ed.selected=ed.stickers.at(-1)?.id||null;ed.dirty=true;renderEditor();});
   for(const el of $$('#editorStickers .sticker')){
     const s=ed.stickers.find(t=>t.id===el.dataset.sticker),pts=new Map();let baseline=null;
     function reset(){const a=[...pts.values()];baseline={x:s.x,y:s.y,scale:s.scale,rot:s.rot,one:a[0],center:a.length>=2?{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2}:null,dist:a.length>=2?Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y):0,angle:a.length>=2?Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x):0};}
     el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','選取並調整照片貼紙');
     el.addEventListener('focus',()=>select(s.id));
     el.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();select(s.id);s.x=Math.max(-.12,Math.min(.85,s.x+(e.key==='ArrowRight'?.01:e.key==='ArrowLeft'?-.01:0)));s.y=Math.max(-.12,Math.min(.85,s.y+(e.key==='ArrowDown'?.01:e.key==='ArrowUp'?-.01:0)));ed.dirty=true;update();});
     el.addEventListener('pointerdown',e=>{e.preventDefault();select(s.id);el.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});reset();});
     el.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId)||!baseline)return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});const a=[...pts.values()],size=$('#decorationBoard').getBoundingClientRect().width;
       if(a.length===1){s.x=baseline.x+(a[0].x-baseline.one.x)/size;s.y=baseline.y+(a[0].y-baseline.one.y)/size;}
       else{const dist=Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y),angle=Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x),center={x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2};s.scale=Math.max(.25,Math.min(2.5,baseline.scale*dist/Math.max(1,baseline.dist)));s.rot=baseline.rot+(angle-baseline.angle)*180/Math.PI;s.x=baseline.x+(center.x-baseline.center.x)/size;s.y=baseline.y+(center.y-baseline.center.y)/size;}
       s.x=Math.max(-.12,Math.min(.85,s.x));s.y=Math.max(-.12,Math.min(.85,s.y));ed.dirty=true;update();});
     const finish=e=>{pts.delete(e.pointerId);if(pts.size)reset();else baseline=null;};el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);el.addEventListener('lostpointercapture',finish);
   }
   for(const source of ['Camera','Gallery']){on('sticker'+source+'Btn',()=>$('#sticker'+source).click());$('#sticker'+source).addEventListener('change',async e=>{try{const f=e.target.files[0];e.target.value='';if(!f)return;if(ed.stickers.length>=12)throw Error('一個存錢筒最多 12 張貼紙。');const pair=await photoFromFile(f);ed.newMedia.push(pair);const s={id:uid('s'),mediaId:pair[0],x:.35,y:.44,scale:1,rot:0,z:Math.max(0,...ed.stickers.map(x=>x.z))+1,unit:'ratio',shape:'rounded'};ed.stickers.push(s);ed.selected=s.id;ed.dirty=true;renderEditor();}catch(err){errorMessage(err);}});}
   on('cancelDecoration',requestClose);on('saveDecoration',async()=>{const media=ed.newMedia.filter(([id])=>ed.stickers.some(s=>s.mediaId===id));await mutation(d=>{d.piggies.find(p=>p.id===ed.bankId).stickers=clone(ed.stickers);},{media});for(const url of ed.urls.values())URL.revokeObjectURL(url);closeModal();toast('裝飾已儲存，在首頁不會被誤拖動。');});update();
 }
 async function controllerVersion(){const controller=navigator.serviceWorker?.controller;if(!controller)return null;return new Promise(resolve=>{const channel=new MessageChannel();const timer=setTimeout(()=>{channel.port1.close();resolve(null);},1500);channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data?.version||null);};controller.postMessage({type:'VERSION'},[channel.port2]);});}
 async function checkOffline(){if(native){offlineReady=true;updateConnection();return;}try{if(!('caches'in window)||!await caches.has('piggy-pwa-v5.3.0')||await controllerVersion()!=='5.3.0'){offlineReady=false;return;}const c=await caches.open('piggy-pwa-v5.3.0');offlineReady=(await Promise.all(['index.html','app-v5.js','db-v5.js','engine-v5.js','backup-v5.js','audio-v5.js','audio/deposit.wav','audio/task.wav','ui-v5.css',...STYLES.map(s=>'assets/'+s.asset+'.webp')].map(p=>c.match(new URL(p,location.href).href)))).every(Boolean);}catch{offlineReady=false;}updateConnection();}
 function updateConnection(){if(native){const el=$('#connectionStatus');if(el)el.textContent='本機帳本 · 可離線使用';return;}const s=$('#connectionStatus');if(s)s.textContent=(navigator.onLine?'本機帳本':'目前離線')+' · '+(offlineReady?'離線資源已就緒':'離線資源準備中');if($('#offlineStatus'))$('#offlineStatus').textContent=offlineReady?'已就緒':'尚未就緒';}
 function offerUpdate(worker){if(!worker)return;$('#updateNotice').hidden=false;$('#applyUpdate').onclick=()=>{if($('#modal').open||pageDirty||busy){toast('請先儲存或關閉正在編輯的內容，再更新。');return;}updateRequested=true;worker.postMessage({type:'SKIP_WAITING'});};}
 async function registerPWA(){if(native){offlineReady=true;updateConnection();return;}if(!('serviceWorker'in navigator)||!window.isSecureContext){$('#globalNotice').hidden=false;$('#globalNotice').textContent='目前不是完整的 PWA 環境。請把整包部署到原本的 HTTPS 網站，再用瀏覽器開啟。';return;}
   try{swRegistration=await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'});if(swRegistration.waiting)offerUpdate(swRegistration.waiting);swRegistration.addEventListener('updatefound',()=>{const worker=swRegistration.installing;worker?.addEventListener('statechange',()=>{if(worker.state==='installed'){if(navigator.serviceWorker.controller)offerUpdate(worker);checkOffline();}});});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updateRequested)location.reload();else checkOffline();});await checkOffline();navigator.serviceWorker.ready.then(checkOffline);}catch(err){console.warn('離線服務註冊失敗',err);offlineReady=false;updateConnection();}
 }
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});window.addEventListener('appinstalled',()=>{installPrompt=null;toast('已加入主畫面。');});
 window.addEventListener('online',()=>{updateConnection();checkOffline();});window.addEventListener('offline',updateConnection);
 window.addEventListener('unhandledrejection',e=>{console.error(e.reason);errorMessage(e.reason);});
 document.addEventListener('visibilitychange',async()=>{if(document.visibilityState!=='visible'||!data||$('#modal').open||busy||pageDirty)return;try{const fresh=await DB.get('app','state');if(fresh&&Number(fresh._revision||0)!==Number(data._revision||0)){data=normalize(fresh);E.validateState(data);}await render();}catch(err){errorMessage(err);}});
 async function boot(){try{
   await DB.open();const state=await DB.get('app','state');
   if(state){data=normalize(state);E.validateState(data);}else{data=seed();await DB.commit(data,0);}
   if('BroadcastChannel'in window){channel=new BroadcastChannel('piggy-growth-changes');channel.onmessage=async()=>{try{if(busy||$('#modal').open||pageDirty){toast('另一個分頁有更新；目前的變更儲存時會先檢查衝突。');return;}const fresh=await DB.get('app','state');if(fresh){data=normalize(fresh);E.validateState(data);await render();}}catch(err){errorMessage(err);}};}
   if(history.state?.piggy){route=history.state.route;parentTab=history.state.parentTab;spare=Boolean(history.state.modal||history.state.spare);}else history.replaceState(here(),'');
   await render();await registerPWA();
 }catch(err){console.error('無法開啟本機帳本',err);$('#tabbar').innerHTML='';$('#page').innerHTML=`<section class="card empty"><img src="assets/pink.webp" alt=""><h2>先保護你的原始資料</h2><p>本機帳本目前無法正常開啟。沒有清空資料，也沒有改成空白帳本。</p><div class="notice error">${esc(err.message)}</div><button class="btn primary" id="retryBoot">重新載入</button><p class="small muted" style="margin-top:14px">請使用一般瀏覽模式與原本的 HTTPS 網址。不要先清除網站資料。</p></section>`;on('retryBoot',()=>location.reload());}
 }
 window.addEventListener('piggy-back',()=>{if(busy)return;if(!data){window.dispatchEvent(new Event('piggy-exit'));return;}stepBack();});
 window.addEventListener('piggy-background',()=>sound.stop());
 boot();
})();
