package com.hankhuang.piggygrowth.dev;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state) { registerPlugin(CoffeePlugin.class); super.onCreate(state); }
}
