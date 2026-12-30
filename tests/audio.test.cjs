'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const S=require('../web/audio-v5.js');
function harness(options={}){
 let clock=0;const calls={created:0,resumes:0,fetch:[],start:[],stop:0,gain:[],decoded:0,closed:0,suspended:0};
 const events={},docEvents={};
 class Context{
   constructor(){if(options.constructorThrows)throw Error('device unavailable');this.state=options.running?'running':'suspended';this.currentTime=0;this.destination={};calls.created++;}
   resume(){calls.resumes++;if(options.resumeFails)return Promise.reject(Error('NotAllowed'));if(options.resumeHangs)return new Promise(()=>{});this.state='running';return Promise.resolve();}
   suspend(){calls.suspended++;this.state='suspended';return Promise.resolve();}
   close(){calls.closed++;this.state='closed';return Promise.resolve();}
   createGain(){return {gain:{value:0,setTargetAtTime:v=>calls.gain.push(v)},connect(){}};}
   decodeAudioData(bytes){calls.decoded++;if(options.decodeFails)return Promise.reject(Error('bad bytes'));return Promise.resolve({duration:.64,byteLength:bytes.byteLength});}
   createBufferSource(){return {buffer:null,connect(){},disconnect(){},start(){if(options.startFails)throw Error('output unavailable');calls.start.push(this);},stop(){calls.stop++;}};}
 }
 const env={AudioContext:Context,AbortController,performance:{now:()=>clock},
   setTimeout:(fn,ms)=>setTimeout(fn,options.fastTimeouts?Math.min(ms,6):ms),clearTimeout,
   fetch:async url=>{calls.fetch.push(url);if(options.fetchThrows)throw Error('offline/missing');if(options.fetchHangs)return new Promise(()=>{});return new Response(new Uint8Array([1,2,3]),{status:options.missing?404:200});},
   document:{visibilityState:'visible',addEventListener:(n,f)=>docEvents[n]=f,removeEventListener:n=>delete docEvents[n]},
   addEventListener:(n,f)=>events[n]=f,removeEventListener:n=>delete events[n]};
 if(options.unsupported)delete env.AudioContext;
 if(options.webkit){env.webkitAudioContext=env.AudioContext;delete env.AudioContext;}
 const c=S.createController(env);
 return {c,calls,env,enable:()=>c.configure({enabled:true,volume:.3}),time:n=>clock=n,hide:()=>{env.document.visibilityState='hidden';docEvents.visibilitychange?.();},show:()=>{env.document.visibilityState='visible';docEvents.visibilitychange?.();},pagehide:()=>events.pagehide?.()};
}
const wait=()=>new Promise(r=>setTimeout(r,0));
test('audio defaults are muted and 30%, including malformed legacy settings',()=>{
 assert.deepEqual(S.normalizeSettings(),{enabled:false,volume:.3});assert.deepEqual(S.normalizeSettings({enabled:'true',volume:'90'}),{enabled:false,volume:.3});
 assert.deepEqual(S.normalizeSettings({enabled:true,volume:NaN}),{enabled:true,volume:.3});
});
test('audio volume clamps between 0 and 1',()=>{assert.equal(S.normalizeSettings({volume:500}).volume,1);assert.equal(S.normalizeSettings({volume:-1}).volume,0);});
test('no audio context, request or playback at boot/configure',()=>{const h=harness();h.c.configure({enabled:true,volume:.3});assert.equal(h.calls.created,0);assert.equal(h.calls.fetch.length,0);});
test('muted and zero-volume operations do not create context',async()=>{const h=harness();assert.equal(h.c.prepare('deposit'),null);h.c.configure({enabled:true,volume:0});assert.equal(h.c.prepare('task'),null);assert.equal((await h.c.complete(null,'e')).played,false);assert.equal(h.calls.created,0);});
test('prepare resumes in the same call stack but never plays on its own',async()=>{const h=harness();h.enable();const t=h.c.prepare('deposit');assert.equal(h.calls.resumes,1);assert.equal(h.calls.created,1);await t.ready;assert.equal(h.calls.start.length,0);});
test('a committed deposit plays once and repeated completion cannot replay',async()=>{const h=harness();h.enable();const t=h.c.prepare('deposit');const a=await h.c.complete(t,'bank:e1');assert.equal(a.kind,'deposit');assert.equal(a.played,true);assert.equal((await h.c.complete(t,'bank:e1')).played,false);assert.equal(h.calls.start.length,1);});
test('distinct tickets for the same ledger event cannot double play',async()=>{const h=harness();h.enable();await h.c.complete(h.c.prepare('deposit'),'b:1');assert.equal((await h.c.complete(h.c.prepare('deposit'),'b:1')).reason,'duplicate');assert.equal(h.calls.start.length,1);});
test('tasks request only the task sample, not the deposit sample',async()=>{const h=harness();h.enable();const out=await h.c.complete(h.c.prepare('task'),'b:t');assert.equal(out.kind,'task');assert.deepEqual(h.calls.fetch,['audio/task.wav']);});
test('different banks and events are independent and do not overlap',async()=>{const h=harness();h.enable();await h.c.complete(h.c.prepare('deposit'),'a:1');await h.c.complete(h.c.prepare('deposit'),'b:1');assert.equal(h.calls.start.length,2);assert.equal(h.calls.stop,1);});
test('sample buffers are reused in the same context',async()=>{const h=harness();h.enable();await h.c.complete(h.c.prepare('deposit'),'b:1');await h.c.complete(h.c.prepare('deposit'),'b:2');assert.equal(h.calls.decoded,1);assert.equal(h.calls.fetch.length,1);});
test('explicit preview works with operation sounds off without changing preference',async()=>{const h=harness();assert.equal((await h.c.preview('deposit')).played,true);assert.equal(h.c.settings().enabled,false);assert.equal(h.c.prepare('deposit'),null);});
test('stop preview stops current output and cancels any pending ticket',async()=>{const h=harness();h.enable();await h.c.preview('deposit');const t=h.c.prepare('task');h.c.stop();assert.equal((await h.c.complete(t,'b:1')).played,false);assert.equal(h.calls.stop,1);});
test('turning off cancels prepared audio even when later re-enabled',async()=>{const h=harness();h.enable();const t=h.c.prepare('deposit');h.c.configure({enabled:false,volume:.3});h.enable();assert.equal((await h.c.complete(t,'b:1')).played,false);});
test('volume zero silences current feedback and cancels pending playback',async()=>{const h=harness();h.enable();await h.c.preview('deposit');const t=h.c.prepare('task');h.c.configure({enabled:true,volume:0});assert.equal(h.calls.stop,1);assert.equal((await h.c.complete(t,'b:1')).played,false);});
test('volume updates use gain and never create new sound',async()=>{const h=harness();h.enable();await h.c.preview('task');h.c.configure({enabled:true,volume:.6});assert.equal(h.calls.gain.at(-1),.6);assert.equal(h.calls.start.length,1);});
test('hiding the page prevents pending playback after returning',async()=>{const h=harness();h.enable();const t=h.c.prepare('deposit');h.hide();h.show();assert.equal((await h.c.complete(t,'b:1')).played,false);assert.equal(h.calls.start.length,0);});
test('background pages cannot arm a new sound',()=>{const h=harness();h.enable();h.hide();assert.equal(h.c.prepare('deposit'),null);assert.equal(h.calls.created,0);});
test('pagehide stops current playback; no background ringing',async()=>{const h=harness();await h.c.preview('task');h.pagehide();assert.equal(h.calls.stop,1);assert.equal(h.calls.suspended,1);});
test('very slow bookkeeping does not result in a queued late sound',async()=>{const h=harness();h.enable();const t=h.c.prepare('deposit');h.time(3300);assert.equal((await h.c.complete(t,'b:1')).played,false);});
test('unsupported audio context resolves quietly',async()=>{const h=harness({unsupported:true});h.enable();assert.equal(h.c.supported(),false);assert.equal((await h.c.complete(h.c.prepare('deposit'),'b:1')).played,false);});
test('webkitAudioContext fallback supports older Safari API naming',async()=>{const h=harness({webkit:true});h.enable();assert.equal((await h.c.complete(h.c.prepare('deposit'),'b:1')).played,true);});
for(const flag of ['constructorThrows','resumeFails','decodeFails','fetchThrows','missing','startFails']){
 test(`${flag}: sound failure returns a status rather than rejecting a cash action`,async()=>{const h=harness({[flag]:true});h.enable();const out=await h.c.complete(h.c.prepare('deposit'),'b:1');assert.equal(out.played,false);});
}
for(const flag of ['resumeHangs','fetchHangs']){
 test(`${flag}: hanging browser or network is time-bounded`,async()=>{const h=harness({[flag]:true,fastTimeouts:true});h.enable();const out=await h.c.complete(h.c.prepare('deposit'),'b:1');assert.equal(out.played,false);});
}
test('unknown kinds and fake tickets are ignored',async()=>{const h=harness();h.enable();assert.equal(h.c.prepare('__proto__'),null);assert.equal((await h.c.complete({},'b:1')).played,false);});
test('disposed controller never creates playback',async()=>{const h=harness();await h.c.preview('deposit');h.c.dispose();assert.equal(h.calls.closed,1);assert.equal((await h.c.preview('task')).played,false);});
for(const [name,duration]of [['deposit',.64],['task',.84]]){
 test(`${name} shipped WAV is real non-clipped PCM, correct duration with quiet boundaries`,()=>{
   const b=fs.readFileSync(path.join(__dirname,'../web/audio/'+name+'.wav'));
   assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE');
   assert.equal(b.readUInt16LE(22),1);assert.equal(b.readUInt32LE(24),44100);assert.equal(b.readUInt16LE(34),16);
   const count=b.readUInt32LE(40)/2;assert.ok(Math.abs(count/44100-duration)<.001);
   let peak=0,energy=0;for(let i=44;i<b.length;i+=2){const v=b.readInt16LE(i);peak=Math.max(peak,Math.abs(v));energy+=v*v;}
   assert.ok(peak>5000&&peak<32767);assert.ok(energy>0);assert.equal(b.readInt16LE(44),0);assert.equal(b.readInt16LE(b.length-2),0);
 });
}

