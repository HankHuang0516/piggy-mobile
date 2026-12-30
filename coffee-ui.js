import {CoffeeController} from './coffee-controller.js';
const messages={loading:'正在向商店查詢價格…',ready:'單次自願贊助，付款前還會由商店確認。',unavailable:'暫時無法取得商店價格，請連線後重試。',unsupported:'咖啡贊助僅於正式 iOS／Android App 提供。',purchasing:'請在商店視窗確認，或取消返回。',pending:'付款仍待商店處理，現在不會顯示成功。',processing:'正在確認交易完成狀態，請稍後重新確認。',success:'謝謝你的一杯咖啡！這次贊助已完成。',cancelled:'已取消，沒有把這次操作當作成功贊助。',failed:'這次交易未能確認成功，請查看商店紀錄或重試。',priceChanged:'商店價格已更新，請重新載入後確認。'};
export function setupCoffee(api){
  const controller=new CoffeeController(api,render);
  function render(){
    const host=document.getElementById('coffeeSupport');if(!host)return;
    if(!host.firstChild){
      host.innerHTML='<div class="coffee-art" aria-hidden="true">☕<span>一點暖意，繼續長大</span></div><div class="coffee-copy"><span class="coffee-eyebrow">給作者的小小鼓勵</span><h3>請作者喝一杯咖啡</h3><p>喜歡錢錢長大了嗎？一杯咖啡，支持下一個用心的小細節。</p><p class="coffee-terms">由家長自願單次購買，可再次贊助。不是訂閱，不解鎖功能，也不會改動孩子的帳本。</p><p class="coffee-status" role="status" aria-live="polite"></p><div class="coffee-actions"><button class="btn primary coffee-buy" type="button" disabled></button><button class="text-btn coffee-refresh" type="button">重新查詢</button></div><small>實際付款幣別與金額以商店結帳畫面為準。</small></div>';
      host.querySelector('.coffee-buy').onclick=()=>controller.buy();
      host.querySelector('.coffee-refresh').onclick=async()=>{await controller.reconcile();if(!controller.busy)await controller.refresh();};
    }
    host.querySelector('.coffee-status').textContent=messages[controller.status]||messages.failed;
    const buy=host.querySelector('.coffee-buy');
    buy.disabled=controller.busy||!controller.price||!['ready','success','cancelled','failed'].includes(controller.status);
    buy.textContent=controller.price?`${controller.status==='success'?'再請一杯':'請一杯咖啡'} · ${controller.price}`:'等待商店價格';
    host.querySelector('.coffee-refresh').disabled=controller.status==='purchasing'||controller.status==='loading';
  }
  window.PiggyCoffeeUI={mount:render};
  controller.start().catch(()=>controller.set('unavailable'));
  window.addEventListener('piggy-foreground',()=>controller.reconcile());
  return controller;
}
