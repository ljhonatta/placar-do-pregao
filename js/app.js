/* Placar do Pregão — estado, painel, salvamento no aparelho, exportação e atualização do app. */
'use strict';
const APP_VERSION='5.15.0';
try{ document.getElementById('ver').textContent='v'+APP_VERSION; }catch(e){}

/* ---------- turma padrão ---------- */
const DEF_ROSTER=[
  ['Lucas','@lucas_rocha.giordani'],['Keko','@khetersson'],['Francyelle','@francyellelocatelli90'],['Herdilan',''],
  ['Enzo','@enzocalgaroto'],['Felipe Alves','@96__wolf'],['Gabriel Mota','@gabriel_mootaa'],['Wilker Arruda','@wilkerarruda88'],
  ['Breno Gomes','@breno.shwzz'],['Jhonatta','@traderjhonatta'],
  ['Rosianny','@rosiannyolc'],['Keyte','@keytytatielle'],['Divino','@divino.ferreiradesouza'],['Gilberto',''],['Robson','@robsonmartiins']
];
let roster=DEF_ROSTER.map(([name,handle],k)=>({id:'s'+k,name,handle,avatar:'assets/avatars/s'+k+'.jpg',avatarKey:null}));
let results={};           // { 'AAAA-MM-DD': { idAluno: {value,on,fx,fy,printKey} } }
let weekOffset=0;         // 0 = semana atual
let curDay='seg';
let days={};              // montado a partir da semana visível (usado pelo motor)

/* ---------- datas automáticas ---------- */
const iso=d=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
function todayInfo(){ const n=new Date(); n.setHours(12,0,0,0); const dow=n.getDay(); return {date:n,dow,key:iso(n)}; }
function mondayOf(offset){ const {date,dow}=todayInfo(); const m=new Date(date); m.setDate(date.getDate()-((dow+6)%7)+offset*7); return m; }
function todayTab(){ const {dow}=todayInfo(); return dow>=1&&dow<=5?DAYS[dow-1]:'sab'; }
function buildWeek(){
  const mon=mondayOf(weekOffset); days={};
  DAYS.forEach((d,k)=>{ const x=new Date(mon); x.setDate(mon.getDate()+k); const key=iso(x); if(d!=='sab'&&!results[key]) results[key]={}; days[d]={date:fmtDate(x),key,entries:d==='sab'?{}:results[key]}; });
}
function entry(day,id){ const ent=days[day].entries; return ent[id]||(ent[id]={value:0,on:false,fx:.8,fy:.66,printKey:null}); }

/* ---------- imagens (URLs a partir do aparelho) ---------- */
const urls=new Map();
async function urlFor(key){ if(!key) return null; if(urls.has(key)) return urls.get(key); const b=await Store.getImg(key); if(!b) return null; const u=URL.createObjectURL(b); urls.set(key,u); return u; }
const urlNow=key=>key?urls.get(key)||null:null;
const printSrc=(day,id,e)=>urlNow(e.printKey);
const avatarSrc=r=>r.avatarKey?urlNow(r.avatarKey):r.avatar;
async function preloadUrls(){ const keys=new Set(); roster.forEach(r=>r.avatarKey&&keys.add(r.avatarKey)); WEEK.forEach(d=>Object.values(days[d].entries).forEach(e=>e.printKey&&keys.add(e.printKey))); await Promise.all([...keys].map(urlFor)); }

/* ---------- salvamento ---------- */
let loaded=false, saveTimer=null;
function setSaved(m,warn){ $('saved').textContent=m; $('saved').classList.toggle('warn',!!warn); }
function save(){ if(!loaded) return; clearTimeout(saveTimer); setSaved('Salvando…'); saveTimer=setTimeout(doSave,500); }
function prunedResults(){ const out={}; for(const [k,v] of Object.entries(results)){ const ent={}; for(const [id,e] of Object.entries(v)) if(e.on||e.value>0||e.printKey) ent[id]=e; if(Object.keys(ent).length) out[k]=ent; } return out; }
async function doSave(){ try{ await Store.set('roster',roster); await Store.set('results',prunedResults()); await Store.set('ui',{v:1}); setSaved('Salvo ✓'); }catch(e){ setSaved('Não salvou: '+(e&&e.name||'erro'),true); } }
window.addEventListener('pagehide',()=>{ if(saveTimer){ clearTimeout(saveTimer); doSave(); } });
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden'&&saveTimer){ clearTimeout(saveTimer); doSave(); } });

/* ---------- arquivos ---------- */
async function toCanvas(file,max){ const bmp=await createImageBitmap(file); const sc=Math.min(1,max/Math.max(bmp.width,bmp.height)); const c=document.createElement('canvas'); c.width=Math.round(bmp.width*sc); c.height=Math.round(bmp.height*sc); c.getContext('2d').drawImage(bmp,0,0,c.width,c.height); if(bmp.close) bmp.close(); return c; }
const toBlob=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.9));
const newKey=p=>p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const OCRMSG={};
function rmsg(r,m,warn){ OCRMSG[r.id]={m,warn:!!warn}; status(m,warn); const el=document.querySelector(`[data-id="${r.id}"] .ocrmsg`); if(el){ el.textContent=m; el.hidden=!m; el.classList.toggle('warn',!!warn); } }
async function takePrint(r,file){
  const day=curDay, e=entry(day,r.id);
  let c, raw=null; try{ status('Melhorando o print…'); c=await toCanvas(file,1800); try{ raw=document.createElement('canvas'); raw.width=c.width; raw.height=c.height; raw.getContext('2d').drawImage(c,0,0); }catch(e2){ raw=null; } await sleep(10); enhance(c); }catch(err){ status('Não consegui abrir essa imagem. Tente um print em JPG ou PNG.',true); return; }
  const blob=await toBlob(c), key=newKey('p'); await Store.putImg(key,blob); urls.set(key,URL.createObjectURL(blob));
  const old=e.printKey; e.printKey=key; e.on=true; e.fx=e.fy=.5; e.semPonto=true; if(old) Store.delImg(old).catch(()=>{});
  save(); renderList();
  const row=document.querySelector(`[data-id="${r.id}"] .fbox`); if(row) row.scrollIntoView({block:'center',behavior:'smooth'});
  if(typeof readPrint!=='function'){ rmsg(r,'Agora toque no valor do Res. do Dia no print de '+r.name+'.',true); return; }
  rmsg(r,'Lendo o valor no print de '+r.name+'…');
  try{ let src=raw||c; try{ const u=URL.createObjectURL(file), im=new Image(); im.src=u; await im.decode(); src=im; setTimeout(()=>URL.revokeObjectURL(u),60000); }catch(e3){}
    const rd=await readPrint(src,m=>rmsg(r,m)); if(e.printKey!==key) return;
    if(rd&&rd.value>0){ e.value=rd.value; if(rd.fx!=null){ e.fx=rd.fx; e.fy=rd.fy; delete e.semPonto; } e.on=true; save(); renderList(); preview(r.id); rmsg(r,'Valor lido no '+rd.src+' de '+r.name+': '+brl(rd.value)+'. Confira no campo. Se não for esse, toque no valor certo no print.'); }
    else rmsg(r,'Não achei o Res. do Dia nesse print. Toque no valor dele no print de '+r.name+'.',true); }
  catch(err){ rmsg(r,'Não consegui ler o print de '+r.name+' ('+(err&&err.message||err)+'). Toque no valor no print ou digite.',true); }
}
async function takeAvatar(r,file){ let c; try{ c=await toCanvas(file,520); }catch(err){ status('Não consegui abrir essa foto.',true); return; }
  const blob=await toBlob(c), key=newKey('a'); await Store.putImg(key,blob); urls.set(key,URL.createObjectURL(blob)); const old=r.avatarKey; r.avatarKey=key; if(old) Store.delImg(old).catch(()=>{});
  save(); renderList(); preview(); }

/* ---------- prévia ---------- */
function status(m,warn){ $('status').textContent=m; $('status').classList.toggle('warn',!!warn); }
let AC=null, ASRC=null, musicSeed=0;
try{ musicSeed=+(localStorage.getItem('placar:musicSeed')||0)||0; }catch(e){}
let audioMode='music';
const trackSync=()=>!!(typeof TRACK!=='undefined'&&TRACK&&(audioMode==='track'||audioMode==='trackOnly'));
function outroOpt(){ const n=SCENES.length; if(!n||!SCENES[n-1].isOutro||typeof OUTRO==='undefined'||!OUTRO.buf) return null; return {buf:OUTRO.buf,at:sceneStart(n-1)}; }
function musicOpts(){ return {mode:audioMode,track:trackSync()?TRACK:null,music:audioMode==='music',vol:$('musicVol')?(+$('musicVol').value)/100:.7,seed:musicSeed,plan:musicPlan(),outro:outroOpt(),samples:(typeof SAMP!=='undefined'&&SAMP.ready)?SAMP:null}; }
const sfxOn=()=>audioMode!=='none';
function stopSound(){ try{ if(ASRC) ASRC.stop(); }catch(e){} ASRC=null; }
function runTimeline(startAt=0,sound=false){ const id=++loopId, D=dur(); let t0=null; stopSound();
  if(sound&&AC&&sfxOn()&&(typeof SFX!=='undefined')){ const tStart=performance.now(); SFX.render(cueList(),D,sfxDay(),musicOpts()).then(buf=>{ if(!buf||id!==loopId) return; const off=startAt+(performance.now()-tStart)/1000; if(off>=D) return; ASRC=AC.createBufferSource(); ASRC.buffer=buf; ASRC.connect(AC.destination); ASRC.start(0,off); }).catch(()=>{}); }
  (function f(now){ if(id!==loopId) return; if(t0===null) t0=now-startAt*1000; const t=(now-t0)/1000; draw(Math.min(t,D)); $('prog').style.width=(D?Math.min(100,t/D*100):0)+'%'; if(t<D) requestAnimationFrame(f); })(performance.now()); }
let prevReq=0;
/* legenda pronta */
let capVariant=0, capDay='';
function updateCaption(){ if(typeof buildCaption!=='function') return; if(capDay!==curDay){ capVariant=0; capDay=curDay; } let t=''; try{ t=buildCaption(capVariant); }catch(e){ t=''; } $('cap').value=t; $('capBox').hidden=!t; }
$('newCap').onclick=()=>{ capVariant++; updateCaption(); };
$('copyCap').onclick=async()=>{ const t=$('cap').value; let ok=false; try{ await navigator.clipboard.writeText(t); ok=true; }catch(e){ try{ $('cap').select(); ok=document.execCommand('copy'); }catch(e2){} } status(ok?'Legenda copiada. É só colar no Instagram.':'Selecione o texto e copie manualmente.',!ok); };
async function preview(focusId,sound=false){ if(busy) return; const req=++prevReq; await prepare(); if(req!==prevReq) return;
  if(!SCENES.length){ $('capBox').hidden=true; loopId++; draw(0); status(MODE==='week'?'Ainda não há resultados lançados nesta semana.':MODE==='parcial'?'Ainda não há resultados de segunda a quarta.':'Marque pelo menos um aluno em "Operou hoje".',true); return; }
  if(MODE==='week') status('Semana '+WK.range+' · '+WK.rank.length+' alunos · '+Math.round(dur())+' s de vídeo');
  else if(MODE==='parcial') status('Parcial '+PZ.range+' (seg, ter e qua) · Destaque: '+PZ.list[0].name+' · '+PZ.list.length+(PZ.list.length>1?' alunos':' aluno')+' · '+Math.round(dur())+' s de vídeo');
  else status(THEMES[curDay].label+' · Destaque: '+S[0].name+' · '+S.length+(S.length>1?' alunos':' aluno')+' · '+Math.round(dur())+' s de vídeo');
  updateCaption();
  let start=0; if(typeof focusId==='string'){ const L=MODE==='parcial'?PZ.list:S, idx=L.findIndex(s=>s.id===focusId); if(idx>=0&&MODE!=='week') start=sceneStart(idx+2); }
  runTimeline(start,sound); }

