/* Placar do Pregão — leitura automática do valor no print (OCR roda no próprio aparelho, sem enviar a imagem para fora).
   Ao anexar o print: procura a linha "Res. do Dia" (ou "Res. Aberto", se o dia estiver zerado), lê o valor e marca o zoom nele.
   Ao tocar no print: lê o número que está no ponto tocado. */
'use strict';
let OCRW=null, OCRBUSY=Promise.resolve();
const OCRBASE=()=>new URL('vendor/ocr/',location.href).href;
function loadScript(src){ return new Promise((ok,err)=>{ if(window.Tesseract) return ok(); const s=document.createElement('script'); s.src=src; s.onload=()=>ok(); s.onerror=err; document.head.appendChild(s); }); }
const MOBILE=/iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform||''));
function withTimeout(p,ms,msg){ let t; return Promise.race([p,new Promise((_,rej)=>{ t=setTimeout(()=>rej(Object.assign(new Error(msg),{timeout:true})),ms); })]).finally(()=>clearTimeout(t)); }
function ocrReset(){ const w=OCRW; OCRW=null; OCRP=null; try{ w&&w.terminate&&w.terminate(); }catch(e){} }
let OCRP=null;
async function ocrWorker(){ if(OCRW) return OCRW; if(OCRP) return OCRP;
  OCRP=(async()=>{ await loadScript(OCRBASE()+'tesseract.min.js');
    const w=await Tesseract.createWorker('eng',1,{workerPath:OCRBASE()+'worker.min.js',corePath:OCRBASE(),langPath:OCRBASE()+'lang',gzip:true,workerBlobURL:false,
      errorHandler:e=>{ try{ OCRLOG&&OCRLOG('Erro no leitor: '+(e&&e.message||e)); }catch(x){} },
      logger:m=>{ try{ if(!OCRLOG||!m||!m.status) return; if(/load|initializ/i.test(m.status)) OCRLOG('Preparando o leitor de print… '+Math.round((m.progress||0)*100)+'%'); else if(/recogniz/i.test(m.status)) OCRLOG('Lendo o print… '+Math.round((m.progress||0)*100)+'%'); }catch(e){} }});
    OCRW=w; return w; })();
  try{ return await withTimeout(OCRP,MOBILE?120000:90000,'o leitor de print demorou demais para carregar (internet lenta?)'); }catch(e){ ocrReset(); throw e; } }
let OCRLOG=null;
/* prepara o recorte: tons de cinza, texto escuro sobre fundo claro, contraste esticado, ampliado */
function ocrCanvas(src,sx,sy,sw,sh,scale){ const c=document.createElement('canvas'); c.width=Math.max(8,Math.round(sw*scale)); c.height=Math.max(8,Math.round(sh*scale)); const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height);
  const id=g.getImageData(0,0,c.width,c.height), d=id.data; let sum=0; const L=new Float32Array(d.length/4); for(let i=0,j=0;i<d.length;i+=4,j++){ const l=Math.max(d[i],d[i+1],d[i+2])*.6+(.299*d[i]+.587*d[i+1]+.114*d[i+2])*.4; L[j]=l; sum+=l; }
  const dark=sum/L.length<128; let lo=255,hi=0; for(let j=0;j<L.length;j++){ let l=dark?255-L[j]:L[j]; L[j]=l; if(l<lo) lo=l; if(l>hi) hi=l; } const k=255/Math.max(1,hi-lo);
  for(let i=0,j=0;i<d.length;i+=4,j++){ const v=Math.max(0,Math.min(255,(L[j]-lo)*k)); d[i]=d[i+1]=d[i+2]=v; d[i+3]=255; } g.putImageData(id,0,0); return c; }
