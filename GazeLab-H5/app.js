// The package root no longer serves the old +esm entry point. Use the
// documented ESM bundle so the page can bind its controls before camera use.
import {FaceLandmarker,FilesetResolver} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/vision_bundle.mjs";
import {SUPABASE_URL,SUPABASE_ANON_KEY} from "./supabase-config.js";
const MODEL="https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const P={anti:{name:"反眼跳",fix:[1000,1500],cue:0,delay:0,response:900,feedback:0,iti:[800,1200]},memory:{name:"记忆导向眼跳",fix:[800,1000],cue:180,delay:1000,response:1000,feedback:600,iti:[1000,1500]}};
const $=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms)),S={task:"anti",frames:[],trials:[],cal:null,stream:null,landmarker:null,recording:false,sessionId:(crypto.randomUUID?crypto.randomUUID():"gaze-"+Date.now()+"-"+Math.random().toString(16).slice(2))};
const d=new Date();$("date").value=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
document.querySelectorAll(".task").forEach(b=>b.onclick=()=>{document.querySelectorAll(".task").forEach(x=>x.classList.remove("active"));b.classList.add("active");S.task=b.dataset.task});
function show(id){document.querySelectorAll(".page").forEach(x=>x.classList.add("hidden"));$(id).classList.remove("hidden")}
function landscape(){return window.innerWidth>window.innerHeight}
async function requestLandscape(){
  try{
    if(document.documentElement.requestFullscreen&&!document.fullscreenElement)await document.documentElement.requestFullscreen();
  }catch(_){ }
  try{await screen.orientation?.lock?.("landscape")}catch(_){ }
}
async function waitLandscape(){
  const hint=$("orientationHint");
  if(landscape()){hint.classList.add("hidden");return}
  hint.classList.remove("hidden");
  while(!landscape())await sleep(250);
  hint.classList.add("hidden");
}
function eye(g,a,b,i){const l=g[a],r=g[b],p=g[i],w=Math.hypot(r.x-l.x,r.y-l.y);return((p.x-l.x)*(r.x-l.x)+(p.y-l.y)*(r.y-l.y))/(w*w)}
function sample(res){const f=res.faceLandmarks?.[0];if(!f)return{issue:"face"};const l=eye(f,33,133,468),r=eye(f,362,263,473);return{t:performance.now(),g:(l+r)/2,issue:""}}
async function init(){
  if(!navigator.mediaDevices?.getUserMedia) throw Error("当前浏览器不支持摄像头，请在 Safari 或 Chrome 中打开 HTTPS 地址");
  S.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"user"},width:{ideal:640},height:{ideal:480}},audio:false});
  $("video").srcObject=S.stream;
  await $("video").play();
  const fs=await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm");
  S.landmarker=await FaceLandmarker.createFromOptions(fs,{baseOptions:{modelAssetPath:MODEL},runningMode:"VIDEO",numFaces:1});
  $("setupState").textContent="已启用前摄，请保持头部不动";
  $("calibrate").disabled=false;
  requestAnimationFrame(track);
}
function track(){if($("video").videoWidth){const f=sample(S.landmarker.detectForVideo($("video"),performance.now()));if(S.recording)S.frames.push(f);S.latest=f}requestAnimationFrame(track)}
function med(a){a=[...a].sort((x,y)=>x-y);return a.length?a[Math.floor(a.length/2)]:NaN}
function fit(gs){const rows=gs.map(g=>g.filter(f=>!f.issue));if(rows.some(x=>x.length<4))throw Error("有效帧不足，请增加光线并保持脸部正对手机");let[c,l,r]=rows.map(x=>med(x.map(y=>y.g)));let weak=false;if((l-c)*(r-c)>=0||Math.min(Math.abs(l-c),Math.abs(r-c))<.003){weak=true;l=c-.08;r=c+.08}return{c,l,r,weak}}
function pos(g,c){const x=g-c.c;return x*(c.r-c.c)>0?x/(c.r-c.c):-x/(c.l-c.c)}
function first(fs,c,b){let p=null;for(const f of fs){const x=pos(f.g-b,c),s=x>.30?1:x<-.30?-1:0;if(s&&p&&p.s===s&&f.t-p.t<260)return p;p={s,t:f.t}}const v=fs.map(f=>({f,x:Math.abs(pos(f.g-b,c))})).sort((a,b)=>b.x-a.x)[0];return v&&v.x>.24?{...v.f,s:pos(v.f.g-b,c)>0?1:-1}:null}
function score(tr){const e=tr.events,st=e.cue||e.go,all=S.frames.filter(f=>f.t>=st&&f.t<e.end),pre=S.frames.filter(f=>f.t>=st-400&&f.t<st);if(pre.length<2||all.length<4)return"quality";const b=med(pre.map(f=>f.g))-S.cal.c,h=first(all,S.cal,b);if(!h)return"no_response";tr.first=h.s;tr.rt=h.t-e.go;return h.s===tr.expected?"correct":"wrong"}
async function dot(side){$("calDot").style.left=(50+side*34)+"%";$("calDot").style.display="block";await sleep(1400)}
async function calibrate(){
  $("calibrate").disabled=true;
  $("setupPanel").classList.add("hidden");
  $("stopSetup").classList.add("hidden");
  $("calibrationStatus").classList.remove("hidden");
  $("calibrationStatus").textContent="正在准备横屏校准…";
  await requestLandscape();
  await waitLandscape();
  $("calibrationStatus").textContent="正在校准，请跟随绿色圆点";
  S.frames=[];S.recording=true;const gs=[];
  try{
    for(const side of[0,-1,1,1,-1,0]){await dot(side);gs.push(S.frames.splice(0))}
    S.recording=false;S.cal=fit(gs);
    $("calibrationStatus").textContent="校准完成，准备进入任务…";
    await sleep(500);
    $("calibrationStatus").classList.add("hidden");
    block(0);
  }catch(e){
    S.recording=false;
    $("calibrationStatus").classList.add("hidden");
    $("setupPanel").classList.remove("hidden");
    $("stopSetup").classList.remove("hidden");
    $("setupText").textContent=e.message||String(e);
    $("calibrate").disabled=false;
  }
}
function random(a){return a[0]+Math.floor(Math.random()*(a[1]-a[0]+1))}
function block(n){show("task");$("blockPanel").style.display="block";$("blockLabel").textContent=n?"正式第 "+n+" 组":"练习";$("blockTitle").textContent=(n?24:8)+" 次";$("blockText").textContent=P[S.task].name+"。白点出现时看中央，仅移动眼睛。";$("blockStart").onclick=()=>run(n)}
async function phase(ms,fix,side,e,key){e[key]=performance.now();$("stimDot").style.display=fix||side?"block":"none";$("stimDot").style.background=fix?"#fff":"#ffca59";$("stimDot").style.left=(50+side*34)+"%";await sleep(ms)}
async function run(blockNo){$("blockPanel").style.display="none";const p=P[S.task],n=blockNo?24:8,sides=Array.from({length:n},(_,i)=>i%2?1:-1).sort(()=>Math.random()-.5);S.frames=[];S.recording=true;for(let i=0;i<n;i++){const tr={block:blockNo,index:i+1,side:sides[i],expected:S.task==="anti"?-sides[i]:sides[i],events:{}};await phase(random(p.fix),true,0,tr.events,"fix");if(S.task==="memory"){await phase(p.cue,true,tr.side,tr.events,"cue");await phase(p.delay,true,0,tr.events,"delay")}await phase(p.response,false,S.task==="anti"?tr.side:0,tr.events,"go");if(p.feedback)await phase(p.feedback,false,tr.side,tr.events,"feedback");await phase(random(p.iti),false,0,tr.events,"iti");tr.events.end=tr.events.feedback||tr.events.iti;tr.status=score(tr);S.trials.push(tr)}S.recording=false;if(blockNo<2)block(blockNo+1);else{S.stream.getTracks().forEach(t=>t.stop());report()}}
function sessionPayload(){
  const rows=S.trials.filter(x=>x.block),ok=rows.filter(x=>x.status==="correct"||x.status==="wrong"),correct=ok.filter(x=>x.status==="correct").length;
  return {client_session_id:S.sessionId,subject_id:$("subject").value.trim(),session_date:$("date").value,sex:$("sex").value,age:Number($("age").value),task:S.task,calibration:S.cal,trials:S.trials,formal_trial_count:rows.length,scorable_count:ok.length,correct_count:correct,accuracy:ok.length?Math.round(correct/ok.length*10000)/100:null,app_version:"gaze-lab-h5-supabase-1"};
}
function supabaseConfigured(){try{new URL(SUPABASE_URL);return Boolean(SUPABASE_ANON_KEY&&SUPABASE_ANON_KEY.length>20)}catch(_){return false}}
async function uploadSession(){
  if(!supabaseConfigured())return{configured:false};
  const res=await fetch(SUPABASE_URL.replace(/\/$/,"")+"/rest/v1/gaze_sessions",{method:"POST",headers:{apikey:SUPABASE_ANON_KEY,Authorization:"Bearer "+SUPABASE_ANON_KEY,"Content-Type":"application/json",Prefer:"return=minimal"},body:JSON.stringify(sessionPayload())});
  if(!res.ok)throw Error("Supabase 返回 "+res.status+"，请检查表结构和 RLS 策略");
  return{configured:true,ok:true};
}
async function uploadAndShowStatus(){
  const status=$("uploadStatus"),retry=$("retryUpload");
  retry.classList.add("hidden");
  status.textContent="数据上传状态：正在上传…";status.className="upload pending";
  try{
    const result=await uploadSession();
    if(!result.configured){status.textContent="数据上传状态：尚未配置 Supabase，当前数据仍可下载 CSV。";status.className="upload warn";return}
    status.textContent="数据上传状态：已自动上传到 Supabase。";status.className="upload success";
  }catch(e){status.textContent="数据上传状态：上传失败，数据仍保留在本机。";status.className="upload bad";retry.classList.remove("hidden");console.error(e)}
}
async function report(){show("report");const rows=S.trials.filter(x=>x.block),ok=rows.filter(x=>x.status==="correct"||x.status==="wrong"),c=ok.filter(x=>x.status==="correct").length;$("reportBody").innerHTML="<p>受试者编号："+$("subject").value+"</p><p>任务："+P[S.task].name+"</p><div class=metric>"+(ok.length?Math.round(c/ok.length*100):0)+"%</div><p>方向正确 "+c+" 次 / 可判定 "+ok.length+" 次</p><p class="+(ok.length<6?"bad":"") +">"+(ok.length<6?"可判定次数较少，请结合追踪质量解释。":"本次正式试次已完成。")+"</p><p id=uploadStatus class=upload>数据上传状态：准备中…</p>";await uploadAndShowStatus()}
function download(name,text,type){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()}
$("start").onclick=async()=>{
  if(!$("subject").value.trim()||!$("date").value||!$("sex").value||!/^[0-9]{1,3}$/.test($("age").value)||!$("consent").checked){$("homeError").textContent="请填写完整受试者信息并同意使用前摄";return}
  $("start").disabled=true;
  $("start").textContent="正在启用前摄…";
  show("setup");
  try{await init()}
  catch(e){
    S.stream?.getTracks().forEach(t=>t.stop());
    $("setupState").textContent="摄像头或模型加载失败："+(e?.message||e);
    $("start").disabled=false;
    $("start").textContent="启用前摄并开始";
  }
};
$("calibrate").onclick=calibrate;
$("stopSetup").onclick=()=>{S.stream?.getTracks().forEach(t=>t.stop());show("home")};$("backHome").onclick=()=>show("home");
window.addEventListener("orientationchange",()=>{if($("setup")&&!$("setup").classList.contains("hidden")&&landscape())$("orientationHint").classList.add("hidden")});
$("retryUpload").onclick=uploadAndShowStatus;
$("downloadJson").onclick=()=>download("gaze-"+Date.now()+".json",JSON.stringify({subject:$("subject").value,date:$("date").value,sex:$("sex").value,age:$("age").value,task:S.task,calibration:S.cal,trials:S.trials},null,2),"application/json");
$("downloadCsv").onclick=()=>download("gaze-"+Date.now()+".csv",["block,index,side,expected,status,rt"].concat(S.trials.map(x=>[x.block,x.index,x.side,x.expected,x.status,x.rt||""].join(","))).join("\n"),"text/csv");