/* ---------- exportação ---------- */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function aacOK(){ if(!window.AudioEncoder||!window.AudioData) return false; try{ return !!(await AudioEncoder.isConfigSupported({codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,bitrate:160000})).supported; }catch(e){ return false; } }
/* abre o vídeo pronto e mede se o som entrou de verdade */
async function verifyAudio(blob){ try{ const OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext; if(!OAC) return 'erro'; const ab=await blob.arrayBuffer(), ctx=new OAC(1,48000,48000);
  const buf=await Promise.race([new Promise((res,rej)=>{ try{ const p=ctx.decodeAudioData(ab,res,rej); if(p&&p.then) p.then(res,rej); }catch(e){ rej(e); } }),sleep(20000).then(()=>null)]);
  if(!buf) return 'erro'; const d=buf.getChannelData(0); let m=0; for(let i=0;i<d.length;i+=31) m=Math.max(m,Math.abs(d[i])); return m>.01?'ok':'mudo'; }catch(e){ return 'erro'; } }
function realtimeAudioMime(){ if(!window.MediaRecorder||!cv.captureStream||!MediaRecorder.isTypeSupported) return ''; return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1,mp4a','video/mp4'].find(m=>MediaRecorder.isTypeSupported(m))||''; }
async function audioTrack(D){ if(!sfxOn()||!(typeof SFX!=='undefined')||!window.AudioEncoder||!window.AudioData) return null;
  for(const [codec,mux] of [['mp4a.40.2','aac']]){ const cfg={codec,sampleRate:48000,numberOfChannels:2,bitrate:160000}; try{ const r=await AudioEncoder.isConfigSupported(cfg); if(r.supported){ const buf=await SFX.render(cueList(),D,sfxDay(),musicOpts()); return buf?{cfg,mux,buf}:null; } }catch(e){} }
  return null; }
async function encodeMP4(D,onProg,withAudio=true){
  const cands=[['avc1.640028','avc'],['avc1.4d0028','avc'],['avc1.42e028','avc'],['avc1.640033','avc'],['vp09.00.40.08','vp9']];
  let codec=null, vmux='avc'; for(const [c,m] of cands){ try{ const r=await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,bitrate:12e6,framerate:FPS}); if(r.supported){codec=c;vmux=m;break;} }catch(e){} }
  if(!codec) throw new Error('codec');
  const au=withAudio?await audioTrack(D):null;
  const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:vmux,width:W,height:H,frameRate:FPS},audio:au?{codec:au.mux,numberOfChannels:2,sampleRate:48000}:undefined,fastStart:'in-memory',firstTimestampBehavior:'offset'});
  let err=null; const enc=new VideoEncoder({output:(ch,meta)=>muxer.addVideoChunk(ch,meta),error:e=>{err=e;}});
  enc.configure(vmux==='avc'?{codec,width:W,height:H,bitrate:12e6,framerate:FPS,avc:{format:'avc'}}:{codec,width:W,height:H,bitrate:12e6,framerate:FPS});
  const N=Math.ceil(D*FPS)+FPS/2;
  for(let f=0;f<N;f++){ if(err) throw err; draw(Math.min(f/FPS,D));
    const vf=new VideoFrame(cv,{timestamp:Math.round(f*1e6/FPS),duration:Math.round(1e6/FPS)}); enc.encode(vf,{keyFrame:f%(FPS*2)===0}); vf.close();
    while(enc.encodeQueueSize>6) await sleep(4);
    if(f%10===0){ onProg(f/N); await sleep(0); } }
  await enc.flush(); if(err) throw err; enc.close();
  if(au){ let first=true; const ASC=new Uint8Array([0x11,0x90]); // AAC-LC 48 kHz estéreo (o iPhone exige essa configuração no arquivo)
    const aenc=new AudioEncoder({output:(ch,meta)=>{ const raw=new Uint8Array(ch.byteLength); ch.copyTo(raw); let chunk=ch, adts=false;
      if(raw.length>9&&raw[0]===0xFF&&(raw[1]&0xF6)===0xF0){ adts=true; const hl=(raw[1]&1)?7:9; chunk=new EncodedAudioChunk({type:'key',timestamp:ch.timestamp,duration:ch.duration,data:raw.subarray(hl)}); }
      let m=meta; if(first){ const d=meta&&meta.decoderConfig&&meta.decoderConfig.description; m={decoderConfig:{codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:2,description:(!adts&&d&&d.byteLength>=2)?d:ASC}}; first=false; }
      muxer.addAudioChunk(chunk,m); },error:e=>{err=e;}}); aenc.configure(au.cfg);
    const L=au.buf.getChannelData(0), Rr=au.buf.getChannelData(1), total=Math.min(au.buf.length,Math.round(N/FPS*48000)), CH=4800;
    for(let i=0;i<total;i+=CH){ if(err) throw err; const n=Math.min(CH,total-i), data=new Float32Array(n*2); data.set(L.subarray(i,i+n),0); data.set(Rr.subarray(i,i+n),n);
      const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:n,numberOfChannels:2,timestamp:Math.round(i*1e6/48000),data}); aenc.encode(ad); ad.close(); if(aenc.encodeQueueSize>20) await sleep(2); }
    await aenc.flush(); if(err) throw err; aenc.close(); }
  muxer.finalize(); lastAudio=!!au;
  return new Blob([muxer.target.buffer],{type:'video/mp4'});
}
async function recordRealtime(D,onProg,withAudio=false){
  const stream=cv.captureStream(FPS); let rsrc=null; lastAudio=false;
  if(withAudio&&sfxOn()&&(typeof SFX!=='undefined')){ try{ const buf=await SFX.render(cueList(),D,sfxDay(),musicOpts()); AC=AC||new (window.AudioContext||window.webkitAudioContext)(); await AC.resume(); const dest=AC.createMediaStreamDestination(); rsrc=AC.createBufferSource(); rsrc.buffer=buf; rsrc.connect(dest); stream.addTrack(dest.stream.getAudioTracks()[0]); lastAudio=true; }catch(e){ rsrc=null; } }
  const mimes=rsrc?['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm']:['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm'], mime=mimes.find(m=>MediaRecorder.isTypeSupported?.(m))||'';
  const rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:10e6}:{videoBitsPerSecond:10e6}); const ch=[]; rec.ondataavailable=e=>{if(e.data?.size)ch.push(e.data)}; const stop=new Promise(r=>rec.onstop=r);
  if(rsrc&&AC.state!=='running'){ try{ await AC.resume(); }catch(e){} }
  draw(0); rec.start(250); if(rsrc) try{ rsrc.start(); }catch(e){} const t0=performance.now(); await new Promise(res=>{ (function f(now){ const t=(now-t0)/1000; draw(Math.min(t,D)); onProg(t/D); if(t<D+.3) requestAnimationFrame(f); else res(); })(t0); });
  rec.stop(); await stop; return {blob:new Blob(ch,{type:mime||'video/webm'}),ext:(mime.includes('mp4')?'mp4':'webm')};
}
let lastVideo=null, lastAudio=false, audioWhy='', lastWav=null;
const LOCK=['rec','play','add','clearDay','prevWeek','nextWeek'];
async function record(){
  if(busy) return; $('ready').hidden=true;
  if(sfxOn()){ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); AC.resume(); }catch(e){} } // libera o áudio no toque (iPhone exige)
  await prepare();
  if(!SCENES.length){ status(MODE==='week'?'Ainda não há resultados na semana.':MODE==='parcial'?'Ainda não há resultados de segunda a quarta.':'Marque pelo menos um aluno.',true); return; }
  if(MODE==='day'){ const miss=S.filter(s=>!s.print).map(s=>s.name); if(miss.length){ status('Falta o print de: '+miss.join(', ')+'.',true); return; } }
  busy=true; exporting=true; loopId++; setRes(1); LOCK.forEach(b=>$(b).disabled=true); document.querySelectorAll('.tabs button').forEach(b=>b.disabled=true);
  const D=dur(), prog=p=>{ $('prog').style.width=Math.round(p*100)+'%'; status('Gerando vídeo… '+Math.round(p*100)+'% · deixe esta tela aberta'); };
  try{
    let blob=null, ext='mp4', withSound=false; const wantAudio=sfxOn()&&(typeof SFX!=='undefined');
    const fast=window.VideoEncoder&&window.VideoFrame&&window.Mp4Muxer; lastAudio=false; lastWav=null; audioWhy='';
    const tryAAC=fast&&wantAudio&&await aacOK();
    if(fast){ try{ blob=await encodeMP4(D,prog,tryAAC); }catch(e){ blob=null; } if(!blob&&tryAAC){ try{ blob=await encodeMP4(D,prog,false); }catch(e){ blob=null; } } }
    if(!blob){ if(!window.MediaRecorder||!cv.captureStream) throw new Error('none'); status('Gravando em tempo real… deixe esta tela aberta.'); const r=await recordRealtime(D,prog); blob=r.blob; ext=r.ext; }
    const name0=`resultado-${MODE==='week'?'semana':MODE==='parcial'?'parcial-seg-a-qua':THEMES[curDay].label.toLowerCase().replace('ç','c')}-${days[curDay].date.replace(/\//g,'-')}`;
    let wav=null;
    if(wantAudio){ status('Gerando a música e os efeitos…'); try{ const buf=await SFX.render(cueList(),D,sfxDay(),musicOpts()); if(buf) wav=SFX.wav(buf); }catch(e){ wav=null; } }
    if(wav&&lastAudio){ status('Conferindo o som do vídeo…'); if(await verifyAudio(blob)==='ok') withSound=true; }
    if(wav&&!withSound&&typeof muxAV==='function'){ try{ const m=await muxAV(blob,wav,s=>status(s)); if(m){ blob=m; ext='mp4'; withSound=true; } }catch(e){ audioWhy=e&&e.message||String(e); } }
    const name=name0+'.'+ext;
    lastWav=(wav&&!withSound)?{blob:wav,name:name0+'-efeitos.wav'}:null;
    lastVideo={blob,name}; $('readyName').textContent=(withSound?'Vídeo pronto com música e efeitos: ':'Vídeo pronto: ')+name+' ('+(blob.size/1048576).toFixed(1)+' MB)';
    $('audioRow').hidden=!lastWav; if(lastWav) $('readyAudio').textContent='Áudio dos efeitos: '+lastWav.name+' ('+(lastWav.blob.size/1048576).toFixed(1)+' MB)';
    $('shareA').hidden=!(lastWav&&navigator.canShare&&navigator.canShare({files:[new File([lastWav.blob],lastWav.name,{type:'audio/wav'})]}));
    const file=new File([blob],name,{type:blob.type}); $('share').hidden=!(navigator.canShare&&navigator.canShare({files:[file]}));
    $('ready').hidden=false; status(withSound?'Vídeo pronto com música e efeitos sincronizados. Toque em baixar.':lastWav?'Pronto: baixe o vídeo e depois o áudio dos efeitos'+(audioWhy?' (não deu pra juntar: '+audioWhy+')':'')+'.':'Vídeo pronto. Toque em baixar.'); $('ready').scrollIntoView({block:'nearest',behavior:'smooth'});
  }catch(e){ status('Este navegador não conseguiu gerar o vídeo. Use o Chrome ou o Safari atualizado.',true); }
  finally{ busy=false; exporting=false; setRes(.5); draw(dur()); LOCK.forEach(b=>$(b).disabled=false); document.querySelectorAll('.tabs button').forEach(b=>b.disabled=false); $('prog').style.width='100%'; }
}
function downloadBlob(blob,name){ const u=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),60000); }
$('dl').onclick=()=>{ if(lastVideo){ downloadBlob(lastVideo.blob,lastVideo.name); status('Download iniciado: '+lastVideo.name); } };
$('dlA').onclick=()=>{ if(lastWav){ downloadBlob(lastWav.blob,lastWav.name); status('Download iniciado: '+lastWav.name); } };
$('shareA').onclick=async()=>{ if(!lastWav) return; try{ await navigator.share({files:[new File([lastWav.blob],lastWav.name,{type:'audio/wav'})],title:'Áudio dos efeitos'}); }catch(e){ if(e&&e.name!=='AbortError') status('Não deu pra compartilhar. Use "Baixar áudio".',true); } };
$('share').onclick=async()=>{ if(!lastVideo) return; try{ await navigator.share({files:[new File([lastVideo.blob],lastVideo.name,{type:lastVideo.blob.type})],title:'Resultado dos alunos'}); }catch(e){ if(e&&e.name!=='AbortError') status('Não deu pra compartilhar. Use "Baixar vídeo".',true); } };