const MONEY=/-?\s*(?:R\s?\$\s?)?\d{1,3}(?:[.\s]?\d{3})*,\s?\d{2}/g;
function moneyIn(s){ const t=String(s||'').replace(/[Oo]/g,'0').replace(/[lI|]/g,'1').replace(/S(?=\d)/g,'5'); const out=[]; let m; MONEY.lastIndex=0; while((m=MONEY.exec(t))){ const raw=m[0].replace(/R\s?\$/,'').replace(/\s/g,''); const v=parseFloat(raw.replace(/\./g,'').replace(',','.')); if(isFinite(v)) out.push({v,raw,i:m.index}); } return out; }
const imgW=i=>i.naturalWidth||i.width, imgH=i=>i.naturalHeight||i.height;
function run(fn){ const p=OCRBUSY.then(fn,fn); OCRBUSY=p.catch(()=>{}); return p; }

/* lê o print inteiro e acha "Res. do Dia" (o OCR às vezes lê "Res-doDa", "Res.do Dia"…) */
const RE_DIA=/(r[e3]s(ult\w{0,4})?|lucr[o0]|p\s?\/?\s?l|ganh\w{0,2})\W{0,4}(d[o0]\W{0,3})?d[il1]?[a4]\b/i, RE_AB=/r[e3]s(ult\w{0,4})?\W{0,4}ab[e3]?rt/i;
function ocrPass(data,cv){ const lines=(data.lines||[]).map(l=>({text:l.text.replace(/\s+/g,' '),words:l.words||[],bbox:l.bbox}));
  const rows=[]; (data.words||[]).forEach(wd=>{ const cy=(wd.bbox.y0+wd.bbox.y1)/2, h=wd.bbox.y1-wd.bbox.y0; let r=rows.find(r=>Math.abs(r.cy-cy)<Math.max(8,h*.6)); if(!r){ r={cy,ws:[]}; rows.push(r); } r.ws.push(wd); });
  rows.forEach(r=>{ r.ws.sort((a,b)=>a.bbox.x0-b.bbox.x0); lines.push({text:r.ws.map(w=>w.text).join(' '),words:r.ws,bbox:r.ws[0].bbox}); });
  const where=(ln,m)=>{ const key=m.raw.replace(/[^\d]/g,'').slice(0,4); const wd=ln.words.find(w=>w.text.replace(/[^\d]/g,'').includes(key))||ln.words.filter(w=>/\d/.test(w.text)).pop(); const bb=wd?wd.bbox:ln.bbox; return {fx:((bb.x0+bb.x1)/2)/cv.width,fy:((bb.y0+bb.y1)/2)/cv.height}; };
  const pick=re=>{ for(const ln of lines){ if(!re.test(ln.text)) continue; const ms=moneyIn(ln.text.slice(ln.text.search(re))); if(!ms.length) continue; const m=ms[0]; return Object.assign({value:Math.abs(m.v),neg:m.v<0},where(ln,m)); } return null; };
  const dia=pick(RE_DIA), ab=pick(RE_AB);
  if(dia&&dia.value>0) return Object.assign(dia,{src:'Res. do Dia'}); if(ab&&ab.value>0) return Object.assign(ab,{src:'Res. Aberto'});
  /* sem rótulo legível: o único valor com "R$" acima de zero (o painel tem Res. Aberto/Médio/Total zerados) */
  const cands=[]; lines.forEach(ln=>moneyIn(ln.text).forEach(m=>{ if(/R\s?\$/.test(ln.text)&&m.v>0&&m.v<100000) cands.push(Object.assign({value:m.v,neg:false},where(ln,m))); }));
  const uniq=[...new Map(cands.map(c=>[c.value,c])).values()]; if(uniq.length===1) return Object.assign(uniq[0],{src:'valor do painel'});
  return dia?Object.assign(dia,{src:'Res. do Dia'}):null; }
