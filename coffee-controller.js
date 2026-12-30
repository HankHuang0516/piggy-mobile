// Native transaction processing is authoritative; this controller only presents state.
export class CoffeeController {
  constructor(api, notify=()=>{}, timeoutMs=12000) { this.timeoutMs=timeoutMs;this.purchaseOpen=false; this.api=api;this.notify=notify;this.status='loading';this.price='';this.busy=false;this.epoch=0; }
  async bounded(work){let timer;try{return await Promise.race([work,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('store timeout')),this.timeoutMs)})]);}finally{clearTimeout(timer);}}
  set(status){this.status=status;this.notify(this);}
  async start(){
    if(!this.api){this.set('unsupported');return;}
    await this.api.addListener('state',s=>this.receive(s));
    await this.refresh();
    await this.reconcile();
  }
  async refresh(){
    if(!this.api||this.busy)return;
    const epoch=++this.epoch;this.price='';this.set('loading');
    try{const p=await this.bounded(this.api.product());if(epoch!==this.epoch)return;
      if(p.status==='ready'&&typeof p.price==='string'&&p.price.trim()){this.price=p.price;this.set('ready');}
      else this.set('unavailable');
    }catch{if(epoch===this.epoch)this.set('unavailable');}
  }
  receive({status}){
    if(!['success','cancelled','failed','pending','processing'].includes(status))return;
    ++this.epoch;this.purchaseOpen=false;this.busy=['pending','processing'].includes(status);this.set(status);
  }
  async buy(){
    if(this.busy||!this.price||!['ready','success','cancelled','failed'].includes(this.status))return;
    this.busy=true;this.purchaseOpen=true;this.set('purchasing');
    try{const r=await this.api.purchase({price:this.price});
      if(['completed','launched'].includes(r.status))return; // Completion event carries verified status.
      this.purchaseOpen=r.status==='busy';this.busy=['busy','pending','processing'].includes(r.status);
      if(r.status==='priceChanged'){this.busy=false;this.price='';this.set('priceChanged');return;}
      this.set(r.status==='busy'?'purchasing':['cancelled','pending','processing','unavailable'].includes(r.status)?r.status:'failed');
    }catch{this.purchaseOpen=false;this.busy=false;this.set('failed');}
  }
  async reconcile(){
    if(!this.api)return;
    try{const r=await this.api.reconcile();
      if(['pending','processing'].includes(r.status))this.receive(r);
      else if(r.status==='idle'&&!this.purchaseOpen&&['pending','processing','purchasing'].includes(this.status)){
        this.busy=false;await this.refresh();
      }
    }catch{/* Preserve pending status. Never infer success from connectivity. */}
  }
}