/* ---------- painel ---------- */
function renderWeekNav(){ const mon=mondayOf(weekOffset), fri=new Date(mon); fri.setDate(mon.getDate()+4);
  $('weekLabel').textContent=(weekOffset===0?'Esta semana · ':weekOffset===-1?'Semana passada · ':'')+pad2(mon.getDate())+'/'+pad2(mon.getMonth()+1)+' a '+pad2(fri.getDate())+'/'+pad2(fri.getMonth()+1);
  $('thisWeek').hidden=weekOffset===0; $('nextWeek').disabled=weekOffset>=0; }
function renderTabs(){ const T=$('tabs'); T.innerHTML=''; const tk=todayInfo().key;
  DAYS.forEach(d=>{ const b=document.createElement('button'); b.type='button'; b.setAttribute('aria-pressed',d===curDay); if(days[d].key===tk) b.classList.add('today');
    const has=d!=='sab'&&Object.values(days[d].entries).some(e=>e.on);
    b.innerHTML=`${THEMES[d].tab}<small>${days[d].key===tk?'HOJE':shortDate(days[d].date)}</small>${has?'<i class="dot"></i>':''}`;
    b.onclick=()=>{ if(busy) return; curDay=d; renderAll(); preview(); }; T.appendChild(b); }); }
function quaModeUI(){ const b=$('quaMode'); if(!b) return; b.hidden=curDay!=='qua'; b.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String((x.dataset.v==='1')===$('parcial').checked))); }
function renderAll(){ renderWeekNav(); renderTabs(); quaModeUI(); if(typeof mktFill==='function'&&$('mHead')) mktFill(); if(typeof newsFill==='function') newsFill(); const wk=curDay==='sab'; $('dayPanel').hidden=wk; $('weekPanel').hidden=!wk;
  $('panelTitle').textContent=wk?'Resultado da semana':(THEMES[curDay].label.charAt(0)+THEMES[curDay].label.slice(1).toLowerCase()+' · '+days[curDay].date);
  if(wk) renderWeek(); else renderList(); }
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function renderWeek(){ const w=computeWeek(); $('weekTotal').textContent=brl(w.total);
  let h='<table><thead><tr><th>Aluno</th>'+WEEK.map((d,k)=>`<th>${THEMES[d].tab}<br>${w.dates[k]}</th>`).join('')+'<th>Semana</th></tr></thead><tbody>';
  w.rank.forEach(s=>{ h+=`<tr><td>${esc(s.name)}</td>`+WEEK.map(d=>{ const e=days[d].entries[s.id]; return `<td>${e&&e.on&&e.value>0?brlInput(e.value):'—'}</td>`; }).join('')+`<td>${brlInput(s.total)}</td></tr>`; });
  h+='</tbody><tfoot><tr><td>Total</td>'+w.dayTotals.map(v=>`<td>${v?brlInput(v):'—'}</td>`).join('')+`<td>${brlInput(w.total)}</td></tr></tfoot></table>`;
  $('weekTable').innerHTML=w.rank.length?h:'<p class="note">Nenhum resultado lançado de segunda a sexta desta semana.</p>'; }
function renderList(){
  const L=$('list'); L.innerHTML=''; const day=curDay;
  roster.forEach((r,i)=>{ const e=entry(day,r.id), ps=printSrc(day,r.id,e), av=avatarSrc(r);
    const row=document.createElement('div'); row.className='row'+(e.on?' on':''); row.dataset.id=r.id;
    row.innerHTML=`<div class="head"><img class="thumb" alt="" ${av?'':'hidden'}><div class="id"><input type="text" class="nm-in" aria-label="Nome do aluno" autocomplete="off"><input type="text" class="hd-in" aria-label="Instagram" placeholder="@instagram" autocomplete="off" autocapitalize="off"></div><label class="chk"><input type="checkbox" class="on-in" ${e.on?'checked':''}> Operou hoje</label></div>
      <div class="field"><label for="v-${r.id}">Resultado do dia (R$)</label><input type="text" class="val-in" inputmode="decimal" id="v-${r.id}" placeholder="0,00" autocomplete="off"></div>
      <label class="chk simchk"><input type="checkbox" class="sim-in" ${e.sim?'checked':''}> <span>Conta simulada</span> <small>só marque se o aluno ainda opera no simulador</small></label>
      <div class="files"><label class="btn${ps?'':' need'}">${ps?'✓ Trocar print':'Enviar print'}<input type="file" accept="image/*" class="fp" hidden></label><label class="btn">${r.avatarKey||r.avatar?'Trocar foto':'Enviar foto'}<input type="file" accept="image/*" class="fa" hidden></label><button type="button" class="rm">Remover da turma</button></div>
      ${ps?`<div class="focus"><span class="flab">Toque no valor do <b>Res. do Dia</b> pra marcar o zoom e ler o número · <button type="button" class="link readv">Ler valor do print</button></span><p class="ocrmsg" aria-live="polite" hidden></p><div class="fbox"><img alt="Print de ${esc(r.name)}: toque no resultado"><span class="mark" ${e.semPonto?'hidden':''} style="left:${e.fx*100}%;top:${e.fy*100}%"></span></div></div>`:''}`;
    L.appendChild(row);
    const q=s=>row.querySelector(s);
    if(av) q('.thumb').src=av; if(ps) q('.fbox img').src=ps;
    if(ps&&OCRMSG[r.id]&&OCRMSG[r.id].m){ const om=q('.ocrmsg'); om.textContent=OCRMSG[r.id].m; om.hidden=false; om.classList.toggle('warn',OCRMSG[r.id].warn); }
    q('.nm-in').value=r.name; q('.hd-in').value=r.handle; q('.val-in').value=brlInput(e.value);
    q('.nm-in').addEventListener('input',ev=>{ r.name=ev.target.value; save(); });
    q('.hd-in').addEventListener('input',ev=>{ r.handle=ev.target.value; save(); });
    q('.val-in').addEventListener('input',ev=>{ e.value=parseBR(ev.target.value); if(e.value>0&&!e.on){ e.on=true; q('.on-in').checked=true; row.classList.add('on'); renderTabs(); } save(); });
    q('.val-in').addEventListener('change',ev=>{ ev.target.value=brlInput(e.value); preview(); });
    q('.sim-in').addEventListener('change',ev=>{ e.sim=ev.target.checked; if(!e.sim) delete e.sim; save(); preview(r.id); status(r.name+(ev.target.checked?' marcado como conta simulada neste dia.':' volta a aparecer como conta real.')); });
    q('.on-in').addEventListener('change',ev=>{ e.on=ev.target.checked; row.classList.toggle('on',e.on); save(); renderTabs(); preview(); });
    if(ps) q('.readv').addEventListener('click',async()=>{ const im=q('.fbox img'), pk=e.printKey; rmsg(r,'Lendo o valor no print de '+r.name+'…'); try{ if(!im.complete) await im.decode(); const rd=await readPrint(im,m=>rmsg(r,m)); if(e.printKey!==pk) return;
      if(rd&&rd.value>0){ e.value=rd.value; if(rd.fx!=null){ e.fx=rd.fx; e.fy=rd.fy; delete e.semPonto; } e.on=true; save(); renderList(); preview(r.id); rmsg(r,'Valor lido no '+rd.src+' de '+r.name+': '+brl(rd.value)+'. Confira no campo.'); }
      else rmsg(r,'Não achei o valor nesse print. Toque no número do Res. do Dia ou digite.',true); }catch(err){ rmsg(r,'Não consegui ler o print ('+(err&&err.message||err)+'). Toque no número ou digite.',true); } });
    if(ps) q('.fbox img').addEventListener('click',ev=>{ const b=ev.currentTarget.getBoundingClientRect(); e.fx=clamp((ev.clientX-b.left)/b.width,0,1); e.fy=clamp((ev.clientY-b.top)/b.height,0,1); const m=q('.mark'); m.style.left=e.fx*100+'%'; m.style.top=e.fy*100+'%'; m.hidden=false; delete e.semPonto; delete e.autoFoco; save(); rmsg(r,'Zoom marcado. Lendo o valor…'); preview(r.id);
      const im=ev.currentTarget, pk=e.printKey; if(typeof ocrAt==='function') ocrAt(im,e.fx,e.fy).then(rd=>{ if(e.printKey!==pk) return; if(rd&&rd.value>0){ e.value=rd.value; e.on=true; const vi=document.querySelector(`[data-id="${r.id}"] .val-in`); if(vi) vi.value=brlInput(e.value); save(); renderTabs(); preview(r.id); rmsg(r,'Valor lido no print de '+r.name+': '+brl(rd.value)+'. Confira no campo.'); } else rmsg(r,'Zoom marcado no print de '+r.name+'. Não consegui ler o número aqui; digite o valor.',true); }).catch(()=>rmsg(r,'Zoom marcado no print de '+r.name+'.')); });
    q('.fp').addEventListener('change',ev=>{ const f=ev.target.files[0]; ev.target.value=''; if(f) takePrint(r,f); });
    q('.fa').addEventListener('change',ev=>{ const f=ev.target.files[0]; ev.target.value=''; if(f) takeAvatar(r,f); });
    q('.rm').addEventListener('click',()=>{ if(!confirm('Remover '+r.name+' da turma?\n\nOs resultados dele continuam guardados e dá para restaurar depois em "Alunos removidos".')) return; roster.splice(roster.indexOf(r),1); save(); renderList(); renderRemoved(); preview(); status(r.name+' removido. Para desfazer, use "Restaurar" em Alunos removidos.'); });
  });
}
let armedClear=0;
$('clearDay').onclick=()=>{ if(Date.now()-armedClear>4000){ armedClear=Date.now(); $('clearDay').textContent='Toque de novo pra confirmar'; setTimeout(()=>{ if(Date.now()-armedClear>=3900) $('clearDay').textContent='Limpar este dia'; },4000); return; }
  armedClear=0; $('clearDay').textContent='Limpar este dia'; const ent=days[curDay].entries; Object.values(ent).forEach(e=>{ if(e.printKey) Store.delImg(e.printKey).catch(()=>{}); }); Object.keys(ent).forEach(k=>delete ent[k]); save(); renderAll(); preview(); };