function ocrAuto(img){ return run(async()=>{ const W0=imgW(img), H0=imgH(img), sc=Math.min(2,(MOBILE?1600:2200)/Math.max(W0,H0)), cv=ocrCanvas(img,0,0,W0,H0,sc), w=await ocrWorker();
  for(const psm of ['6','11']){ await w.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:''}); let data; try{ ({data}=await withTimeout(w.recognize(cv),MOBILE?60000:40000,'a leitura do print demorou demais')); }catch(e){ ocrReset(); throw e; } const r=ocrPass(data,cv); if(r&&r.value>0) return r; }
  return null; }); }

/* lê o número no ponto tocado (fx, fy de 0 a 1) */
function ocrAt(img,fx,fy){ return run(async()=>{ const W0=imgW(img), H0=imgH(img), bh=Math.max(24,H0*.06), x0=Math.max(0,fx*W0-W0*.30), x1=Math.min(W0,fx*W0+W0*.34), y0=Math.max(0,fy*H0-bh/2), sh=Math.min(H0-y0,bh);
  const sc=Math.max(1,Math.min(5,70/sh)), cv=ocrCanvas(img,x0,y0,x1-x0,sh,sc), w=await ocrWorker(); await w.setParameters({tessedit_pageseg_mode:'7',tessedit_char_whitelist:'0123456789R$.,- '});
  let data; try{ ({data}=await withTimeout(w.recognize(cv),30000,'a leitura demorou demais')); }catch(e){ ocrReset(); throw e; } const ms=moneyIn(data.text); if(!ms.length) return null; const tx=(fx*W0-x0)/(x1-x0), n=data.text.length||1; ms.sort((a,b)=>Math.abs(a.i/n-tx)-Math.abs(b.i/n-tx)); const m=ms[0]; return {value:Math.abs(m.v),neg:m.v<0,src:'toque'}; }); }

/* leitura com IA (OpenAI), quando há chave salva neste aparelho: lê qualquer layout de print */
function imgToJpeg(img,max=1400){ const w=imgW(img), h=imgH(img), s=Math.min(1,max/Math.max(w,h)), c=document.createElement('canvas'); c.width=Math.round(w*s); c.height=Math.round(h*s); c.getContext('2d').drawImage(img,0,0,c.width,c.height); return c.toDataURL('image/jpeg',.88); }
async function aiRead(img,key){ const prompt='Este é um print de uma plataforma de trading (por exemplo o Profit). Encontre o valor do "Res. do Dia" (resultado do dia). Se ele estiver zerado ou não existir, use o "Res. Aberto". Responda somente em JSON: {"valor": número com ponto como separador decimal (ex.: 2375.00), "campo": "Res. do Dia" ou "Res. Aberto" ou "outro", "x": posição horizontal do número de 0 a 1, "y": posição vertical do número de 0 a 1}. Se não achar, responda {"valor": null}.';
  const r=await fetch('https://api.openai.com/v1/chat/completions',{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'gpt-4o-mini',temperature:0,response_format:{type:'json_object'},messages:[{role:'user',content:[{type:'text',text:prompt},{type:'image_url',image_url:{url:imgToJpeg(img),detail:'high'}}]}]})});
  const j=await r.json().catch(()=>({})); if(!r.ok) throw Object.assign(new Error((j.error&&j.error.message)||('HTTP '+r.status)),{status:r.status});
  let d={}; try{ d=JSON.parse(j.choices[0].message.content); }catch(e){} const v=typeof d.valor==='string'?parseFloat(d.valor.replace(/\./g,'').replace(',','.')):d.valor;
  if(!(v>0)) return null; const ok=x=>typeof x==='number'&&x>=0&&x<=1; return {value:Math.abs(v),fx:ok(d.x)?d.x:null,fy:ok(d.y)?d.y:null,src:(d.campo&&d.campo!=='outro'?d.campo:'print')+' (IA)'}; }
/* leitura completa: com chave da OpenAI salva, a IA lê primeiro (mais rápida e lê qualquer layout, ideal no celular);
   sem chave ou se a IA falhar, o leitor do próprio aparelho assume. */
