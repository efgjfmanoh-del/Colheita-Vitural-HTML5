package br.com.colheitavitural.html5.qa;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final String ORIGIN = "https://appassets.androidplatform.net";
    private static final String HOME = ORIGIN + "/assets/index.html";
    private WebView web;
    private volatile UpdateCenter updates;
    private BlackBox blackBox;
    private String diagnosticFallback="",diagnosticFormat="log";
    private static final int EXPORT_DIAGNOSTIC=741;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        blackBox=new BlackBox(this);
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xff263d29);
        web.setLongClickable(false);
        web.setOnLongClickListener(v -> true);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportZoom(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOME.equals(request.getUrl().toString());
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                String file, mime;
                if (HOME.equals(url)) { file = "index.html"; mime = "text/html"; }
                else if ((ORIGIN + "/assets/game.js").equals(url)) { file = "game.js"; mime = "application/javascript"; }
                else return notFound();
                try {
                    return new WebResourceResponse(mime, "UTF-8", 200, "OK",
                        Collections.singletonMap("Cache-Control", "no-store"), getAssets().open(file));
                } catch (IOException e) { return notFound(); }
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if(blackBox!=null)blackBox.rendererGone(detail.didCrash(),detail.rendererPriorityAtExit());
                showFailure("O motor gráfico foi interrompido. Exporte a caixa-preta e reabra o jogo.");
                return true;
            }
        });
        android.widget.FrameLayout frame = new android.widget.FrameLayout(this);
        frame.addView(web, new android.widget.FrameLayout.LayoutParams(-1,-1));
        updates = new UpdateCenter(this, frame);
        web.addJavascriptInterface(new LocalUpdates(),"CVAndroid");
        setContentView(frame);
        hideBars();
        web.loadUrl(HOME);
    }

    public final class LocalUpdates {
        @android.webkit.JavascriptInterface public void recordDiagnostic(String payload){if(blackBox!=null)blackBox.sample(payload);}
        @android.webkit.JavascriptInterface public void exportDiagnosticFormat(String fallback,String format){runOnUiThread(()->{diagnosticFallback=fallback==null?"":fallback;diagnosticFormat="json".equals(format)?"json":"txt".equals(format)?"txt":"log";chooseDiagnosticFile();});}
        @android.webkit.JavascriptInterface public void exportDiagnostic(String fallback){runOnUiThread(()->{diagnosticFallback=fallback==null?"":fallback;diagnosticFormat="log";chooseDiagnosticFile();});}
        @android.webkit.JavascriptInterface public void openUpdates(){runOnUiThread(()->{if(updates!=null)updates.show();});}
        @android.webkit.JavascriptInterface public String updateStatus(){UpdateCenter center=updates;return center==null?"{\"text\":\"0.2.3\",\"available\":false}":center.menuState;}
    }

    private void chooseDiagnosticFile(){android.content.Intent i=new android.content.Intent(android.content.Intent.ACTION_CREATE_DOCUMENT);i.addCategory(android.content.Intent.CATEGORY_OPENABLE);i.setType("json".equals(diagnosticFormat)?"application/json":"text/plain");i.putExtra(android.content.Intent.EXTRA_TITLE,"Colheita-Caixa-Preta."+diagnosticFormat);try{startActivityForResult(i,EXPORT_DIAGNOSTIC);}catch(Exception e){android.widget.Toast.makeText(this,"Não foi possível abrir o seletor de arquivos",android.widget.Toast.LENGTH_LONG).show();}}
    @Override protected void onActivityResult(int request,int result,android.content.Intent data){super.onActivityResult(request,result,data);if(request==EXPORT_DIAGNOSTIC&&result==RESULT_OK&&data!=null&&data.getData()!=null&&blackBox!=null){String fallback=diagnosticFallback;diagnosticFallback="";blackBox.export(getContentResolver(),data.getData(),fallback,diagnosticFormat,message->runOnUiThread(()->android.widget.Toast.makeText(this,message,android.widget.Toast.LENGTH_LONG).show()));}else if(request==EXPORT_DIAGNOSTIC)diagnosticFallback="";}
    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private void showFailure(String message) {
        if (updates != null) { updates.close(); updates = null; }
        TextView text = new TextView(this);
        text.setText(message);
        text.setTextColor(0xffffffff);
        text.setBackgroundColor(0xff263d29);
        text.setGravity(android.view.Gravity.CENTER);
        android.widget.LinearLayout panel=new android.widget.LinearLayout(this);panel.setOrientation(android.widget.LinearLayout.VERTICAL);panel.setGravity(android.view.Gravity.CENTER);panel.setBackgroundColor(0xff263d29);panel.addView(text);android.widget.Button export=new android.widget.Button(this);export.setText("Exportar caixa-preta");export.setOnClickListener(v->chooseDiagnosticFile());panel.addView(export);setContentView(panel);
        if (web != null) { web.destroy(); web = null; }
    }

    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.systemBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) hideBars();
    }
    @Override protected void onPause() {
        if(blackBox!=null)blackBox.foreground(false);
        if (web != null) { web.onPause(); web.pauseTimers(); }
        if (updates != null) updates.pause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        if(blackBox!=null)blackBox.foreground(true);
        if (web != null) { web.resumeTimers(); web.onResume(); }
        if (updates != null) updates.resume();
    }
    @Override protected void onDestroy() {
        if(blackBox!=null){blackBox.close();blackBox=null;}
        if (updates != null) { updates.close(); updates = null; }
        if (web != null) {
            ((android.view.ViewGroup)web.getParent()).removeView(web);
            web.destroy(); web = null;
        }
        super.onDestroy();
    }
}