$('add').onclick=()=>{ const r={id:'u'+Date.now().toString(36),name:'Novo aluno',handle:'@',avatar:null,avatarKey:null}; roster.push(r); save(); renderList(); const el=document.querySelector(`[data-id="${r.id}"] .nm-in`); if(el){ el.focus(); el.select(); } };
$('prevWeek').onclick=async()=>{ weekOffset--; await changeWeek(); };
$('nextWeek').onclick=async()=>{ if(weekOffset<0){ weekOffset++; await changeWeek(); } };
$('thisWeek').onclick=async()=>{ weekOffset=0; curDay=todayTab(); await changeWeek(); };
async function changeWeek(){ buildWeek(); await preloadUrls(); renderAll(); preview(); }
$('play').onclick=()=>{ if(sfxOn()){ try{ AC=AC||new (window.AudioContext||window.webkitAudioContext)(); AC.resume(); }catch(e){} } preview(undefined,true); }; $('rec').onclick=record; $('guides').onchange=()=>{ if(!busy) preview(); };
try{ if(localStorage.getItem('placar:tickers')==='0') $('tickers').checked=false; }catch(e){}
try{ const v=localStorage.getItem('placar:musicVol'); if(v) $('musicVol').value=v; }catch(e){}
try{ if(localStorage.getItem('placar:parcial')==='0') $('parcial').checked=false; if(localStorage.getItem('placar:board')==='0') $('board').checked=false; }catch(e){}
$('board').onchange=()=>{ try{ localStorage.setItem('placar:board',$('board').checked?'1':'0'); }catch(e){} stopSound(); preview(); };
$('corrida').checked=corridaOn(); $('corrida').onchange=()=>{ try{ localStorage.setItem('placar:corrida',$('corrida').checked?'1':'0'); }catch(e){} stopSound(); preview(); };
$('outro').checked=outroOn(); $('outro').onchange=()=>{ try{ localStorage.setItem('placar:outro',$('outro').checked?'1':'0'); }catch(e){} stopSound(); preview(); };
/* abertura do pregão: manchete e variações do dia (chave própria, não mexe nos resultados) */
let mktTimer=0;
function mktFill(){ const d=days[curDay]&&days[curDay].date, m=(d&&MARKET[d])||{}; $('mHead').value=m.head||''; $('mIbov').value=m.ibov||''; $('mUsd').value=m.usd||''; $('mMeta').value=m.meta||''; if($('metaDay')&&THEMES[curDay]) $('metaDay').textContent='('+THEMES[curDay].label.toLowerCase()+')'; $('mktState').textContent=(m.head||m.ibov||m.usd)?'(ligada neste dia)':'(opcional)'; }
function mktSave(){ const d=days[curDay]&&days[curDay].date; if(!d) return; const old=MARKET[d]||{}, m={head:$('mHead').value.trim(),ibov:$('mIbov').value.trim(),usd:$('mUsd').value.trim()}; const mt=parseInt(String($('mMeta').value).replace(/\D/g,''),10); if(mt>0) m.meta=Math.min(600,mt); if(old.news) m.news=old.news; if(old.tape) m.tape=old.tape; if(m.head||m.ibov||m.usd||m.meta||(m.news&&m.news.length)) MARKET[d]=m; else delete MARKET[d];
  $('mktState').textContent=(m.head||m.ibov||m.usd)?'(ligada neste dia)':'(opcional)'; clearTimeout(mktTimer); mktTimer=setTimeout(()=>{ Store.set('market',MARKET).catch(()=>{}); preview(); },700); }
['mHead','mIbov','mUsd','mMeta'].forEach(id=>$(id).addEventListener('input',mktSave));
$('mClear').onclick=()=>{ $('mMeta').value=''; $('mHead').value=''; $('mIbov').value=''; $('mUsd').value=''; const d=days[curDay]&&days[curDay].date; if(d&&MARKET[d]){ delete MARKET[d].news; delete MARKET[d].tape; } RADAR_PICKS=null; mktSave(); newsFill(); };
/* ---------- informativo do Radar Trader ---------- */
let RADAR_PICKS=null;
function mktKeep(){ const d=days[curDay]&&days[curDay].date; if(!d) return null; MARKET[d]=MARKET[d]||{}; return MARKET[d]; }
function mktStore(){ clearTimeout(mktTimer); mktTimer=setTimeout(()=>{ Store.set('market',MARKET).catch(()=>{}); preview(); },500); }
function newsFill(){ const ul=$('newsPick'); if(!ul) return; const cur=newsOf().list, sel=new Set(cur.map(n=>n.t)), pool=(RADAR_PICKS&&RADAR_PICKS.day===curDay?RADAR_PICKS.list:[]).slice(); cur.forEach(n=>{ if(!pool.some(p=>p.t===n.t)) pool.unshift(n); });
  ul.innerHTML=''; pool.forEach(n=>{ const li=document.createElement('li'); li.innerHTML=`<label><input type="checkbox"${sel.has(n.t)?' checked':''}><span><b>${esc(n.cat||'Mercado')}${n.imp==='alto'?' · impacto alto':''}</b>${esc(n.t)}</span></label>`;
    li.querySelector('input').addEventListener('change',ev=>{ const m=mktKeep(); if(!m) return; let L=Array.isArray(m.news)?m.news.filter(x=>x&&x.t):[];
      if(ev.target.checked){ if(L.length>=3){ ev.target.checked=false; status('Escolha no máximo 3 notícias.',true); return; } L.push({t:n.t,cat:n.cat,imp:n.imp,r:n.r||''}); } else L=L.filter(x=>x.t!==n.t);
      m.news=L; $('mktState').textContent='(ligada neste dia)'; mktStore(); }); ul.appendChild(li); });
  $('newsPick').hidden=!pool.length; }
$('radarGet').onclick=async()=>{ const day=curDay, key=days[day]&&days[day].key; if(!key) return; const btn=$('radarGet'); btn.disabled=true; status('Puxando as notícias do Radar Trader…');
  try{ const {list,meta}=await fetchRadar(); const span=day==='sab'?6:(day==='qua'&&typeof parcialOn==='function'&&parcialOn())?2:0, picks=radarPick(list,key,span); if(day!==curDay) return;
    RADAR_PICKS={day,list:picks}; const m=mktKeep(); if(!m) return; const tp=radarTape(meta,key); if(tp&&tp.length) m.tape=tp;
    if(Array.isArray(m.news)) m.news.forEach(x=>{ if(!x.r){ const f=list.find(n=>String(n.titulo||'').trim()===x.t); if(f&&f.resumo) x.r=String(f.resumo).trim(); } });
    if(!(Array.isArray(m.news)&&m.news.length)) m.news=picks.slice(0,3).map(n=>({t:n.t,cat:n.cat,imp:n.imp,r:n.r||''}));
    if(!$('mIbov').value){ const v=radarPct(meta,key,'IBOV'); if(v){ $('mIbov').value=v; m.ibov=v; } } if(!$('mUsd').value){ const v=radarPct(meta,key,'USD'); if(v){ $('mUsd').value=v; m.usd=v; } }
    $('mktState').textContent='(ligada neste dia)'; newsFill(); mktStore(); status(picks.length?picks.length+' notícias do Radar. As 3 mais fortes já estão marcadas; troque se quiser.':'O Radar não tem notícias para esse dia.',!picks.length); }
  catch(e){ status('Não consegui puxar o Radar ('+(e&&e.message||e)+'). Confira a internet e tente de novo.',true); }
  finally{ btn.disabled=false; } };
try{ const v=localStorage.getItem('placar:newsOn'); if(v!=null) $('newsOn').checked=v==='1'; }catch(e){}
$('newsOn').addEventListener('change',()=>{ try{ localStorage.setItem('placar:newsOn',$('newsOn').checked?'1':'0'); }catch(e){} preview(); });
/* alunos removidos: os resultados continuam guardados pelo id; dá para restaurar */
function orphanIds(){ const ids=new Set(roster.map(r=>r.id)), o={}; for(const d in results) for(const id in results[d]){ if(ids.has(id)) continue; const e=results[d][id]; if(e&&(e.on||e.value||e.printKey)){ o[id]=o[id]||{n:0,last:d}; o[id].n++; if(d>o[id].last) o[id].last=d; } } return o; }
async function orphanAvatars(){ try{ const used=new Set(roster.map(r=>r.avatarKey).filter(Boolean)); return (await Store.imgKeys()).filter(k=>/^a-/.test(k)&&!used.has(k)); }catch(e){ return []; } }
async function autoRestoreMarcos(){ try{ if(localStorage.getItem('placar:fixMarcos')==='1') return; if(roster.some(r=>/marcos/i.test(r.name))){ localStorage.setItem('placar:fixMarcos','1'); return; }
    const o=orphanIds(), ids=Object.keys(o).filter(id=>/^u/.test(id)).sort((x,y)=>o[y].last.localeCompare(o[x].last)||o[y].n-o[x].n); if(!ids.length) return;
    const av=await orphanAvatars(); roster.push({id:ids[0],name:'Marcos Biroh Biroh',handle:'@',avatar:null,avatarKey:av.length===1?av[0]:null}); localStorage.setItem('placar:fixMarcos','1'); save();
    setTimeout(()=>status('Marcos Biroh Biroh foi restaurado com os resultados dele. Confira o @ e a foto.'),1500); }catch(e){} }