async function readPrint(img,log){ OCRLOG=log||null; let r=null; const errs=[]; let key=''; try{ key=(localStorage.getItem('placar:openai')||'').trim(); }catch(e){}
  try{
    if(key){ log&&log('Lendo o print com IA…'); try{ r=await withTimeout(aiRead(img,key),45000,'a IA demorou demais'); }catch(e){ errs.push('IA: '+(e&&e.message||e)); } }
    if(!(r&&r.value>0)){ if(key) log&&log('Tentando o leitor do aparelho…'); try{ r=await ocrAuto(img); }catch(e){ errs.push('leitor: '+(e&&e.message||e)); } }
    // a IA lê bem o valor, mas erra o lugar: a posição vem sempre da busca do valor no próprio print
    if(r&&r.value>0&&/IA/.test(r.src||'')){ log&&log('Marcando o valor no print…'); let lc=null; try{ lc=await ocrLocalizar(img,r.value); }catch(e){} r.fx=lc?lc.fx:null; r.fy=lc?lc.fy:null; }
  } finally{ OCRLOG=null; }
  if(r&&r.value>0) return r; if(errs.length) throw new Error(errs.join(' · ')); return null; }

/* acha no print onde está um valor já conhecido (ex.: 1044 → "1.044,00") e devolve o centro dele (fx, fy de 0 a 1).
   Se o valor aparece mais de uma vez (Resultado Total, Lucro Bruto…), prefere o da linha do "Res. do Dia". */
/* recorte para foto de tela: ignora o azul do fundo e compara cada ponto com o que está em volta (brilho e reflexo deixam de atrapalhar) */
function ocrCanvasLocal(src,sx,sy,sw,sh,scale){ const c=document.createElement('canvas'); c.width=Math.max(8,Math.round(sw*scale)); c.height=Math.max(8,Math.round(sh*scale)); const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(src,sx,sy,sw,sh,0,0,c.width,c.height);
  const W=c.width, H=c.height, id=g.getImageData(0,0,W,H), d=id.data, L=new Float32Array(W*H), I=new Float64Array((W+1)*(H+1)); for(let i=0,j=0;j<L.length;i+=4,j++) L[j]=Math.max(d[i],d[i+1]);
  for(let y=0;y<H;y++){ let s=0; for(let x=0;x<W;x++){ s+=L[y*W+x]; I[(y+1)*(W+1)+x+1]=I[y*(W+1)+x+1]+s; } }
  const R=Math.round(Math.max(W,H)/70); for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const x0=Math.max(0,x-R), x1=Math.min(W,x+R+1), y0=Math.max(0,y-R), y1=Math.min(H,y+R+1), m=(I[y1*(W+1)+x1]-I[y0*(W+1)+x1]-I[y1*(W+1)+x0]+I[y0*(W+1)+x0])/((x1-x0)*(y1-y0)), v=Math.max(0,Math.min(255,255-(L[y*W+x]-m-8)*3)), i=(y*W+x)*4; d[i]=d[i+1]=d[i+2]=v; d[i+3]=255; }
  g.putImageData(id,0,0); return c; }