for (const scenario of [
 {name:'native bundled media', native:true, scheme:'capacitor:', host:'localhost', status:0, url:'capacitor://localhost/audio/deposit.wav', pass:true},
 {name:'web opaque response', native:false, scheme:'https:', host:'localhost', status:0, url:'https://localhost/audio/deposit.wav', pass:false},
 {name:'native remote redirect', native:true, scheme:'capacitor:', host:'localhost', status:0, url:'https://example.com/audio/deposit.wav', pass:false},
 {name:'native missing audio', native:true, scheme:'capacitor:', host:'localhost', status:404, url:'capacitor://localhost/audio/deposit.wav', pass:false},
 {name:'non-local capacitor host', native:true, scheme:'capacitor:', host:'other', status:0, url:'capacitor://other/audio/deposit.wav', pass:false},
]) {
 test(scenario.name,async()=>{
  const h=harness({running:true});
  h.env.Capacitor={isNativePlatform:()=>scenario.native};
  h.env.location={protocol:scenario.scheme,hostname:scenario.host,href:scenario.scheme+'//'+scenario.host+'/index.html'};
  h.env.fetch=async()=>({ok:false,status:scenario.status,url:scenario.url,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer});
  const result=await h.c.preview('deposit');assert.equal(result.played,scenario.pass);
  assert.equal(h.calls.decoded,scenario.pass?1:0);
 });
}
