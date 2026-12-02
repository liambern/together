package app.together.home;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Called from the web app: hands the widgets fresh data and the server details. */
@CapacitorPlugin(name = "TogetherWidget")
public class TogetherWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        WidgetData.save(
            getContext(),
            call.getString("url", ""),
            call.getString("key", ""),
            call.getString("couple", ""),
            call.getString("snapshot", "{}")
        );
        WidgetRenderer.renderAll(getContext());
        call.resolve();
    }

    @PluginMethod
    public void consumeRoute(PluginCall call) {
        JSObject res = new JSObject();
        String r = MainActivity.pendingRoute;
        MainActivity.pendingRoute = null;
        if (r != null) res.put("route", r);
        call.resolve(res);
    }
}