/* inclinação da foto da tela, em graus: direção que mais aparece nas linhas quase horizontais (grade do gráfico, botões, painel) */
function anguloDoPrint(img){ const W=imgW(img), H=imgH(img), s=Math.min(1,700/Math.max(W,H)), w=Math.round(W*s), h=Math.round(H*s), c=document.createElement('canvas'); c.width=w; c.height=h; const g=c.getContext('2d'); g.imageSmoothingQuality='high'; g.drawImage(img,0,0,w,h);
  const d=g.getImageData(0,0,w,h).data, L=new Float32Array(w*h); for(let i=0,j=0;j<L.length;i+=4,j++) L[j]=.3*d[i]+.59*d[i+1]+.11*d[i+2];
  const N=81, hist=new Float32Array(N); // -40° a +40°
  for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){ const p=y*w+x, gx=L[p-w+1]+2*L[p+1]+L[p+w+1]-L[p-w-1]-2*L[p-1]-L[p+w-1], gy=L[p+w-1]+2*L[p+w]+L[p+w+1]-L[p-w-1]-2*L[p-w]-L[p-w+1], m=Math.hypot(gx,gy); if(m<60) continue;
    let a=Math.atan2(-gx,gy)*180/Math.PI; if(a>90) a-=180; if(a<-90) a+=180; const k=Math.round(a)+40; if(k>=0&&k<N) hist[k]+=Math.min(m,300); }
  let best=40, bv=-1; for(let k=2;k<N-2;k++){ const v=hist[k-2]*.5+hist[k-1]+hist[k]+hist[k+1]+hist[k+2]*.5; if(v>bv){ bv=v; best=k; } } return best-40; }
/* gira a foto (graus) numa tela maior e devolve também como voltar um ponto dela para a foto original */
function girar(img,graus,escala=1){ const W=imgW(img), H=imgH(img), a=graus*Math.PI/180, co=Math.cos(a), si=Math.sin(a), w=Math.ceil((Math.abs(W*co)+Math.abs(H*si))*escala), h=Math.ceil((Math.abs(W*si)+Math.abs(H*co))*escala), c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d'); g.fillStyle='#101216'; g.fillRect(0,0,w,h); g.imageSmoothingQuality='high'; g.translate(w/2,h/2); g.rotate(a); g.scale(escala,escala); g.drawImage(img,-W/2,-H/2);
  return {c,volta:r=>{ const x=(r.fx*w-w/2)/escala, y=(r.fy*h-h/2)/escala; return Object.assign({},r,{fx:(x*co+y*si+W/2)/W, fy:(-x*si+y*co+H/2)/H}); }}; }
/* procura o valor na foto como veio e, se não achar com certeza, na foto endireitada */
function ocrLocalizar(img,valor){ return run(async()=>{ let inc=0; try{ inc=anguloDoPrint(img); }catch(e){}
  const dentro=r=>r&&r.fx>0&&r.fx<1&&r.fy>0&&r.fy<1?r:null, tent=[]; if(Math.abs(inc)<4) tent.push([0,1,false,true],[-inc,1,true,true],[0,1,false],[-inc,1,true]); else tent.push([-inc,1,true,true],[-inc,1,false,true],[-inc,1,true],[-inc,1,false]);
  let melhor=null; for(const [g,esc,loc,rapido] of tent){ let r; if(!g&&esc===1) r=dentro(await procurarValor(img,valor,loc,rapido)); else { const t=girar(img,g,esc), q=await procurarValor(t.c,valor,loc,rapido); t.c.width=0; r=q?dentro(t.volta(q)):null; }
    if(r&&(!melhor||r.nota>melhor.nota)) melhor=r; if(melhor&&melhor.nota>=8) break; }
  return melhor; }); }