function renderRemoved(){ const box=$('removed'); if(!box) return; const o=orphanIds(), ids=Object.keys(o); box.hidden=!ids.length; if(!ids.length) return;
  box.querySelector('ul').innerHTML=ids.map(id=>`<li><span>Aluno removido · ${o[id].n} ${o[id].n>1?'resultados':'resultado'} (último em ${o[id].last.split('-').reverse().join('/')})</span><button type="button" data-id="${id}">Restaurar</button></li>`).join('');
  box.querySelectorAll('button[data-id]').forEach(b=>b.onclick=async()=>{ const nm=prompt('Nome do aluno a restaurar:',''); if(!nm) return; const av=await orphanAvatars(); roster.push({id:b.dataset.id,name:nm.trim(),handle:'@',avatar:null,avatarKey:av.length===1?av[0]:null}); save(); renderList(); renderRemoved(); preview(); status(nm.trim()+' restaurado com os resultados.'); }); }
/* imagens premium (OpenAI) */
try{ $('aiKey').value=localStorage.getItem('placar:openai')||''; }catch(e){}
function aiKeyMsg(){ let k=''; try{ k=(localStorage.getItem('placar:openai')||'').trim(); }catch(e){} $('aiKeyMsg').textContent=k?'Chave salva neste aparelho ✓ (termina em …'+k.slice(-4)+')':'Nenhuma chave salva'; }
function aiSalvarChave(aviso){ const v=$('aiKey').value.trim(); if(!v){ aiKeyMsg(); return; } if(!/^sk-[\w-]{20,}$/.test(v)){ $('aiKeyMsg').textContent='Essa chave não parece certa (começa com sk-). Confira e cole de novo.'; return; } try{ localStorage.setItem('placar:openai',v); }catch(e){ $('aiKeyMsg').textContent='Não consegui salvar neste aparelho.'; return; } aiKeyMsg(); if(aviso) status('Chave da OpenAI salva neste aparelho ✓'); }
$('aiKey').addEventListener('change',()=>aiSalvarChave(false));
$('aiSalvar').onclick=()=>aiSalvarChave(true);
$('aiApagar').onclick=()=>{ try{ localStorage.removeItem('placar:openai'); }catch(e){} $('aiKey').value=''; aiKeyMsg(); status('Chave da OpenAI apagada deste aparelho.'); };
aiKeyMsg();
function aiThumbs(){ let n=0; ['bull','bear','bg'].forEach(k=>{ const im=$('aiImg-'+k), b=document.querySelector(`.aiDel[data-k="${k}"]`); if(AIIMG[k]){ n++; im.src=AIURL[k]||''; b.hidden=false; } else { im.removeAttribute('src'); b.hidden=true; } }); $('aiState').textContent=n?'('+n+' de 3 prontas)':'(opcional)'; }
document.querySelectorAll('.aiGen').forEach(bt=>bt.onclick=async()=>{ const key=$('aiKey').value.trim(); if(!key){ status('Cole a chave da API da OpenAI no campo, aqui no app.',true); $('aiKey').focus(); return; }
  try{ localStorage.setItem('placar:openai',key); }catch(e){} const k=bt.dataset.k, old=bt.textContent; document.querySelectorAll('.aiGen').forEach(b=>b.disabled=true); bt.textContent='Gerando… (até 1 min)'; status('Gerando a imagem na OpenAI…');
  try{ await genAI(k,key); aiThumbs(); status('Imagem pronta e salva neste aparelho. Ela já entra no vídeo e nos stories.'); preview(); }
  catch(e){ status(e.status===401?'A OpenAI recusou a chave (inválida ou sem saldo). Confira a chave.':'A OpenAI não gerou a imagem: '+e.message,true); }
  finally{ bt.textContent=old; document.querySelectorAll('.aiGen').forEach(b=>b.disabled=false); } });
document.querySelectorAll('.aiDel').forEach(bt=>bt.onclick=async()=>{ await delAI(bt.dataset.k); aiThumbs(); preview(); });
loadAI().then(()=>{ aiThumbs(); if(loaded&&(AIIMG.bull||AIIMG.bear||AIIMG.bg)) preview(); }).catch(()=>{});
/* stories */
let lastStories=[];
$('stories').onclick=async()=>{ if(busy) return; status('Montando os stories…'); $('storiesBox').hidden=true; try{ lastStories.forEach(s=>URL.revokeObjectURL(s.url)); lastStories=await makeStories(); }catch(e){ lastStories=[]; }
  if(!lastStories.length){ status('Não há resultados lançados neste dia para os stories.',true); return; }
  $('sgrid').innerHTML=''; lastStories.forEach(s=>{ const im=new Image(); im.src=s.url; im.alt=s.name; im.title=s.name; im.onclick=()=>downloadBlob(s.blob,s.name); $('sgrid').appendChild(im); });
  $('storiesName').textContent=lastStories.length+(lastStories.length>1?' stories prontos':' story pronto'); $('storiesBox').hidden=false;
  const files=lastStories.map(s=>new File([s.blob],s.name,{type:'image/png'})); $('shareS').hidden=!(navigator.canShare&&navigator.canShare({files}));
  status('Stories prontos: salve no celular e poste na ordem (a turma primeiro, depois cada aluno).'); };
$('shareS').onclick=async()=>{ const files=lastStories.map(s=>new File([s.blob],s.name,{type:'image/png'})); try{ await navigator.share({files,title:'Stories · Trader School'}); }catch(e){ if(e&&e.name!=='AbortError') status('Não deu pra compartilhar. Use "Baixar todos".',true); } };
$('dlS').onclick=async()=>{ for(const s of lastStories){ downloadBlob(s.blob,s.name); await sleep(350); } status('Downloads iniciados: '+lastStories.length+' imagens.'); };
$('parcial').onchange=()=>{ try{ localStorage.setItem('placar:parcial',$('parcial').checked?'1':'0'); }catch(e){} quaModeUI(); stopSound(); preview(); };
$('quaMode').querySelectorAll('button').forEach(x=>x.onclick=()=>{ if(busy) return; $('parcial').checked=x.dataset.v==='1'; $('parcial').onchange(); status(x.dataset.v==='1'?'Vídeo de quarta: parcial com segunda, terça e quarta.':'Vídeo de quarta: só o resultado de hoje.'); });
/* áudio: Música + efeitos · Só efeitos · Sem som (salvo no aparelho) */
function applyAudioMode(m){ const ok=['music','track','trackOnly','sfx','none']; audioMode=ok.includes(m)?m:'music'; if((audioMode==='track'||audioMode==='trackOnly')&&!TRACK) audioMode='music';
  document.querySelectorAll('input[name=amode]').forEach(r=>r.checked=r.value===audioMode); const vol=audioMode==='music'||audioMode==='track'||audioMode==='trackOnly'; $('musicVol').disabled=!vol; $('musicSeed').disabled=audioMode!=='music'; $('musicVolLbl').classList.toggle('off',!vol);
  document.querySelectorAll('.needTrack').forEach(el=>el.classList.toggle('off',!TRACK)); document.querySelectorAll('input.needTrack').forEach(el=>el.disabled=!TRACK); }
document.querySelectorAll('input[name=amode]').forEach(r=>r.onchange=()=>{ if(!r.checked) return; applyAudioMode(r.value); stopSound(); Store.set('audioMode',audioMode).catch(()=>{}); preview(); });
function trackInfo(){ $('trackName').textContent=TRACK?(TRACK.name.replace(/\.[a-z0-9]+$/i,'')+' · '+Math.round(TRACK.bpm)+' BPM · '+Math.round(TRACK.dur)+' s'):'nenhuma enviada'; $('trackDel').hidden=!TRACK||!!TRACK.isDefault; }
$('trackIn').onchange=async ev=>{ const f=ev.target.files[0]; ev.target.value=''; if(!f) return; status('Analisando a batida da música…');
  try{ await setTrack(f); trackInfo(); applyAudioMode('track'); Store.set('audioMode','track').catch(()=>{}); stopSound(); await preview(); status('Trilha salva neste aparelho: '+Math.round(TRACK.bpm)+' BPM. Os cortes agora caem na batida dela.'); }
  catch(e){ status('Não consegui ler esse arquivo de áudio. Envie MP3, M4A ou WAV.',true); } };
$('trackDel').onclick=async()=>{ await clearTrack(); trackInfo(); applyAudioMode(TRACK?'track':'music'); Store.set('audioMode',audioMode).catch(()=>{}); stopSound(); preview(); status(TRACK?'Voltou para a trilha padrão da Trader School.':'Trilha removida deste aparelho.'); };
applyAudioMode('music'); trackInfo();
(async()=>{ let first=false, fx3=false; try{ first=localStorage.getItem('placar:trilhaPadrao')!=='2'; fx3=localStorage.getItem('placar:efeitosReais')!=='1'; }catch(e){}
  /* v5.6: a nova trilha padrão substitui a música antiga enviada neste aparelho */ if(first){ try{ await Store.delImg(TRACK_KEY); await Store.set('trackMeta',null); }catch(e){} }
  await loadTrackFromStore(); trackInfo(); let m=null; try{ m=await Store.get('audioMode'); }catch(e){} if((first||fx3)&&TRACK) m='track'; applyAudioMode(m||(TRACK?'track':'music')); if((first||fx3)&&TRACK){ try{ await Store.set('audioMode',audioMode); localStorage.setItem('placar:trilhaPadrao','2'); localStorage.setItem('placar:efeitosReais','1'); }catch(e){} } if(TRACK&&loaded) preview(); })();
$('musicVol').oninput=()=>{ try{ localStorage.setItem('placar:musicVol',$('musicVol').value); }catch(e){} };
$('musicSeed').onclick=()=>{ musicSeed=(musicSeed+1)%97; try{ localStorage.setItem('placar:musicSeed',musicSeed); }catch(e){} status('Trilha: variação '+(musicSeed+1)+'. Toque em "Tocar prévia" para ouvir.'); };

$('tickers').onchange=()=>{ try{ localStorage.setItem('placar:tickers',$('tickers').checked?'1':'0'); }catch(e){} if(!busy) preview(); };

/* ---------- virada do dia automática ---------- */
let lastToday=todayInfo().key;
async function checkDayChange(){ const k=todayInfo().key; if(k===lastToday||busy) return; const wasOnToday=weekOffset===0&&days[curDay]&&days[curDay].key===lastToday; lastToday=k;
  if(weekOffset===0){ if(wasOnToday) curDay=todayTab(); await changeWeek(); } }
document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') checkDayChange(); });
window.addEventListener('focus',checkDayChange); setInterval(checkDayChange,60000);

/* ---------- backup ---------- */
const blobToData=b=>new Promise(r=>{ const fr=new FileReader(); fr.onload=()=>r(fr.result); fr.readAsDataURL(b); });
$('backup').onclick=async()=>{ status('Montando backup…'); const keys=await Store.imgKeys(); const imgs={}; for(const k of keys){ const b=await Store.getImg(k); if(b) imgs[k]=await blobToData(b); }
  const data={app:'placar-do-pregao',version:1,savedAt:new Date().toISOString(),roster,results:prunedResults(),market:MARKET,imgs};
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'}), name='placar-backup-'+todayInfo().key+'.json';
  const file=new File([blob],name,{type:'application/json'});
  if(navigator.canShare&&navigator.canShare({files:[file]})&&/iPhone|iPad|Android/i.test(navigator.userAgent)){ try{ await navigator.share({files:[file]}); status('Backup pronto.'); return; }catch(e){} }
  downloadBlob(blob,name); status('Backup salvo: '+name); };
