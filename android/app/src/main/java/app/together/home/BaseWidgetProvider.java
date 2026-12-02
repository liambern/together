package app.together.home;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;

/** Shows cached data immediately, then refreshes from the server in the background. */
public abstract class BaseWidgetProvider extends AppWidgetProvider {

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (WidgetRenderer.ACTION_MIDNIGHT.equals(intent.getAction())) refresh(context);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        refresh(context);
    }

    private void refresh(Context context) {
        final Context app = context.getApplicationContext();
        WidgetRenderer.renderAll(app);
        final PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                if (WidgetData.refreshFromServer(app)) WidgetRenderer.renderAll(app);
            } finally {
                pending.finish();
            }
        }).start();
    }
}