async function procurarValor(img,valor,local,rapido){ const alvo=String(Math.round(Math.abs(valor)*100)); if(alvo.length<3) return null;
  const W0=imgW(img), H0=imgH(img), w=await ocrWorker();
  const dig=t=>String(t||'').replace(/[Oo]/g,'0').replace(/[lI|]/g,'1').replace(/S(?=\d)/g,'5').replace(/[^\d]/g,'');
  // imagem toda e faixas ampliadas da metade direita (onde fica o painel de resultado)
  const faixas=[[W0*.3,H0*.25,W0*.7,H0*.5],[W0*.3,0,W0*.7,H0*.5],[W0*.3,H0*.5,W0*.7,H0*.5],[0,H0*.25,W0*.6,H0*.5]];
  const cortes=rapido?[[0,0,W0,H0]]:MOBILE?[[0,0,W0,H0],...faixas.slice(0,2)]:[[0,0,W0,H0],...faixas];
  let melhor=null, rotuloDia=null;
  for(const [ci,[sx,sy,sw,sh]] of cortes.entries()){
    const sc=Math.min(2.5,(MOBILE?1600:2200)/Math.max(sw,sh)), cv=(local?ocrCanvasLocal:ocrCanvas)(img,sx,sy,sw,sh,sc);
    for(const psm of (ci===0&&!MOBILE&&!rapido?['11','6']:['11'])){
      await w.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:''});
      let data; try{ ({data}=await withTimeout(w.recognize(cv),MOBILE?60000:40000,'a leitura do print demorou demais')); }catch(e){ ocrReset(); throw e; }
      const ws=data.words||[];
      for(let i=0;i<ws.length;i++){ for(const par of [[ws[i]],[ws[i],ws[i+1]]]){ if(!par[par.length-1]) continue; const d=dig(par.map(x=>x.text).join('')); if(!(d===alvo||(d.length>alvo.length&&d.endsWith(alvo)&&d.length-alvo.length<=2))) continue;
        const com=par.filter(x=>/\d/.test(x.text)), bb={x0:Math.min(...com.map(x=>x.bbox.x0)),x1:Math.max(...com.map(x=>x.bbox.x1)),y0:Math.min(...com.map(x=>x.bbox.y0)),y1:Math.max(...com.map(x=>x.bbox.y1))};
        const cy=(bb.y0+bb.y1)/2, h=Math.max(6,bb.y1-bb.y0);
        const rotulo=ws.filter(x=>x.bbox.x1<=bb.x0+2&&Math.abs((x.bbox.y0+x.bbox.y1)/2-cy)<h*.9).map(x=>x.text).join(' ');
        const nota=(/d[il1][a4]\b/i.test(rotulo)?10:0)+(/r[e3]s/i.test(rotulo)?4:0)-(/total|bruto|l[íi]quido|lucro|preju/i.test(rotulo)?6:0);
        const c={fx:(sx+((bb.x0+bb.x1)/2)/sc)/W0, fy:(sy+cy/sc)/H0, nota};
        if(!melhor||c.nota>melhor.nota||(c.nota===melhor.nota&&c.fx>melhor.fx)) melhor=c;
        break; } }
      if(melhor&&melhor.nota>=10) return melhor;
      // valor ilegível (verde pequeno): acha o rótulo "Res. do Dia" e usa a coluna dos valores das linhas vizinhas (0,00 / R$0,00)
      if(!melhor&&!rotuloDia){ for(let i=0;i<ws.length;i++){ const wd=ws[i]; if(!/^d[il1][a4]\b/i.test(wd.text)) continue;
          const cy=(wd.bbox.y0+wd.bbox.y1)/2, h=Math.max(6,wd.bbox.y1-wd.bbox.y0);
          const antes=ws.filter(x=>x.bbox.x1<=wd.bbox.x0+2&&wd.bbox.x0-x.bbox.x1<h*6&&Math.abs((x.bbox.y0+x.bbox.y1)/2-cy)<h*.8).map(x=>x.text).join(' ');
          if(!/r[e3]s/i.test(antes)) continue;
          const viz=ws.filter(x=>/\d/.test(x.text)&&x.bbox.x0>wd.bbox.x1&&Math.abs((x.bbox.y0+x.bbox.y1)/2-cy)<h*4).sort((p,q)=>Math.abs((p.bbox.y0+p.bbox.y1)/2-cy)-Math.abs((q.bbox.y0+q.bbox.y1)/2-cy));
          const vx=viz.length?(viz[0].bbox.x0+viz[0].bbox.x1)/2:wd.bbox.x1+h*5;
          rotuloDia={fx:(sx+vx/sc)/W0, fy:(sy+cy/sc)/H0, nota:8}; break; } }
    }
  }
  return melhor||rotuloDia; }
