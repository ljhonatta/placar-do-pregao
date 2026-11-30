/* Placar do Pregão — "Meta batida em X minutos" (antes dos resultados) e "Fuja da corrida de ratos" (antes da logo). */
'use strict';
/* ---------- meta batida ---------- */
function metaMin(){ const d=days[curDay]&&days[curDay].date, m=(d&&MARKET[d])||{}; return +m.meta>0?+m.meta:0; }
function metaFmt(n){ if(n<60) return {big:String(n),unit:n===1?'MINUTO':'MINUTOS'}; const h=Math.floor(n/60), r=n%60; return {big:h+'H'+(r?String(r).padStart(2,'0'):''),unit:r?'DE PREGÃO':(h===1?'HORA':'HORAS')}; }
const metaOn=()=>metaMin()>0;
function sceneMeta(c,t){ const N=metaMin(), F=metaFmt(N), cx=540, cy=1000, R=250, p=eo(seg(t,.7,1.9)), land=seg(t,1.9,2.25);
  terminalBg(c,t,[[AIIMG.bull||AIIMG.bg,.32]]);
  soft(c,MODE==='week'?'ESTA SEMANA, NOSSOS ALUNOS':'HOJE, NOSSOS ALUNOS',540,560,fBold(32),WH,t,.1,'type',{dur:.5,sp:8});
  const l2='BATERAM A META EM'; soft(c,l2,540,650,fBlack(fitF(c,l2,920,fBlack,78)),O,t,.35,'rise',{big:true});
  const a=eo(seg(t,.45,.9)); if(a>0){ c.save(); c.globalAlpha*=a;
    const g=c.createRadialGradient(cx,cy,R*.2,cx,cy,R*1.6); g.addColorStop(0,'rgba(255,106,19,'+(.22+.25*Math.sin(Math.PI*land))+')'); g.addColorStop(1,'rgba(255,106,19,0)'); c.fillStyle=g; c.fillRect(0,cy-R*1.7,W,R*3.4);
    for(let i=0;i<60;i++){ const an=-Math.PI/2+i/60*Math.PI*2, r1=R+30, r2=R+(i%5?40:54); c.strokeStyle=i/60<=p?O:'rgba(255,255,255,.18)'; c.lineWidth=i%5?3:5; c.beginPath(); c.moveTo(cx+Math.cos(an)*r1,cy+Math.sin(an)*r1); c.lineTo(cx+Math.cos(an)*r2,cy+Math.sin(an)*r2); c.stroke(); }
    c.lineWidth=20; c.strokeStyle='rgba(255,255,255,.08)'; c.beginPath(); c.arc(cx,cy,R,0,7); c.stroke();
    if(p>0){ c.save(); c.shadowColor='rgba(255,106,19,.8)'; c.shadowBlur=30*Q; c.lineCap='round'; c.strokeStyle=O; c.beginPath(); c.arc(cx,cy,R,-Math.PI/2,-Math.PI/2+p*Math.PI*2); c.stroke(); c.restore(); }
    const shown=N<60?String(Math.round(N*p)):F.big, z=1+.12*Math.sin(Math.PI*land), f=fBlack(fitF(c,F.big,R*1.5,fBlack,N<60?300:190));
    c.save(); c.translate(cx,cy-18); c.scale(z,z); c.shadowColor='rgba(255,106,19,.55)'; c.shadowBlur=40*Q; txt(c,shown,0,0,f,WH,'center'); c.restore();
    txt(c,F.unit,cx,cy+R*.52,fBold(38),O,'center',10); c.restore(); }
  soft(c,'de mercado aberto.',540,1350,fSerif(56),'#E7E5E1',t,2.0,'ghost');
  soft(c,'Disciplina e leitura de vela.',540,1420,fMed(28),'#9C9893',t,2.4,'ghost'); }
function metaScene(){ const cues=[[.05,'swish'],[.15,'type'],[.4,'whoosh']]; for(let x=.75;x<1.9;x+=.2) cues.push([x,'click']); cues.push([1.9,'impact'],[1.92,'cash'],[2.4,'pop']);
  return mkScene('cover',4.6,sceneMeta,cues); }