$('restore').onchange=async ev=>{ const f=ev.target.files[0]; ev.target.value=''; if(!f) return;
  try{ const data=JSON.parse(await f.text()); if(data.app!=='placar-do-pregao') throw 0;
    for(const [k,d] of Object.entries(data.imgs||{})){ const b=await (await fetch(d)).blob(); await Store.putImg(k,b); }
    roster=data.roster; results=data.results||{}; if(data.market&&typeof data.market==='object'){ MARKET=data.market; await Store.set('market',MARKET); } urls.clear(); await doSave(); buildWeek(); await preloadUrls(); renderAll(); preview(); status('Backup restaurado.'); }
  catch(e){ status('Esse arquivo não é um backup do Placar.',true); } };

/* ---------- instalar e atualizar ---------- */
let deferredPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredPrompt=e; $('installBtn').hidden=false; });
$('installBtn').onclick=async()=>{ if(!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice.catch(()=>{}); deferredPrompt=null; $('installBtn').hidden=true; };
window.addEventListener('appinstalled',()=>{ $('installBtn').hidden=true; });
function toast(msg,btn){ $('toastMsg').textContent=msg; $('toastBtn').hidden=!btn; $('toast').hidden=false; if(btn) $('toastBtn').onclick=btn; else setTimeout(()=>{ $('toast').hidden=true; },3500); }
if('serviceWorker' in navigator&&location.protocol!=='file:'){
  let refreshing=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{ if(refreshing) return; refreshing=true; location.reload(); });
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(reg=>{
    const offer=w=>toast('Nova versão do Placar disponível.',()=>{ $('toast').hidden=true; if(saveTimer){ clearTimeout(saveTimer); doSave(); } w.postMessage('skipWaiting'); });
    if(reg.waiting&&navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound',()=>{ const w=reg.installing; if(!w) return; w.addEventListener('statechange',()=>{ if(w.state==='installed'&&navigator.serviceWorker.controller) offer(w); }); });
    const check=()=>reg.update().catch(()=>{}); document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') check(); }); setInterval(check,30*60000);
  }).catch(()=>{});
}

/* uma vez: refaz o ponto dos prints desta semana, que podiam estar fora do valor */
function reverCirculos(){ try{ if(localStorage.getItem('placar:fixCirculos')==='1') return; const de=iso(mondayOf(0)); for(const [d,v] of Object.entries(results)) if(d>=de) for(const e of Object.values(v)) if(e.on&&e.printKey&&!e.autoFoco) e.autoFoco='rever'; localStorage.setItem('placar:fixCirculos','1'); }catch(e){} }

/* ---------- início ---------- */
(async()=>{
  curDay=todayTab(); buildWeek(); renderAll();
  try{
    const [r,res,mk]=await Promise.all([Store.get('roster'),Store.get('results'),Store.get('market')]);
    if(mk&&typeof mk==='object') MARKET=mk;
    if(Array.isArray(r)&&r.length) roster=r;
    if(res&&typeof res==='object') results=res;
    if(navigator.storage&&navigator.storage.persist) navigator.storage.persist().catch(()=>{});
    setSaved('Salvo neste aparelho ✓');
  }catch(e){ setSaved('Sem salvamento neste modo',true); }
  await autoRestoreMarcos(); await consertarVinculos(); reverCirculos();
  loaded=true; buildWeek(); await encolherPrints(); await preloadUrls(); renderAll(); renderRemoved(); preview();
  // veio do botão "Abrir o Placar" do admin: guarda a chave neste aparelho, tira do endereço e já puxa a semana
  const con=location.hash.match(/^#conectar=([\w%.~-]{8,300})$/);
  if(con){ history.replaceState(null,'',location.pathname+location.search); try{ localStorage.setItem('placar:appToken',decodeURIComponent(con[1])); await puxarDoApp(); return; }catch(e){} }
  try{ const tk=localStorage.getItem('placar:appToken'); if(tk&&navigator.onLine) await puxarDoApp(); const cf=await marcarCirculos(); if(cf&&cf.length) status('Toque no valor do Res. do Dia no print de: '+cf.join(', ')+'.',true); /* conectado: ao abrir, já puxa turma, fotos, prints e valores da semana, cada um no seu dia */ }catch(e){}
})();

/* ---------- puxar do app Trader School (aba Resultado dos alunos) ----------
   Busca os resultados salvos da semana visível, acha o aluno na turma (pelo vínculo, pelo @ ou pelo nome),
   cria quem ainda não está na lista, baixa o print para o aparelho e preenche valor, conta e zoom. */
const APP_TS='https://zfbsrrlgnraokcbiaxol.supabase.co/functions/v1/resultados-placar';
const normH=h=>String(h||'').toLowerCase().replace(/^@/,'').trim();
const normN=n=>String(n||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
function dist(a,b){ const d=Array.from({length:a.length+1},(_,i)=>[i]); for(let j=1;j<=b.length;j++) d[0][j]=j; for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++) d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1),i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]?d[i-2][j-2]+1:99); return d[a.length][b.length]; }
// Mesma pessoa com nome diferente no app e no Placar (código do app ou nome no app → @ no Placar).
// null = pessoa diferente: nunca juntar com alguém da turma só pelo primeiro nome (Lucas Vinicius não é o Lucas Rocha).
const APELIDOS_ID={'91362086-e4b2-46d9-8554-cf42b52fe94f':'@96__wolf','f75b9ae5-b41f-45eb-a3a6-407ff6b0bd51':'@khetersson','56027262-8861-4a78-998b-aecd2aacaa03':'@lucas_rocha.giordani','801c5127-6c2c-4ea1-9bd5-1bd1cc055987':null};
const APELIDOS={'felipe amaral':'@96__wolf','kethersson walyson rodrigues de amorim alvez':'@khetersson','kethersson':'@khetersson','lucas rocha':'@lucas_rocha.giordani','lucas vinicius':null};
const ID_POR_APELIDO={'@96__wolf':'91362086-e4b2-46d9-8554-cf42b52fe94f','@khetersson':'f75b9ae5-b41f-45eb-a3a6-407ff6b0bd51','@lucas_rocha.giordani':'56027262-8861-4a78-998b-aecd2aacaa03'};
function apelido(it){
  if(it.aluno_id&&it.aluno_id in APELIDOS_ID) return {h:APELIDOS_ID[it.aluno_id]};
  for(const nome of [it.nome,it.nome_arte]){ const k=normN(nome); if(k&&k in APELIDOS) return {h:APELIDOS[k]}; }
  return null;
}
function acharAluno(it){
  const ap=apelido(it);
  if(ap&&ap.h){ const r=roster.find(x=>normH(x.handle)===normH(ap.h)); if(r) return r; }
  if(ap&&ap.h===null){ const alvo=normN(it.nome); return roster.find(x=>(it.aluno_id&&x.appId===it.aluno_id)||normN(x.name)===alvo)||null; }
  if(it.aluno_id){ const porId=roster.find(x=>x.appId===it.aluno_id); if(porId) return porId; }
  const h=normH(it.insta); if(h){ const porH=roster.find(x=>normH(x.handle)===h)||(h.length>=6?roster.find(x=>{ const xh=normH(x.handle); return xh.length>=6&&dist(xh,h)<=2; }):null); if(porH) return porH; }
  for(const nome of [it.nome_arte,it.nome]){ const b=normN(nome); if(!b) continue; const pb=b.split(' ');
    const r=roster.find(x=>{ const a=normN(x.name); if(!a) return false; if(a===b) return true; const pa=a.split(' '); if(pa[0]!==pb[0]) return false; return pa.length===1||pb.length===1||pa[pa.length-1]===pb[pb.length-1]; })
      // apelido de uma palavra que aparece no nome completo (Jhonatta → Leonardo Jhonatta) ou com uma letra diferente (Keyte → Keyty)
      ||roster.find(x=>{ const pa=normN(x.name).split(' '); return pa.length===1&&pa[0].length>=4&&pb.some(w=>w===pa[0]); })
      ||roster.find(x=>{ const pa=normN(x.name).split(' '); return pa[0].length>=5&&pb[0].length>=5&&dist(pa[0],pb[0])<=1&&(pa.length===1||pb.length===1||pa[pa.length-1]===pb[pb.length-1]); });
    if(r) return r; }
  return null;
}
/* Depois de importar: lê cada print para o círculo do zoom cair em cima do Res. do Dia */
async function marcarCirculos(){
  if(typeof readPrint!=='function') return;
  const fila=[]; for(const [d,v] of Object.entries(results)) for(const [id,e] of Object.entries(v)) if(e.autoFoco&&e.printKey) fila.push([d,id,e]);
  let k=0; const conferir=[];
  for(const [d,id,e] of fila){
    k++; const r=roster.find(x=>x.id===id); status('Marcando o círculo no resultado '+k+' de '+fila.length+(r?' ('+r.name+')':'')+'…');
    try{
      const u=await urlFor(e.printKey); if(!u) continue;
      const im=new Image(); im.src=u; await im.decode();
      let rd=null, lc=null;
      if(!(e.value>0)) try{ rd=await readPrint(im); if(rd&&rd.fx!=null) lc=rd; }catch(err){}
      const v=e.value||(rd&&rd.value)||0; if(!lc&&v&&typeof ocrLocalizar==='function') try{ lc=await ocrLocalizar(im,v); }catch(err){}
      if(!e.autoFoco) continue; // a pessoa tocou no print enquanto lia: vale o toque dela
      if(lc&&lc.fx!=null){ e.fx=lc.fx; e.fy=lc.fy; delete e.semPonto; }
      else { if(e.autoFoco!=='rever'){ e.fx=e.fy=.5; e.semPonto=true; } if(r) conferir.push(r.name+' '+d.slice(8,10)+'/'+d.slice(5,7)); } // sem certeza do lugar: sem bolinha, em vez de marcar errado
      if(rd&&rd.value>0&&!(e.value>0)) e.value=rd.value;
    }catch(err){}
    delete e.autoFoco; delete e.focoApp; await doSave();
  }
  if(fila.length){ await doSave(); renderAll(); preview(); }
  return conferir;
}
/* Print no tamanho de trabalho (máx. 1800 px + melhoria de nitidez), igual ao anexo manual.
   Foto original de 12 MP do celular ocupa ~48 MB de memória cada: várias juntas travam o celular. */
