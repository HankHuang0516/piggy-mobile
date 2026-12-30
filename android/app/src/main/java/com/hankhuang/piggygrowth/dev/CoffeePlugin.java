package com.hankhuang.piggygrowth.dev;

import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.android.billingclient.api.*;
import android.content.SharedPreferences;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.util.*;
import java.util.function.Consumer;

@CapacitorPlugin(name="PiggyCoffee")
public class CoffeePlugin extends Plugin implements PurchasesUpdatedListener {
    private static final String PRODUCT="com.hankhuang.piggygrowth.coffee";
    // This is the app's PUBLIC Play licensing key, not a signing credential.
    private static final String PUBLIC_KEY="MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAgodkiu6/cDFhVBEfZdvddAslARR8sJYBDuVQCIOR4R+MNNM7/6xX1kDh+vn7wlkWPcgTI7cPrx7J4T19ezG4jyyNQ4AbtrOeOThiBtBofvzP876FJ0bQNiTK4yTcut6MJHrL9Nvt69otin6XDji2YwFearNrtXvsJy5xUNfF1cOBe3h2RSXlhbXG/8R4cu56in9wb/f2UavMq915bSnWBQtZ1/pEE3VocnLbeMjzHyoB2eR3uEBlw9XT2mM1g9XVVKEWMngSrY75PoQGPT7bUW9XqT3xKMK0Iudk6hbRvaUB86hwDfVvDowfJWO78/YgY/X7TlZUNT6CkTzhl8DY1QIDAQAB";
    private BillingClient client;
    private SharedPreferences receipts;
    private boolean connecting=false, busy=false, pending=false;
    private final Set<String> processing=new HashSet<>();
    private final List<Consumer<Boolean>> waiting=new ArrayList<>();
    private void ui(Runnable work) { getActivity().runOnUiThread(work); }
    @Override public void load() {
        receipts=getContext().getSharedPreferences("coffee-transactions",0);
        client=BillingClient.newBuilder(getContext()).setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection().build();
    }
    private JSObject state(String value) { JSObject o=new JSObject();o.put("status",value);return o; }
    private void emit(String value) { notifyListeners("state",state(value)); }
    private void connect(Consumer<Boolean> callback) {
        if(client.isReady()){callback.accept(true);return;}
        waiting.add(callback);if(connecting)return;connecting=true;
        client.startConnection(new BillingClientStateListener(){
            public void onBillingSetupFinished(BillingResult result){ui(()->{
                connecting=false;List<Consumer<Boolean>> callbacks=new ArrayList<>(waiting);waiting.clear();
                for(Consumer<Boolean> c:callbacks)c.accept(result.getResponseCode()==BillingClient.BillingResponseCode.OK);
            });}
            public void onBillingServiceDisconnected(){}
        });
    }
    private void query(Consumer<ProductDetails> callback){
        connect(ok->{if(!ok){callback.accept(null);return;}
            QueryProductDetailsParams params=QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder().setProductId(PRODUCT).setProductType(BillingClient.ProductType.INAPP).build())).build();
            client.queryProductDetailsAsync(params,(result,details)->ui(()->{
                if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK){callback.accept(null);return;}
                callback.accept(details.getProductDetailsList().stream().filter(p->PRODUCT.equals(p.getProductId())).findFirst().orElse(null));
            }));
        });
    }
    private ProductDetails.OneTimePurchaseOfferDetails offer(ProductDetails p){
        if(p==null||p.getOneTimePurchaseOfferDetailsList()==null)return null;
        List<ProductDetails.OneTimePurchaseOfferDetails> offers=p.getOneTimePurchaseOfferDetailsList();
        // Exactly one normal purchase option is configured. Fail closed if ambiguous.
        return offers.size()==1?offers.get(0):null;
    }
    @PluginMethod public void product(PluginCall call){ui(()->query(p->{
        ProductDetails.OneTimePurchaseOfferDetails o=offer(p);
        if(o==null){call.resolve(state("unavailable"));return;}
        JSObject r=state("ready");r.put("price",o.getFormattedPrice());r.put("productId",PRODUCT);call.resolve(r);
    }));}
    @PluginMethod public void purchase(PluginCall call){ui(()->{
        if(busy||pending||!processing.isEmpty()){call.resolve(state(pending?"pending":"busy"));return;}
        busy=true;
        // Query outstanding purchases before opening another payment sheet.
        connect(ok->{if(!ok){busy=false;call.resolve(state("unavailable"));return;}
            client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),(result,list)->ui(()->{
                if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK){busy=false;call.resolve(state("unavailable"));return;}
                List<Purchase> owned=new ArrayList<>();for(Purchase p:list)if(p.getProducts().contains(PRODUCT))owned.add(p);
                if(!owned.isEmpty()){for(Purchase p:owned)process(p);busy=false;call.resolve(state(pending?"pending":"processing"));return;}
                query(p->{ProductDetails.OneTimePurchaseOfferDetails o=offer(p);
                    if(o==null){busy=false;call.resolve(state("unavailable"));return;}
                    if(!o.getFormattedPrice().equals(call.getString("price"))){busy=false;call.resolve(state("priceChanged"));return;}
                    BillingFlowParams.ProductDetailsParams d=BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(p).setOfferToken(o.getOfferToken()).build();
                    BillingResult launch=client.launchBillingFlow(getActivity(),BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(d)).build());
                    if(launch.getResponseCode()!=BillingClient.BillingResponseCode.OK){busy=false;call.resolve(state("failed"));}
                    else call.resolve(state("launched"));
                });
            }));
        });
    });}
    @Override public void onPurchasesUpdated(BillingResult result,List<Purchase> purchases){ui(()->{
        busy=false;
        if(result.getResponseCode()==BillingClient.BillingResponseCode.USER_CANCELED){emit("cancelled");return;}
        if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK||purchases==null){emit("failed");return;}
        for(Purchase purchase:purchases)process(purchase);
    });}
    private boolean valid(Purchase purchase){
        try{
            if(!getContext().getPackageName().equals(purchase.getPackageName())||!purchase.getProducts().equals(Collections.singletonList(PRODUCT)))return false;
            Signature verifier=Signature.getInstance("SHA1withRSA");
            verifier.initVerify(KeyFactory.getInstance("RSA").generatePublic(new X509EncodedKeySpec(Base64.decode(PUBLIC_KEY,Base64.DEFAULT))));
            verifier.update(purchase.getOriginalJson().getBytes(StandardCharsets.UTF_8));
            return verifier.verify(Base64.decode(purchase.getSignature(),Base64.DEFAULT));
        }catch(Exception e){return false;}
    }
    private void process(Purchase p){
        if(!p.getProducts().contains(PRODUCT))return;
        if(p.getPurchaseState()==Purchase.PurchaseState.PENDING){pending=true;emit("pending");return;}
        if(p.getPurchaseState()!=Purchase.PurchaseState.PURCHASED||!valid(p)){emit("failed");return;}
        pending=false;
        final String digest;
        try {byte[] h=MessageDigest.getInstance("SHA-256").digest(p.getPurchaseToken().getBytes(StandardCharsets.UTF_8));StringBuilder b=new StringBuilder();for(byte x:h)b.append(String.format("%02x",x));digest=b.toString();}
        catch(Exception e){emit("failed");return;}
        if(receipts.getBoolean(digest,false)||!processing.add(digest))return;
        client.consumeAsync(ConsumeParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(),(result,token)->ui(()->{
            processing.remove(digest);
            if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK){emit("processing");return;}
            boolean first=!receipts.getBoolean(digest,false);
            // Synchronous durable write before success delivery; never log tokens or receipt data.
            if(first&&!receipts.edit().putBoolean(digest,true).commit()){emit("processing");return;}
            if(first)emit("success");
        }));
    }
    @PluginMethod public void reconcile(PluginCall call){ui(()->connect(ok->{
        if(!ok){call.resolve(state("unavailable"));return;}
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),(result,list)->ui(()->{
            if(result.getResponseCode()!=BillingClient.BillingResponseCode.OK){call.resolve(state("unavailable"));return;}
            pending=false;for(Purchase p:list)process(p);
            call.resolve(state(pending?"pending":processing.isEmpty()?"idle":"processing"));
        }));
    }));}
    @Override protected void handleOnDestroy(){if(client!=null)client.endConnection();}
}