/* ---------- fuja da corrida de ratos ---------- */
const CORR={img:null,gray:null,loading:null};
const corridaOn=()=>{ try{ return localStorage.getItem('placar:corrida')!=='0'; }catch(e){ return true; } };
function loadCorrida(){ if(CORR.loading) return CORR.loading;
  CORR.loading=new Promise(ok=>{ const im=new Image(); im.onload=()=>{ CORR.img=im; try{ const g=document.createElement('canvas'); g.width=im.naturalWidth; g.height=im.naturalHeight; const x=g.getContext('2d'); x.drawImage(im,0,0);
      const id=x.getImageData(0,0,g.width,g.height), d=id.data; for(let i=0;i<d.length;i+=4){ const l=(.3*d[i]+.59*d[i+1]+.11*d[i+2])*.78; d[i]=d[i+1]=d[i+2]=Math.min(255,(l-128)*1.12+128); } x.putImageData(id,0,0); CORR.gray=g; }catch(e){ CORR.gray=null; } ok(true); };
    im.onerror=()=>ok(false); im.src='assets/corrida.jpg'; }); return CORR.loading; }
/* desenha a imagem com a câmera: zoom (1 = largura da tela), ponto da imagem (ix,iy) colocado em (sx,sy) */
function corrCam(c,src,zoom,ix,iy,sx,sy){ const iw=CORR.img.naturalWidth, s=W/iw*zoom; c.drawImage(src,sx-ix*s,sy-iy*s,iw*s,CORR.img.naturalHeight*s); }
function sceneCorrida(c,t){ c.fillStyle='#000'; c.fillRect(0,0,W,H); if(!CORR.img) return;
  const A={z:2.25,ix:290,iy:720,sy:820}, B={z:1+.035*seg(t,3.6,7.6),ix:470,iy:1170,sy:1221}, m=eo(seg(t,2.5,3.7)), L=(a,b)=>a+(b-a)*m;
  const z=t<2.5?A.z-.12*seg(t,0,2.5):L(A.z-.12,B.z), ix=L(A.ix,B.ix)+(t<2.5?40*seg(t,0,2.5):40*(1-m)), iy=L(A.iy,B.iy), sy=L(A.sy,B.sy);
  corrCam(c,CORR.gray||CORR.img,z,ix,iy,540,sy);
  const w=eo(seg(t,2.6,3.8)); if(w>0){ const x0=W*(1-w); c.save(); c.beginPath(); c.rect(x0,0,W-x0+1,H); c.clip(); corrCam(c,CORR.img,z,ix,iy,540,sy); c.restore();
    if(w<1){ const g=c.createLinearGradient(x0-90,0,x0+40,0); g.addColorStop(0,'rgba(255,106,19,0)'); g.addColorStop(.75,'rgba(255,150,60,.75)'); g.addColorStop(1,'rgba(255,106,19,0)'); c.fillStyle=g; c.fillRect(x0-90,0,130,H); } }
  /* fase 1: a corrida */
  const a1=1-eo(seg(t,2.4,3.0)); if(a1>0){ c.save(); c.globalAlpha*=a1; const g=c.createLinearGradient(0,1000,0,1260); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.6,'rgba(0,0,0,.94)'); g.addColorStop(1,'rgba(0,0,0,1)'); c.fillStyle=g; c.fillRect(0,1000,W,H-1000);
    soft(c,'Todo dia, a mesma corrida.',540,1300,fSerif(fitF(c,'Todo dia, a mesma corrida.',920,fSerif,64)),WH,t,.35,'ghost');
    soft(c,'Mesmo trânsito. Mesmo chefe. Mesmo salário.',540,1380,fMed(fitF(c,'Mesmo trânsito. Mesmo chefe. Mesmo salário.',900,fMed,32)),'#B9B5AF',t,1.1,'ghost'); c.restore(); }
  /* fase 3: o pôster em cor + a escolha */
  const a3=eo(seg(t,3.6,4.2)); if(a3>0){ c.save(); c.globalAlpha*=a3; const g=c.createLinearGradient(0,330,0,560); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(.5,'rgba(0,0,0,.55)'); g.addColorStop(1,'rgba(0,0,0,0)'); c.fillStyle=g; c.fillRect(0,330,W,230); c.restore();
    c.save(); c.shadowColor='rgba(0,0,0,.85)'; c.shadowBlur=18*Q; soft(c,'Nossos alunos escolheram outro caminho.',540,450,fSerif(fitF(c,'Nossos alunos escolheram outro caminho.',940,fSerif,46)),WH,t,3.7,'ghost'); c.restore(); }
  const sw=seg(t,4.7,5.9); if(sw>0&&sw<1){ c.save(); c.beginPath(); c.rect(0,980,W,490); c.clip(); c.globalCompositeOperation='lighter'; const x=-300+sw*(W+600), g=c.createLinearGradient(x-160,0,x+160,0); g.addColorStop(0,'rgba(255,170,90,0)'); g.addColorStop(.5,'rgba(255,190,120,.42)'); g.addColorStop(1,'rgba(255,170,90,0)'); c.fillStyle=g; c.translate(x,1225); c.rotate(-.35); c.fillRect(-160,-500,320,1000); c.restore(); }
  { const g=c.createLinearGradient(0,1640,0,1800); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,1)'); c.fillStyle=g; c.fillRect(0,1640,W,H-1640); }
  const fb=1-eo(seg(t,0,.5)); if(fb>0){ c.fillStyle='rgba(0,0,0,'+fb+')'; c.fillRect(0,0,W,H); } }
