/* v5.2.0 — optional UI feedback. NEVER reads or writes the account ledger.
 * Prepare in the button's user gesture; complete only AFTER the DB commit.
 * Every path resolves a status; audio failures must not reject a cash operation.
 */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.PiggySound=factory();
})(globalThis,function(){
 'use strict';
 const ASSETS=Object.freeze({deposit:'audio/deposit.wav',task:'audio/task.wav'});
 const DEFAULTS=Object.freeze({enabled:false,volume:0.3});
 function normalizeSettings(raw){
   const v=typeof raw?.volume==='number'&&Number.isFinite(raw.volume)?raw.volume:DEFAULTS.volume;
   return {enabled:raw?.enabled===true,volume:Math.min(1,Math.max(0,v))};
 }
 function createController(env=globalThis){
   let settings=normalizeSettings(),ctx=null,gain=null,epoch=0,disposed=false,active=null;
   const pending=new Map(),buffers=new Map(),tickets=new WeakSet(),seen=new Set();
   const now=()=>env.performance?.now?.()??Date.now();
   const hidden=()=>env.document?.visibilityState==='hidden';
   const timer=env.setTimeout?.bind(env)||setTimeout,clear=env.clearTimeout?.bind(env)||clearTimeout;
   const status=reason=>({played:false,reason});
   // Bounded waits also handle browsers that leave resume() pending indefinitely.
   function bounded(p,ms){return new Promise((resolve,reject)=>{
     const id=timer(()=>reject(Error('audio-timeout')),ms);
     Promise.resolve(p).then(v=>{clear(id);resolve(v);},e=>{clear(id);reject(e);});
   });}
   function halt(){if(active){try{active.stop();}catch{}try{active.disconnect();}catch{}active=null;}}
   function stop(){epoch++;halt();}
   function setGain(value){try{
     const param=gain?.gain;if(!param)return;
     if(typeof param.setTargetAtTime==='function')param.setTargetAtTime(value,ctx.currentTime,.008);
     else param.value=value;
   }catch{}}
   function configure(raw){
     const next=normalizeSettings(raw);
     if(next.enabled!==settings.enabled||next.volume===0&&settings.volume!==0)stop();
     settings=next;setGain(settings.volume);return {...settings};
   }
   function ensureContext(){
     if(ctx&&ctx.state!=='closed')return ctx;
     const C=env.AudioContext||env.webkitAudioContext;if(!C)throw Error('unsupported');
     ctx=new C();gain=ctx.createGain();gain.gain.value=settings.volume;gain.connect(ctx.destination);
     buffers.clear();pending.clear();return ctx;
   }
   async function load(kind,c){
     if(buffers.has(kind))return buffers.get(kind);
     if(pending.has(kind))return pending.get(kind);
     const work=(async()=>{
       const abort=typeof env.AbortController==='function'?new env.AbortController():null;
       const timeout=timer(()=>abort?.abort(),2800);
       try{
         if(typeof env.fetch!=='function')throw Error('unavailable');
         const res=await bounded(env.fetch(ASSETS[kind],{credentials:'same-origin',...(abort?{signal:abort.signal}:{})}),2800);
         // iOS Capacitor serves media with URLResponse (no HTTP status).
         // Accept status 0 only for this native app's exact bundled audio URL.
         let bundledMedia=false;
         if(res.status===0&&env.Capacitor?.isNativePlatform?.()===true&&
            env.location?.protocol==='capacitor:'&&env.location?.hostname==='localhost'){
           try{bundledMedia=res.url===new URL(ASSETS[kind],env.location.href).href;}catch{}
         }
         if(!res.ok&&!bundledMedia)throw Error('missing-sound');
         const bytes=await bounded(res.arrayBuffer(),2800);
         const buffer=await bounded(c.decodeAudioData(bytes),2800);
         if(c===ctx)buffers.set(kind,buffer);
         return buffer;
       }finally{clear(timeout);}
     })();
     pending.set(kind,work);
     try{return await work;}finally{if(pending.get(kind)===work)pending.delete(kind);}
   }
   function prepare(kind,{preview=false}={}){
     if(disposed||!Object.hasOwn(ASSETS,kind)||hidden()||settings.volume===0||(!preview&&!settings.enabled))return null;
     let c,resume;
     try{
       c=ensureContext();
       // This call is synchronous within the click/change listener, before DB awaits.
       resume=c.state==='running'?Promise.resolve():c.resume();
     }catch{return null;}
     const ticket={kind,preview,epoch,created:now(),used:false,context:c};
     tickets.add(ticket);
     ticket.ready=Promise.all([bounded(resume,1400),load(kind,c)])
       .then(([,buffer])=>({ok:true,buffer}),()=>({ok:false}));
     return ticket;
   }
   async function complete(ticket,eventKey){
     try{
       if(!ticket||!tickets.has(ticket)||ticket.used)return status('not-armed');
       ticket.used=true;
       if(!ticket.preview){
         if(typeof eventKey!=='string'||!eventKey||seen.has(eventKey))return status('duplicate');
         seen.add(eventKey);if(seen.size>512)seen.delete(seen.values().next().value);
       }
       const valid=()=>!disposed&&ticket.epoch===epoch&&!hidden()&&settings.volume>0&&(ticket.preview||settings.enabled)&&now()-ticket.created<=3200;
       if(!valid())return status('cancelled');
       const remaining=Math.max(1,3200-(now()-ticket.created));
       let loaded;try{loaded=await bounded(ticket.ready,remaining);}catch{return status('unavailable');}
       if(!loaded.ok)return status('unavailable');
       if(!valid()||ticket.context!==ctx||ctx?.state!=='running')return status('cancelled');
       // No queue and no double sound. A new feedback replaces a still-playing one.
       halt();setGain(settings.volume);
       const source=ctx.createBufferSource();source.buffer=loaded.buffer;source.connect(gain);
       source.onended=()=>{try{source.disconnect();}catch{}if(active===source)active=null;};
       active=source;source.start(0);
       return {played:true,reason:ticket.preview?'preview':'committed',kind:ticket.kind};
     }catch{halt();return status('unavailable');}
   }
   // Explicit previews may play while operation sounds are off. They never enable
   // the preference or create an account entry. No automatic preview on toggling.
   function preview(kind){return complete(prepare(kind,{preview:true}));}
   function supported(){return typeof(env.AudioContext||env.webkitAudioContext)==='function';}
   function background(){if(hidden()){stop();try{Promise.resolve(ctx?.suspend?.()).catch(()=>{});}catch{}}}
   function pagehide(){stop();try{Promise.resolve(ctx?.suspend?.()).catch(()=>{});}catch{}}
   env.document?.addEventListener?.('visibilitychange',background);
   env.addEventListener?.('pagehide',pagehide);
   function dispose(){disposed=true;stop();env.document?.removeEventListener?.('visibilitychange',background);env.removeEventListener?.('pagehide',pagehide);try{Promise.resolve(ctx?.close?.()).catch(()=>{});}catch{}}
   return {configure,prepare,complete,preview,stop,supported,dispose,settings:()=>({...settings})};
 }
 return {ASSETS,DEFAULTS,normalizeSettings,createController};
});