async function printLeve(blob){ const c=await toCanvas(blob,1800); try{ enhance(c); }catch(e){} const b=await toBlob(c); c.width=c.height=0; return b||blob; }
/* Uma vez: reduz prints grandes que entraram por importações antigas (v5.11–5.12.3) */
async function encolherPrints(){
  try{ const chaves=new Set(); for(const v of Object.values(results)) for(const e of Object.values(v)) if(e.printKey) chaves.add(e.printKey);
    let k=0, feitos=0;
    for(const key of chaves){ k++; const b=await Store.getImg(key); if(!b||b.size<1200000) continue;
      status('Otimizando prints para o celular… '+k+' de '+chaves.size);
      try{ const nb=await printLeve(b); if(nb&&nb.size<b.size){ await Store.putImg(key,nb); const u=urls.get(key); if(u){ URL.revokeObjectURL(u); urls.delete(key); } feitos++; } }catch(e){}
    }
    if(feitos){ await preloadUrls(); renderAll(); preview(); status(feitos+' print'+(feitos>1?'s':'')+' otimizado'+(feitos>1?'s':'')+' (mais leve'+(feitos>1?'s':'')+' para gerar o vídeo).'); }
  }catch(e){}
}
/* Lança um resultado na turma (acha ou cria o aluno). Devolve true se criou aluno novo. */
async function aplicarResultado(it,blob){
  let r=acharAluno(it), novo=false;
  if(!r){ r={id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:nomeCerto(it.nome||it.nome_arte)||'Aluno',handle:it.insta?'@'+normH(it.insta):'@',avatar:null,avatarKey:null}; roster.push(r); novo=true; }
  if(it.aluno_id) r.appId=it.aluno_id; if(it.insta&&(!r.handle||r.handle==='@')) r.handle='@'+normH(it.insta);
  if(!results[it.data]) results[it.data]={};
  // já estava salvo (de uma importação anterior ou lançado à mão): não repete nem desfaz ajustes; só completa o que faltar
  const ja=results[it.data][r.id];
  if(ja&&ja.on&&ja.printKey&&ja.value>0){ const v=Number(it.valor); if(ja.imp!=null&&isFinite(v)&&v>0&&ja.imp!==v&&ja.value===ja.imp){ ja.value=v; ja.imp=v; } aplicarResultado.pulados++; return novo; }
  const e=ja||(results[it.data][r.id]={value:0,on:false,fx:.8,fy:.66,printKey:null});
  if(it.valor!=null&&it.valor!==''&&isFinite(Number(it.valor))&&!(e.value>0)){ e.value=Number(it.valor); e.imp=e.value; }
  e.on=true; if(it.simulada) e.sim=true; else delete e.sim;
  if(blob&&e.printKey){ blob=null; }
  if(blob){ try{ blob=await printLeve(blob); }catch(err){} }
  if(blob) e.autoFoco=true; // o ponto que vem do app é só o enquadramento da arte, não o lugar do valor
  if(blob){ const key='app-'+r.id+'-'+it.data; await Store.putImg(key,blob); if(e.printKey&&e.printKey!==key) Store.delImg(e.printKey).catch(()=>{}); e.printKey=key; urls.delete(key); }
  return novo;
}
/* nome igual ao do cadastro, sem o que está entre parênteses e sem palavra toda maiúscula */
const nomeCerto=n=>String(n||'').replace(/\([^)]*\)?/g,' ').trim().split(/\s+/).map((p,i)=>i&&/^(d[aeo]s?|e)$/i.test(p)?p.toLowerCase():p===p.toUpperCase()||p===p.toLowerCase()?p.charAt(0).toUpperCase()+p.slice(1).toLowerCase():p).join(' ');
/* Alunos novos: entram sozinhos na turma, com a foto da arte de boas-vindas (guardada só neste aparelho).
   Cada um entra uma vez só: quem foi removido da turma não volta. */
const ARROBAS={'2fd22b2c-7f19-42b8-a598-738c35c97421':'@hildman.bastos','6cad41a3-800d-4404-8072-9bef7fee8cdb':'@ramberson_oliveira'};
async function fotoDaArte(url){
  const resp=await fetch(url); if(!resp.ok) throw new Error('arte');
  const bmp=await createImageBitmap(await resp.blob()), k=bmp.width/1080, R=222, c=document.createElement('canvas'); c.width=c.height=520; // círculo da foto na arte, sem pegar as bandeiras
  c.getContext('2d').drawImage(bmp,(749.78-R)*k,(520.39-R)*k,2*R*k,2*R*k,0,0,520,520); if(bmp.close) bmp.close(); return toBlob(c);
}
async function fotoDoPerfil(url){ const resp=await fetch(url); if(!resp.ok) throw new Error('foto');
  const bmp=await createImageBitmap(await resp.blob()), l=Math.min(bmp.width,bmp.height), m=l*.94, c=document.createElement('canvas'); c.width=c.height=Math.min(520,Math.round(m));
  c.getContext('2d').drawImage(bmp,(bmp.width-m)/2,(bmp.height-m)/2,m,m,0,0,c.width,c.height); if(bmp.close) bmp.close(); return toBlob(c); }
async function porFoto(r,a){ // só para quem está sem foto: primeiro a da arte de boas-vindas, senão a do perfil no app
  if(r.avatarKey||r.avatar) return false;
  for(const [url,fn] of [[a.arte_url,fotoDaArte],[a.foto_url,fotoDoPerfil]]) if(url) try{ const b=await fn(url), key=newKey('a'); await Store.putImg(key,b); r.avatarKey=key; return true; }catch(e){}
  return false; }
async function puxarTurma(tk){
  let vistos={}; try{ vistos=JSON.parse(localStorage.getItem('placar:turmaVista')||'{}')||{}; }catch(e){}
  const resp=await fetch(APP_TS+'?turma=1',{headers:{'x-placar-token':tk}}); if(!resp.ok) return [];
  const {alunos=[]}=await resp.json(), novos=[]; let mudou=false;
  for(const a of alunos){
    const nome=nomeCerto(a.nome), ids=a.ids||[a.aluno_id], n=normN(nome), pn=n.split(' ');
    let r=roster.find(x=>ids.includes(x.appId))||roster.find(x=>normN(x.name)===n)
      ||roster.find(x=>{ if(!/^u/.test(x.id)||x.appId) return false; const px=normN(x.name).split(' '); return px[0]===pn[0]&&(px.length===1||pn.length===1); });
    // quem entrou pelo app fica com o nome do cadastro; se você trocar o nome aqui depois, o seu fica
    if(r&&/^u/.test(r.id)&&(!r.nomeApp||r.name===r.nomeApp)&&(r.name!==nome||r.nomeApp!==nome)){ r.name=nome; r.nomeApp=nome; mudou=true; }
    if(a.novo===false){ if(r&&await porFoto(r,a)) mudou=true; continue; }
    if(!r){ if(vistos[a.aluno_id]) continue; r={id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:nome,nomeApp:nome,handle:'@',avatar:null,avatarKey:null}; roster.push(r); novos.push(r.name.split(' ')[0]); mudou=true; }
    if(!r.appId){ r.appId=a.aluno_id; mudou=true; }
    if((!r.handle||r.handle==='@')&&ARROBAS[a.aluno_id]){ r.handle=ARROBAS[a.aluno_id]; mudou=true; }
    if(await porFoto(r,a)) mudou=true;
    vistos[a.aluno_id]=1;
  }
  if(mudou){ await doSave(); await preloadUrls(); renderList(); renderRemoved(); preview(); }
  try{ localStorage.setItem('placar:turmaVista',JSON.stringify(vistos)); }catch(e){}
  return novos;
}
const avisoTurma=n=>n.length?(n.length>1?'Alunos novos na turma: ':'Aluno novo na turma: ')+n.join(', ')+'.':'';

async function puxarDoApp(){
  let tk=localStorage.getItem('placar:appToken');
  if(!tk){ tk=(prompt('Cole a chave do app Trader School (no admin: Resultados da turma > Abrir o Placar > Copiar a chave). Ela fica guardada só neste aparelho.','')||'').trim(); if(!tk) return; }
  const mon=mondayOf(weekOffset), sab=new Date(mon); sab.setDate(mon.getDate()+5);
  const btn=$('puxarApp'); btn.disabled=true; status('Buscando no app os resultados da semana…');
  try{
    const resp=await fetch(APP_TS+'?de='+iso(mon)+'&ate='+iso(sab),{headers:{'x-placar-token':tk}});
    if(resp.status===401){ localStorage.removeItem('placar:appToken'); status('Chave do app inválida. Toque de novo e cole a chave certa.',true); return; }
    if(!resp.ok){ status('O app não respondeu ('+resp.status+'). Tente de novo.',true); return; }
    localStorage.setItem('placar:appToken',tk);
    const {resultados:lista=[]}=await resp.json(); let turma=''; try{ turma=avisoTurma(await puxarTurma(tk)); }catch(e){}
    if(!lista.length){ status((turma?turma+' ':'')+'Nenhum aluno salvou resultado no app nesta semana.'); return; }
    let novos=0, feitos=0, semPrint=0; aplicarResultado.pulados=0;
    for(const it of lista){
      const jaTem=(()=>{ const x=acharAluno(it), e=x&&results[it.data]&&results[it.data][x.id]; return !!(e&&e.on&&e.printKey&&e.value>0); })(); // já salvo aqui: não baixa o print de novo
      let blob=null; if(it.print_url&&!jaTem){ try{ blob=await (await fetch(it.print_url)).blob(); }catch(err){ semPrint++; } }
      if(await aplicarResultado(it,blob)) novos++;
      feitos++;
    }
    if(novos) try{ await puxarTurma(tk); }catch(e){} // foto e nome de quem acabou de entrar por um resultado
    await doSave(); buildWeek(); await preloadUrls(); renderAll(); preview();
    const conf=await marcarCirculos()||[];
    if(conf.length) setTimeout(()=>status('Confira o círculo (toque no Res. do Dia no print) de: '+conf.join(', ')+'.',true),4000);
    { const jaSalvos=aplicarResultado.pulados||0; feitos-=jaSalvos; if(!feitos){ status((turma?turma+' ':'')+'Tudo em dia: os '+jaSalvos+' resultados da semana já estavam no Placar.'); return; } }
    status(feitos+' resultado'+(feitos>1?'s':'')+' puxado'+(feitos>1?'s':'')+' do app'+(novos?' · '+novos+' aluno'+(novos>1?'s':'')+' novo'+(novos>1?'s':'')+' na lista':'')+(semPrint?' · '+semPrint+' print'+(semPrint>1?'s':'')+' não baixou':'')+'. '+(turma?turma+' ':'')+'Confira os valores antes de gerar o vídeo.');
  }catch(err){ status('Sem conexão com o app Trader School.',true); }
  finally{ btn.disabled=false; }
}
$('puxarApp').onclick=puxarDoApp;
$('trocarChaveApp').onclick=()=>{ localStorage.removeItem('placar:appToken'); status('Chave do app apagada deste aparelho. No próximo "Puxar", cole a nova.'); };


/* ---------- importar o que foi baixado do app (aba Resultados da turma) ----------
   Aceita o ZIP "Baixar prints (ZIP)", a pasta já descompactada ou só a planilha (CSV).
   Dentro: resultados.json (ou o CSV), e uma pasta por dia com "Nome-do-Aluno-print.jpg". */