function corridaScene(){ const o=mkScene('cover',7.6,sceneCorrida,[[.35,'pop'],[2.6,'whoosh'],[3.2,'hit'],[3.7,'type']]); o.isFull=true; return o; }
/* story da meta (estático, mesma linguagem da cena) */
function storyMeta(){ const [c,g]=newStory(), N=metaMin(), F=metaFmt(N), cx=540, cy=1080, R=270, dt=(days[curDay]&&days[curDay].date)||'';
  txt(g,curDay==='sab'?'ESTA SEMANA, NOSSOS ALUNOS':'HOJE, NOSSOS ALUNOS',540,620,fBold(34),'#FFFFFF','center',8);
  const l2='BATERAM A META EM'; txt(g,l2,540,715,fBlack(fitF(g,l2,940,fBlack,82)),O,'center');
  const gl=g.createRadialGradient(cx,cy,R*.2,cx,cy,R*1.7); gl.addColorStop(0,'rgba(255,106,19,.32)'); gl.addColorStop(1,'rgba(255,106,19,0)'); g.fillStyle=gl; g.fillRect(0,cy-R*1.8,1080,R*3.6);
  for(let i=0;i<60;i++){ const an=-Math.PI/2+i/60*Math.PI*2, r1=R+32, r2=R+(i%5?42:58); g.strokeStyle=O; g.lineWidth=i%5?3:5; g.beginPath(); g.moveTo(cx+Math.cos(an)*r1,cy+Math.sin(an)*r1); g.lineTo(cx+Math.cos(an)*r2,cy+Math.sin(an)*r2); g.stroke(); }
  g.save(); g.lineWidth=22; g.shadowColor='rgba(255,106,19,.8)'; g.shadowBlur=34; g.strokeStyle=O; g.beginPath(); g.arc(cx,cy,R,0,7); g.stroke(); g.restore();
  g.save(); g.shadowColor='rgba(255,106,19,.55)'; g.shadowBlur=44; txt(g,F.big,cx,cy-20,fBlack(fitF(g,F.big,R*1.5,fBlack,N<60?320:200)),'#FFFFFF','center'); g.restore();
  txt(g,F.unit,cx,cy+R*.52,fBold(40),O,'center',10);
  txt(g,'de mercado aberto.',540,1470,fSerif(60),'#E7E5E1','center'); txt(g,(THEMES[curDay]?THEMES[curDay].label.toLowerCase()+' · ':'')+dt,540,1545,fMed(30),'#9C9893','center');
  return c; }
