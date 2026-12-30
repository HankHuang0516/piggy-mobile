/* Piggy backup transport. Name and MIME type never determine import eligibility. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.PiggyBackup=factory();})(globalThis,function(){
  'use strict';
  function filenames(d=new Date()) {
    const p=n=>String(n).padStart(2,'0');
    const stamp=`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
    const base='piggy-backup-'+stamp;
    return {json:base+'.piggy.json',text:base+'.piggy.txt',legacy:base+'.piggy'};
  }
  function parse(text) {
    let pkg;
    try{pkg=JSON.parse(String(text).replace(/^\uFEFF/,'').trim());}
    catch{throw Error('檔案內容不是完整備份。可選 .piggy、.json、.txt 或無副檔名的舊檔；請不要選網站的 HTML／CSS／程式檔。原帳本未更動。');}
    if(!pkg||pkg.format!=='piggy-backup'||![2,3].includes(Number(pkg.version))||!Array.isArray(pkg.data?.piggies)||!pkg.data.piggies.length)
      throw Error('這不是可用的存錢筒備份；單純改副檔名不能把其他文件變成備份。原帳本未更動。');
    return pkg;
  }
  return {filenames,parse};
});
