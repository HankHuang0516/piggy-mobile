const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');
const modulePromise=import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync('coffee-controller.js')).toString('base64'));
async function fixture(overrides={}){
 const {CoffeeController}=await modulePromise;let callback,calls=0;
 const api={addListener:async(_,fn)=>{callback=fn},product:async()=>({status:'ready',price:'NT$60'}),reconcile:async()=>({status:'idle'}),purchase:async()=>{calls++;return {status:'launched'}},...overrides};
 const c=new CoffeeController(api);await c.start();return {c,api,emit:s=>callback({status:s}),calls:()=>calls};
}
test('localized price comes from store, loading cannot buy',async()=>{const {CoffeeController}=await modulePromise;let calls=0;const c=new CoffeeController({purchase:async()=>calls++});await c.buy();assert.equal(calls,0);const f=await fixture();assert.equal(f.c.price,'NT$60')});
test('offline or unknown price cannot purchase',async()=>{for(const response of [{status:'ready',price:''},{status:'unavailable'}]){const f=await fixture({product:async()=>response});await f.c.buy();assert.equal(f.calls(),0);assert.equal(f.c.status,'unavailable')}const f=await fixture({product:async()=>{throw Error('offline')}});assert.equal(f.c.status,'unavailable')});
test('rapid taps launch only once, launch is not success',async()=>{const f=await fixture();await Promise.all([f.c.buy(),f.c.buy(),f.c.buy()]);assert.equal(f.calls(),1);assert.equal(f.c.status,'purchasing')});
test('cancel and failure never count as success; retry permitted',async()=>{for(const status of ['cancelled','failed']){const f=await fixture();await f.c.buy();f.emit(status);assert.equal(f.c.status,status);assert.equal(f.c.busy,false);await f.c.buy();assert.equal(f.calls(),2)}});
test('pending prevents repurchase, reconcile can resolve pending',async()=>{const f=await fixture();await f.c.buy();f.emit('pending');await f.c.buy();assert.equal(f.calls(),1);f.api.reconcile=async()=>({status:'pending'});await f.c.reconcile();assert.equal(f.c.status,'pending');f.emit('success');await f.c.buy();assert.equal(f.calls(),2)});
test('verified success event is not overwritten by purchase promise',async()=>{const f=await fixture();f.api.purchase=async()=>{f.emit('success');return {status:'completed'}};await f.c.buy();assert.equal(f.c.status,'success');assert.equal(f.c.busy,false)});
test('unverified completion alone cannot show success',async()=>{const f=await fixture({purchase:async()=>({status:'completed'})});await f.c.buy();assert.notEqual(f.c.status,'success')});
test('store price change requires fresh explicit action',async()=>{const f=await fixture({purchase:async()=>({status:'priceChanged'})});await f.c.buy();assert.equal(f.c.status,'priceChanged');assert.equal(f.c.price,'');await f.c.refresh();assert.equal(f.c.status,'ready')});
test('late price response cannot replace pending transaction',async()=>{let resolve;const f=await fixture();f.api.product=()=>new Promise(r=>resolve=r);const p=f.c.refresh();f.emit('pending');resolve({status:'ready',price:'NT$60'});await p;assert.equal(f.c.status,'pending')});

test('missing store reply times out without exposing a price',async()=>{const {CoffeeController}=await modulePromise;const c=new CoffeeController({product:()=>new Promise(()=>{})},()=>{},20);await c.refresh();assert.equal(c.status,'unavailable');assert.equal(c.price,'')});
test('foreground reconcile cannot unlock an active payment sheet',async()=>{const f=await fixture();await f.c.buy();await f.c.reconcile();assert.equal(f.c.busy,true);assert.equal(f.c.status,'purchasing');await f.c.buy();assert.equal(f.calls(),1)});
