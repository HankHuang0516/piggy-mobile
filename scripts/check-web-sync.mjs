// 發版前必跑：npm run check:web
// 網頁版和 App 要同步（Hank 2026-12-31）。比對線上網頁版和 App 的計算引擎、備份格式、資料庫、
// 以及功能；不一樣就列出來並失敗。只讀公開網頁，不送任何資料。
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const SITE=process.env.PIGGY_WEB_URL||'https://hank-app01-save-money.netlify.app/';
const FILES=['engine-v5.js','backup-v5.js','db-v5.js','app-v5.js'],bad=[],note=[];
const get=async f=>{const r=await fetch(new URL(f,SITE),{headers:{'cache-control':'no-cache'}});if(!r.ok)throw Error(`讀不到線上 ${f}（${r.status}）`);return r.text();};
const web=Object.fromEntries(await Promise.all(FILES.map(async f=>[f,await get(f)])));
const app=Object.fromEntries(await Promise.all(FILES.map(async f=>[f,await readFile(new URL('../web/'+f,import.meta.url),'utf8')])));
const load=s=>{const module={exports:{}};vm.runInNewContext(s,{module,structuredClone,Intl});return module.exports;};
const version=s=>/v(5\.\d+\.\d+)/.exec(s)?.[1]||'不明',code=s=>s.replace(/\/\*[\s\S]*?\*\//g,'').replace(/^\s*\/\/.*$/gm,'').replace(/\s+/g,' ');
for(const [f,name] of [['engine-v5.js','計算與檢查規則'],['backup-v5.js','備份格式'],['db-v5.js','資料庫']])
  if(code(web[f])!==code(app[f]))bad.push(`${name}（${f}）不一樣`);
// 只有一邊有的計算功能
const A=load(app['engine-v5.js']),W=load(web['engine-v5.js']);
for(const k of Object.keys(W))if(!(k in A))bad.push(`App 少了網頁版的 ${k}`);
for(const k of Object.keys(A))if(!(k in W))bad.push(`網頁版少了 App 的 ${k}`);
// 畫面上只有一邊有的欄位或按鈕；安裝、離線快取、系統分享等平台專用的除外
const ids=s=>new Set([...s.matchAll(/id="([A-Za-z]+)"/g)].map(m=>m[1]));
const ONLY={web:['installApp','installHelpDone','checkUpdates','offlineDescription','offlineStatus','persistStatus','protectStorage'],app:['coffeeSupport','nativeSaveBackup','lastBackup']};
const a=ids(app['app-v5.js']),w=ids(web['app-v5.js']);
for(const k of w)if(!a.has(k)&&!ONLY.web.includes(k))bad.push(`App 畫面少了 ${k}`);
for(const k of a)if(!w.has(k)&&!ONLY.app.includes(k))bad.push(`網頁版畫面少了 ${k}`);
// 網頁版能存的每一種週期，App 都要收
const sample=t=>({schema:3,current:0,piggies:[{id:'p',name:'測',age:6,createdAt:'2026-01-01',settlement:{type:'monthly',day:1},rateHistory:[{date:'2026-01-01',apr:5}],events:[],wishes:[],stickers:[],tasks:[{id:'t',name:'測',reward:1,oneTime:false,recurrence:{type:t,mode:'interval',days:3,weekdays:[1],startDate:'2026-01-01'}}]}]});
const types=[...(/\.map\(\(\[key,name\]\)=>`<label><input type="radio" name="taskCycle"/.exec(web['app-v5.js'])?web['app-v5.js'].slice(0,web['app-v5.js'].indexOf('name="taskCycle" value')).split('${[[').pop():'').matchAll(/'([a-z]+)','/g)].map(m=>m[1]);
if(types.length<4)bad.push('讀不出網頁版有哪些週期，請人工比對');
for(const t of types){const d=sample(t);try{for(const p of d.piggies)A.migrateWebTasks?.(p);A.validateState(d);}catch(e){bad.push(`App 匯不進網頁版的「${t}」任務：${e.message}`);}}
note.push(`線上網頁版 ${version(web['app-v5.js'])}，App ${version(app['app-v5.js'])}；檢查的週期：${types.join('、')}`);
console.log(note.join('\n'));
if(bad.length){console.error('網頁版和 App 不同步：\n- '+bad.join('\n- ')+'\n先補齊，或確認另一邊的更新已排好再發版。');process.exit(1);}
console.log('網頁版和 App 同步。');
