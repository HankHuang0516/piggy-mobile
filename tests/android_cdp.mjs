import {execFileSync} from 'node:child_process';
const adb=process.env.ADB||'adb',serial=process.env.SIM_MANAGER_SERIAL;
const run=(...a)=>execFileSync(adb,['-s',serial,...a],{encoding:'utf8'}).trim();
const pid=run('shell','pidof','com.hankhuang.piggygrowth.dev');
const line=run('shell','cat','/proc/net/unix').split('\n').find(l=>l.includes('webview_devtools_remote_'+pid));
const port=run('forward','tcp:0','localabstract:'+line.split('@')[1]);
try{
 const list=await(await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 const ws=new WebSocket(list[0].webSocketDebuggerUrl);
 const result=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{ws.close();reject(Error('CDP timeout'))},15000);
  ws.onopen=()=>ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:"Promise.resolve("+process.argv[2]+")",returnByValue:true,awaitPromise:true}}));
  ws.onmessage=e=>{const r=JSON.parse(e.data);if(r.id===1){clearTimeout(timer);ws.close();if(r.error||r.result?.exceptionDetails)reject(Error(JSON.stringify(r)));else resolve(r.result.result.value)}};
  ws.onerror=reject;
 });console.log(JSON.stringify(result??null));
}finally{run('forward','--remove','tcp:'+port)}
