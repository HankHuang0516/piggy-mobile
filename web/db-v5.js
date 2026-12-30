/* Keep v4's database, version, stores and state key. Never clear on upgrade. */
(function(root){
 'use strict';
 const NAME='piggy-growth-db', VERSION=1;let db;
 function open(){return new Promise((resolve,reject)=>{
   const r=indexedDB.open(NAME,VERSION);
   r.onupgradeneeded=()=>{const d=r.result;for(const s of ['app','media'])if(!d.objectStoreNames.contains(s))d.createObjectStore(s);};
   r.onsuccess=()=>{db=r.result;db.onversionchange=()=>db.close();resolve(db);};
   r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('請先關閉其他開著此 App 的分頁，再重新載入。'));
 });}
 function get(store,key){return new Promise((resolve,reject)=>{const r=db.transaction(store,'readonly').objectStore(store).get(key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 function allMedia(){return new Promise((resolve,reject)=>{const result={};const tx=db.transaction('media','readonly'),r=tx.objectStore('media').openCursor();r.onsuccess=()=>{const c=r.result;if(c){result[c.key]=c.value;c.continue();}};tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);});}
 // Check optimistic revision and commit state + new photos in ONE transaction.
 function commit(state, expectedRevision, media=[], replaceMedia=false){return new Promise((resolve,reject)=>{
   const tx=db.transaction(['app','media'],'readwrite');let cause=null;const a=tx.objectStore('app'),m=tx.objectStore('media');
   const r=a.get('state');r.onsuccess=()=>{
     const old=r.result,rev=Number(old?._revision||0);
     if(expectedRevision!==null&&rev!==expectedRevision){cause=Error('另一個分頁已更新帳本。請重新載入後再操作，避免覆蓋新紀錄。');tx.abort();return;}
     // Save the original v4 state once for recovery; media stays in the same store.
     if(old&&!old.uiVersion){const b=a.get('snapshot:before-v5');b.onsuccess=()=>{if(!b.result)a.put(old,'snapshot:before-v5');};}
     state._revision=rev+1;state.uiVersion=5;
     if(replaceMedia)m.clear();
     for(const [key,blob] of media)m.put(blob,key);
     a.put(state,'state');
   };
   tx.oncomplete=()=>resolve(state);tx.onerror=()=>reject(cause||tx.error||Error('本機儲存失敗。'));tx.onabort=()=>reject(cause||tx.error||Error('儲存已中止，原始資料未更動。'));
 });}
 async function info(){let persisted=null,usage=0,quota=0;
   try{if(navigator.storage?.persisted)persisted=await navigator.storage.persisted();}catch{}
   try{if(navigator.storage?.estimate){const e=await navigator.storage.estimate();usage=e.usage||0;quota=e.quota||0;}}catch{}
   return {persisted,usage,quota};
 }
 async function protect(){if(!navigator.storage?.persist)return null;try{return await navigator.storage.persist();}catch{return null;}}
 function snapshot(){return new Promise((resolve,reject)=>{
   const tx=db.transaction(['app','media'],'readonly'),media={};let state;
   const a=tx.objectStore('app').get('state');a.onsuccess=()=>state=a.result;
   const r=tx.objectStore('media').openCursor();r.onsuccess=()=>{const c=r.result;if(c){media[c.key]=c.value;c.continue();}};
   tx.oncomplete=()=>resolve({state,media});tx.onerror=()=>reject(tx.error);
 });}
 root.PiggyDB={NAME,VERSION,open,get,allMedia,snapshot,commit,info,protect};
})(globalThis);
