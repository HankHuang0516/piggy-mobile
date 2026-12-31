import {setupCoffee} from './coffee-ui.js';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {Filesystem,Directory,Encoding} from '@capacitor/filesystem';
import {Share} from '@capacitor/share';
import {App} from '@capacitor/app';
const native=Capacitor.isNativePlatform();
window.PiggyNative={
 native,
 async shareBackup(text,name){
  if(!native)throw Error('請在已安裝的 App 中使用系統分享。');
  if(!/^piggy-backup-[\w.-]+$/.test(name))throw Error('備份名稱不正確。');
  const path='piggy-exports/'+name;
  await Filesystem.writeFile({path,data:text,directory:Directory.Cache,encoding:Encoding.UTF8,recursive:true});
  const {uri}=await Filesystem.getUri({path,directory:Directory.Cache});
  // Keep the file until a later app session: share destinations may read asynchronously.
  await Share.share({title:'錢錢長大了完整備份',files:[uri],dialogTitle:'保存完整備份'});
 },
};
if(native){
 App.addListener('backButton',()=>window.dispatchEvent(new Event('piggy-back')));
 // 首頁再按返回：收到背景，不關掉也不清資料。
 window.addEventListener('piggy-exit',()=>App.minimizeApp().catch(console.error));
 App.addListener('appStateChange',({isActive})=>{window.dispatchEvent(new Event(isActive?'piggy-foreground':'piggy-background'));});
}

setupCoffee(native?registerPlugin("PiggyCoffee"):null);
