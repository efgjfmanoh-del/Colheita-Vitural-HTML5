package br.com.colheitavitural.html5.qa;

import android.content.Context;
import android.os.Build;
import android.os.Debug;
import android.os.SystemClock;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicInteger;
import android.app.ActivityManager;
import android.app.ApplicationExitInfo;

// A native recorder remains responsive even when the WebView renderer stops.
final class BlackBox {
    private static final long LIMIT=2*1024*1024, TIMEOUT=8000;
    private final File active, previous;
    private final ScheduledExecutorService io=Executors.newSingleThreadScheduledExecutor();
    private final AtomicLong beat=new AtomicLong(SystemClock.elapsedRealtime());
    private final AtomicInteger queued=new AtomicInteger(), dropped=new AtomicInteger();
    private long pssAt=0; private long lastPss=0;
    private volatile boolean foreground=false, stalled=false;
    private final Thread.UncaughtExceptionHandler prior;
    private final Thread.UncaughtExceptionHandler crashHandler;
    BlackBox(Context context){
        File dir=new File(context.getFilesDir(),"diagnostics");dir.mkdirs();
        active=new File(dir,"blackbox.ndjson");previous=new File(dir,"blackbox.previous.ndjson");
        prior=Thread.getDefaultUncaughtExceptionHandler();
        crashHandler=(thread,error)->{try{JSONObject j=new JSONObject();j.put("class",error.getClass().getName());j.put("message",String.valueOf(error.getMessage()).substring(0,Math.min(240,String.valueOf(error.getMessage()).length())));write("native-crash",j,true);}catch(Exception ignored){}finally{if(prior!=null)prior.uncaughtException(thread,error);else{android.os.Process.killProcess(android.os.Process.myPid());}}};
        Thread.setDefaultUncaughtExceptionHandler(crashHandler);
        JSONObject meta=new JSONObject();try{meta.put("sdk",Build.VERSION.SDK_INT);meta.put("model",Build.MODEL);meta.put("version",context.getPackageManager().getPackageInfo(context.getPackageName(),0).versionName);}catch(Exception ignored){}
        recordPreviousExit(context);event("session-start",meta);
        io.scheduleWithFixedDelay(()->{try{if(foreground&&SystemClock.elapsedRealtime()-beat.get()>TIMEOUT&&!stalled){stalled=true;JSONObject j=new JSONObject();j.put("heartbeatAgeMs",SystemClock.elapsedRealtime()-beat.get());write("webview-heartbeat-timeout",j,true);}}catch(Exception ignored){}},2,2,TimeUnit.SECONDS);
    }
    private void recordPreviousExit(Context context){if(Build.VERSION.SDK_INT<30)return;try{ActivityManager am=(ActivityManager)context.getSystemService(Context.ACTIVITY_SERVICE);if(am==null)return;android.content.SharedPreferences prefs=context.getSharedPreferences("diagnostic-exit",Context.MODE_PRIVATE);long last=prefs.getLong("last",0);for(ApplicationExitInfo e:am.getHistoricalProcessExitReasons(null,0,1)){if(e.getTimestamp()<=last)continue;JSONObject j=new JSONObject();j.put("timestamp",e.getTimestamp());j.put("reason",e.getReason());j.put("status",e.getStatus());j.put("pssKb",e.getPss());write("previous-process-exit",j,true);prefs.edit().putLong("last",e.getTimestamp()).apply();}}catch(Exception ignored){}}
    void foreground(boolean value){foreground=value;beat.set(SystemClock.elapsedRealtime());stalled=false;event(value?"resume":"pause",new JSONObject());}
    void sample(String raw){if(raw==null||raw.length()>65536){android.util.Log.w("CVBlackBox","Sample rejected: size");return;}beat.set(SystemClock.elapsedRealtime());try{JSONObject j=new JSONObject(raw);if(j.optInt("schema")!=1)return;if(stalled){stalled=false;event("heartbeat-recovered",new JSONObject());}event("web-sample",j);}catch(Exception ignored){}}
    void event(String type,JSONObject data){if(queued.incrementAndGet()>48){queued.decrementAndGet();dropped.incrementAndGet();return;}try{io.execute(()->{try{if("web-sample".equals(type)){long now=SystemClock.elapsedRealtime();if(now-pssAt>=10000||pssAt==0){lastPss=Debug.getPss();pssAt=now;}data.put("nativePssKb",lastPss);data.put("nativePssAgeMs",now-pssAt);data.put("javaUsedBytes",Runtime.getRuntime().totalMemory()-Runtime.getRuntime().freeMemory());data.put("nativeDropped",dropped.getAndSet(0));}write(type,data,false);}catch(Exception e){android.util.Log.w("CVBlackBox","Record failed",e);}finally{queued.decrementAndGet();}});}catch(RejectedExecutionException ignored){queued.decrementAndGet();}}
    synchronized void write(String type,JSONObject data,boolean sync)throws Exception{
        JSONObject row=new JSONObject();row.put("at",System.currentTimeMillis());row.put("type",type);row.put("data",data);
        byte[] bytes=(row.toString()+"\n").getBytes(StandardCharsets.UTF_8);
        if(bytes.length>65536)return;
        if(active.length()+bytes.length>LIMIT){if(previous.exists()&&!previous.delete())return;if(!active.renameTo(previous))return;}
        try(FileOutputStream out=new FileOutputStream(active,true)){out.write(bytes);if(sync)out.getFD().sync();}
    }
    void rendererGone(boolean crash,int priority){try{JSONObject j=new JSONObject();j.put("didCrash",crash);j.put("priorityAtExit",priority);write("renderer-gone",j,true);}catch(Exception ignored){}}
    private static String sampleKey(JSONObject data){JSONObject trail=data.optJSONObject("trail");return (trail==null?"legacy":trail.optString("session"))+":"+data.optString("at")+":"+data.optString("monotonicMs");}
    void export(android.content.ContentResolver resolver,android.net.Uri uri,String fallback,String format,java.util.function.Consumer<String> complete){
        try{io.execute(()->{try{
            ByteArrayOutputStream snapshot=new ByteArrayOutputStream();
            synchronized(this){for(File f:new File[]{previous,active})if(f.isFile())try(InputStream in=new FileInputStream(f)){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)snapshot.write(b,0,n);}}
            // Independent JS history: protects recent markers even if the native recorder dropped samples.
            java.util.HashSet<String> seen=new java.util.HashSet<>();for(String line:snapshot.toString("UTF-8").split("\\n")){try{JSONObject row=new JSONObject(line),data=row.optJSONObject("data");if(data!=null&&"web-sample".equals(row.optString("type")))seen.add(sampleKey(data));}catch(Exception ignored){}}
            if(fallback!=null&&!fallback.isEmpty()&&fallback.length()<=262144){
                for(String line:fallback.split("\\n")){if(line.isEmpty())continue;JSONObject row=new JSONObject(line);if("web-fallback".equals(row.optString("type"))&&row.optJSONObject("data")!=null&&seen.add(sampleKey(row.optJSONObject("data"))))snapshot.write((row.toString()+"\n").getBytes(StandardCharsets.UTF_8));}
            }
            if(snapshot.size()==0)throw new IOException("Nenhum registro disponível");
            byte[] bytes=snapshot.toByteArray();if("json".equals(format)){org.json.JSONArray rows=new org.json.JSONArray();for(String line:new String(bytes,StandardCharsets.UTF_8).split("\\n")){if(line.isEmpty())continue;try{rows.put(new JSONObject(line));}catch(Exception ignored){}}JSONObject report=new JSONObject();report.put("schema",2);report.put("title","EFG Black Box Game");report.put("records",rows);bytes=report.toString().getBytes(StandardCharsets.UTF_8);}
            try(OutputStream out=resolver.openOutputStream(uri,"wt")){if(out==null)throw new IOException("Destino indisponível");out.write(bytes);out.flush();}
            int total=0;try(InputStream in=resolver.openInputStream(uri)){if(in==null)throw new IOException("Não foi possível conferir o arquivo");byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)total+=n;}
            if(total!=bytes.length)throw new IOException("Arquivo incompleto: "+total+" / "+bytes.length+" bytes");
            complete.accept("Caixa-preta exportada: "+total+" bytes");
        }catch(Exception e){android.util.Log.w("CVBlackBox","Export failed",e);complete.accept("Falha ao exportar caixa-preta: "+e.getMessage());}});}catch(RejectedExecutionException e){complete.accept("Gravador indisponível");}
    }
    void close(){foreground=false;event("session-close",new JSONObject());io.shutdown();if(Thread.getDefaultUncaughtExceptionHandler()==crashHandler)Thread.setDefaultUncaughtExceptionHandler(prior);}
}