const slugApp=n=>String(n||'aluno').replace(/[^\p{L}\p{N} ]/gu,'').trim().replace(/\s+/g,'-');
async function lerZip(file){
  const buf=new Uint8Array(await file.arrayBuffer()), dv=new DataView(buf.buffer), out=new Map();
  let fim=-1; for(let i=buf.length-22;i>=Math.max(0,buf.length-65557);i--){ if(dv.getUint32(i,true)===0x06054b50){ fim=i; break; } }
  if(fim<0) throw new Error('não parece um ZIP');
  let p=dv.getUint32(fim+16,true); const n=dv.getUint16(fim+10,true), dec=new TextDecoder();
  for(let k=0;k<n;k++){
    if(dv.getUint32(p,true)!==0x02014b50) break;
    const metodo=dv.getUint16(p+10,true), tam=dv.getUint32(p+20,true), ln=dv.getUint16(p+28,true), lx=dv.getUint16(p+30,true), lc=dv.getUint16(p+32,true), loc=dv.getUint32(p+42,true);
    const nome=dec.decode(buf.subarray(p+46,p+46+ln)); p+=46+ln+lx+lc;
    if(nome.endsWith('/')) continue;
    const ini=loc+30+dv.getUint16(loc+26,true)+dv.getUint16(loc+28,true), dados=buf.subarray(ini,ini+tam);
    let blob;
    if(metodo===0) blob=new Blob([dados]);
    else if(metodo===8){ if(typeof DecompressionStream==='undefined') throw new Error('este aparelho não abre ZIP compactado; atualize o sistema ou importe a pasta/planilha'); blob=await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob(); }
    else continue;
    out.set(nome,blob);
  }
  return out;
}
function lerCsv(txt){
  const linhas=txt.replace(/^﻿/,'').split(/\r?\n/).filter(l=>l.trim()); if(!linhas.length) return [];
  const sep=linhas[0].includes(';')?';':',';
  const campos=l=>{ const o=[]; let c='', q=false; for(let i=0;i<l.length;i++){ const ch=l[i]; if(q){ if(ch==='"'&&l[i+1]==='"'){ c+='"'; i++; } else if(ch==='"') q=false; else c+=ch; } else if(ch==='"') q=true; else if(ch===sep){ o.push(c); c=''; } else c+=ch; } o.push(c); return o; };
  const cab=campos(linhas[0]).map(h=>normN(h)), col=nome=>cab.indexOf(nome);
  const [iD,iA,iI,iV,iC]=['data','aluno','instagram','valor','conta'].map(col);
  if(iD<0||iA<0) return [];
  return linhas.slice(1).map(campos).map(c=>({data:(c[iD]||'').trim(),aluno:(c[iA]||'').trim(),instagram:iI>=0?(c[iI]||'').replace(/^'/,'').trim():'',valor:iV>=0&&(c[iV]||'').trim()!==''?Number(String(c[iV]).replace(/\.(?=\d{3}(\D|$))/g,'').replace(',','.')):null,conta:iC>=0?(c[iC]||'').trim():'real'}));
}
async function importarArquivos(files){
  const mapa=new Map();
  for(const f of files){
    if(/\.zip$/i.test(f.name)){ try{ for(const [k,v] of await lerZip(f)) mapa.set(k,v); }catch(err){ status('Não consegui abrir o ZIP '+f.name+(err&&err.message?' ('+err.message+')':'')+'.',true); return; } }
    else mapa.set((f.webkitRelativePath||f.name).split('/').slice(f.webkitRelativePath?1:0).join('/')||f.name,f);
  }
  // tira a pasta de fora (resultados-semana-AAAA-MM-DD/...) se o ZIP ou a pasta vierem com ela
  const arq=new Map(); for(const [k,v] of mapa){ const partes=k.split('/').filter(x=>x&&!x.startsWith('.')&&x!=='__MACOSX'); if(k.includes('__MACOSX')) continue; const i=partes.findIndex(x=>/^\d{4}-\d{2}-\d{2}$/.test(x)); arq.set(i>=0?partes.slice(i).join('/'):partes[partes.length-1],v); }
  let lista=[];
  const json=[...arq.keys()].find(k=>/(^|\/)resultados\.json$/i.test(k));
  if(json){ try{ lista=JSON.parse(await arq.get(json).text()); }catch(err){ lista=[]; } }
  if(!lista.length){ const c=[...arq.keys()].find(k=>/\.csv$/i.test(k)); if(c) lista=lerCsv(await arq.get(c).text()); }
  if(!lista.length){ status('Não achei a planilha (CSV) nem o resultados.json no que você escolheu.',true); return; }
  status('Importando '+lista.length+' resultados…');
  let novos=0, feitos=0, comPrint=0; const datas=[]; aplicarResultado.pulados=0;
  for(const x of lista){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(x.data||'')||!x.aluno) continue;
    const base=x.data+'/'+slugApp(x.aluno)+'-print';
    const chave=[...arq.keys()].find(k=>k.startsWith(base+'.'));
    const blob=chave?arq.get(chave):null; if(blob) comPrint++;
    const it={data:x.data,aluno_id:x.aluno_id||null,nome_arte:x.nome_arte||null,nome:x.aluno,insta:x.instagram||null,valor:x.valor,simulada:x.conta==='simulada',fx:x.foco_x??null,fy:x.foco_y??null};
    if(await aplicarResultado(it,blob)) novos++;
    feitos++; datas.push(x.data);
  }
  if(datas.length){ const d=new Date(datas.sort()[0]+'T12:00:00'), seg=new Date(d); seg.setDate(d.getDate()-((d.getDay()+6)%7)); weekOffset=Math.min(0,Math.round((seg-mondayOf(0))/(7*864e5))); }
  await doSave(); buildWeek(); await preloadUrls(); renderAll(); preview();
  const conf=await marcarCirculos()||[];
  const pul=aplicarResultado.pulados||0; feitos-=pul;
  status((feitos?feitos+' resultado'+(feitos>1?'s':'')+' novo'+(feitos>1?'s':''):'Nenhum resultado novo')+(pul?' · '+pul+' já estava'+(pul>1?'m':'')+' salvo'+(pul>1?'s':'')+' (não repeti)':'')+(novos?' · '+novos+' aluno'+(novos>1?'s':'')+' novo'+(novos>1?'s':'')+' na lista':'')+'.'+(conf.length?' Confira o círculo (toque no Res. do Dia no print) de: '+conf.join(', ')+'.':' Círculos marcados no Res. do Dia.'),!!conf.length);
}
$('importArq').onchange=async e=>{ const f=[...e.target.files]; e.target.value=''; if(f.length) await importarArquivos(f); };
$('importPasta').onchange=async e=>{ const f=[...e.target.files]; e.target.value=''; if(f.length) await importarArquivos(f); };

/* arrastar e soltar: ZIP, planilha ou a pasta inteira em qualquer lugar do Placar */
async function lerEntrada(ent,cam,out){
  if(ent.isFile){ const f=await new Promise((ok,er)=>ent.file(ok,er)); out.push(new File([f],f.name,{type:f.type,lastModified:f.lastModified})); Object.defineProperty(out[out.length-1],'webkitRelativePath',{value:cam+f.name}); return; }
  if(ent.isDirectory){ const rd=ent.createReader(); let lote; do{ lote=await new Promise((ok,er)=>rd.readEntries(ok,er)); for(const e of lote) await lerEntrada(e,cam+ent.name+'/',out); }while(lote.length); }
}
let arrastando=0;
addEventListener('dragenter',e=>{ if(![...(e.dataTransfer?.types||[])].includes('Files')) return; e.preventDefault(); arrastando++; document.body.classList.add('soltando'); });
addEventListener('dragleave',()=>{ if(--arrastando<=0){ arrastando=0; document.body.classList.remove('soltando'); } });
addEventListener('dragover',e=>{ if([...(e.dataTransfer?.types||[])].includes('Files')) e.preventDefault(); });
addEventListener('drop',async e=>{
  if(!e.dataTransfer?.files?.length) return; e.preventDefault(); arrastando=0; document.body.classList.remove('soltando');
  if(e.target.closest&&e.target.closest('input[type=file]')) return;
  const itens=[...e.dataTransfer.items].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
  const arqs=[]; if(itens.some(i=>i.isDirectory)) for(const i of itens) await lerEntrada(i,'',arqs); else arqs.push(...e.dataTransfer.files);
  const uteis=arqs.filter(f=>/\.(zip|csv|json|jpe?g|png|webp|heic)$/i.test(f.name));
  if(!uteis.some(f=>/\.(zip|csv|json)$/i.test(f.name))){ status('Solte aqui o ZIP, a planilha ou a pasta baixados do app.',true); return; }
  await importarArquivos(uteis);
});

/* v5.12.2: desfaz vínculos errados de importações anteriores (uma vez por aparelho) */
async function consertarVinculos(){
  try{ if(localStorage.getItem('placar:fixVinculos')==='1') return;
    let mudou=false;
    const mover=(de,para)=>{ for(const v of Object.values(results)){ if(v[de.id]){ if(v[de.id].on||v[de.id].value>0||v[de.id].printKey||!v[para.id]) v[para.id]=v[de.id]; delete v[de.id]; mudou=true; } } };
    // a) Lucas Rocha recebeu resultados do Lucas Vinicius
    const VIN='801c5127-6c2c-4ea1-9bd5-1bd1cc055987', rocha=roster.find(x=>normH(x.handle)==='lucas_rocha.giordani');
    if(rocha){
      const doVin=Object.entries(results).filter(([,v])=>v[rocha.id]&&String(v[rocha.id].printKey||'').startsWith('app-'+rocha.id+'-'));
      if(rocha.appId===VIN||doVin.length){
        let vin=roster.find(x=>x!==rocha&&(x.appId===VIN||normN(x.name)==='lucas vinicius'));
        if(!vin){ vin={id:'u'+Date.now().toString(36)+'lv',name:'Lucas Vinicius',handle:'@',avatar:null,avatarKey:null}; roster.push(vin); }
        vin.appId=VIN; if(rocha.appId===VIN) delete rocha.appId;
        for(const [,v] of doVin){ v[vin.id]=v[rocha.id]; delete v[rocha.id]; }
        mudou=true;
      }
    }
    // b) Kethersson e Felipe Amaral criados à parte: junta no Keko e no Felipe Alves
    for(const [h,nomes] of [['@khetersson',['kethersson walyson rodrigues de amorim alvez','kethersson']],['@96__wolf',['felipe amaral']]]){
      const alvo=roster.find(x=>normH(x.handle)===normH(h)); if(!alvo) continue;
      for(const dup of roster.filter(x=>x!==alvo&&(nomes.includes(normN(x.name))||x.appId===ID_POR_APELIDO[h]))){
        mover(dup,alvo); if(dup.appId) alvo.appId=dup.appId; roster.splice(roster.indexOf(dup),1); mudou=true;
      }
    }
    localStorage.setItem('placar:fixVinculos','1');
    if(mudou){ await doSave(); setTimeout(()=>status('Arrumei os vínculos: Keko = Kethersson, Felipe Alves = Felipe Amaral, e o Lucas Vinicius saiu do Lucas Rocha. Confira a semana.'),1800); }
  }catch(e){}
}
