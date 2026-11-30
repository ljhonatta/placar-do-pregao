/* Placar do Pregão — Informativo do Radar Trader.
   Puxa as notícias e as cotações que o Radar Trader coleta 3x por dia (mesmo site do GitHub, sem chave nenhuma)
   e abre o Reels com as manchetes do dia → "E mesmo assim… nossos alunos não param de faturar." → resultados.
   Tudo fica guardado junto com a abertura do dia (MARKET[data].news), então entra no backup normal. */
'use strict';
const RADAR_BASE=()=>new URL('../radar-trader/data/',location.href).href;
const IMP={alto:0,medio:1,médio:1,baixo:2};
const LOWCAT=/comportamento|educa|carreira|motiva|lifestyle|imóve|imove|senior|saúde|saude/i;
async function fetchRadar(){ const get=async f=>{ const r=await fetch(RADAR_BASE()+f+'?t='+Date.now(),{cache:'no-store'}); if(!r.ok) throw new Error('Radar respondeu '+r.status); return r.json(); };
  const [list,meta]=await Promise.all([get('noticias.json'),get('meta.json').catch(()=>null)]); return {list:Array.isArray(list)?list:[],meta}; }
/* notícias para o dia escolhido; no sábado (ou se o dia não tiver nada) usa a semana */
function radarPick(list,key,span){ const week=span>0, d0=new Date(key+'T12:00:00'), from=new Date(d0); from.setDate(d0.getDate()-span); const fk=iso(from);
  let pool=list.filter(n=>n&&n.titulo&&n.data&&n.data>=fk&&n.data<=key);
  if(!pool.length){ const ks=[...new Set(list.map(n=>n.data).filter(Boolean))].sort().reverse(); const last=ks.find(k=>k<=key)||ks[0]; pool=list.filter(n=>n.data===last); }
  const score=n=>(IMP[(n.impacto||'').toLowerCase()]??1)*10+(LOWCAT.test(n.categoria||'')?25:0)+(week?0:Math.min(9,(+n.ordem||0)/10));
  return pool.slice().sort((a,b)=>score(a)-score(b)||String(b.data).localeCompare(String(a.data))).slice(0,10)
    .map(n=>({id:n.id||n.titulo,t:String(n.titulo).trim(),r:String(n.resumo||'').trim(),cat:String(n.categoria||'Mercado').trim(),imp:(n.impacto||'').toLowerCase(),data:n.data})); }
/* faixa de cotações do Radar (só usa se a coleta for do mesmo dia) */
function radarTape(meta,key){ const p=meta&&meta.placar; if(!p||!Array.isArray(p.itens)) return null; if(p.data&&p.data!==key) return null;
  const want=['IBOV','USD','BRENT','BTC','SPX','OURO','SELIC']; return p.itens.filter(i=>want.includes(i.k)).sort((a,b)=>want.indexOf(a.k)-want.indexOf(b.k))
    .map(i=>{ const v=String(i.var||''), up=/^\+/.test(v)?true:/^[-−]/.test(v)?false:null; return [(i.k==='USD'?'DÓLAR':i.k==='BRENT'?'PETRÓLEO':i.k)+' '+i.v+(v?' '+(up?'▲ ':up===false?'▼ ':'')+v.replace(/^[+-−]/,''):''),up]; }); }
function radarPct(meta,key,k){ const p=meta&&meta.placar; if(!p||p.data!==key) return ''; const it=(p.itens||[]).find(i=>i.k===k); return it&&it.var?String(it.var).replace('+',''):''; }

/* ---------- estado do dia ---------- */
function newsOf(){ const d=days[curDay]&&days[curDay].date, m=(d&&MARKET[d])||{}; return {list:Array.isArray(m.news)?m.news.filter(n=>n&&n.t):[],tape:m.tape||null}; }
const newsOn=()=>(!$('newsOn')||$('newsOn').checked)&&newsOf().list.length>0;

/* ---------- cena: uma notícia por vez, com o resumo, depois a virada ---------- */
const NEWS_IN=1.1, NEWS_EACH=3.4;
function newsCard(c,n,k,cnt,a,dx){ if(a<=0) return; const x=90, w=900, y=600, pad=44;
  const T=wrapLines(c,n.t,fSerif(62),w-2*pad,3), R=n.r?wrapLines(c,n.r,fMed(35),w-2*pad,5):[], h=pad+44+T.length*74+(R.length?26+R.length*50:0)+pad+34;
  c.save(); c.globalAlpha*=a; c.translate(dx,0);
  shadowOn(c,40,18,.5); rr(c,x,y,w,h,22); c.fillStyle='rgba(18,18,22,.96)'; c.fill(); shadowOff(c); c.strokeStyle='rgba(255,255,255,.09)'; c.lineWidth=1.5; c.stroke(); c.fillStyle=O; c.fillRect(x,y+22,8,h-44);
  txt(c,String(n.cat||'Mercado').toUpperCase().slice(0,30),x+pad,y+pad+12,fBold(24),O,'left',4); if(n.imp==='alto') txt(c,'● IMPACTO ALTO',x+w-pad,y+pad+12,fBold(20),'#C9C6C1','right',3);
  let yy=y+pad+44+52; T.forEach(ln=>{ txt(c,ln,x+pad,yy,fSerif(62),WH,'left'); yy+=74; });
  if(R.length){ yy+=6; c.fillStyle='rgba(255,255,255,.12)'; c.fillRect(x+pad,yy-34,120,2); yy+=14; R.forEach(ln=>{ txt(c,ln,x+pad,yy,fMed(35),'#D2CEC8','left'); yy+=50; }); }
  for(let i=0;i<cnt;i++){ c.beginPath(); c.arc(x+w/2+(i-(cnt-1)/2)*26,y+h-26,i===k?6:4,0,7); c.fillStyle=i===k?O:'rgba(255,255,255,.25)'; c.fill(); }
  c.restore(); }
function sceneNewsN(n){ return (c,t)=>{ const N=newsOf(), list=N.list.slice(0,n), turn=NEWS_IN+n*NEWS_EACH, k2=eo(seg(t,turn,turn+.7));
  terminalBg(c,t,[[AIIMG.bear||AIIMG.bg,.38*(1-k2)],[AIIMG.bull||AIIMG.bg,.5*k2]]);
  const items=(N.tape&&N.tape.length?N.tape:[]).concat([['RADAR DO MERCADO',null],['TRADER SCHOOL ▲',true]]);
  c.save(); c.globalAlpha*=eo(seg(t,0,.4)); tickerTape(c,t,410,items); c.restore();
  const sub=MODE==='week'?'a semana no mercado':MODE==='parcial'?'o mercado nesta semana':THEMES[curDay].label.toLowerCase()+' · '+(days[curDay]?days[curDay].date:'');
  c.save(); c.globalAlpha*=1-k2; soft(c,'RADAR DO MERCADO',540,494,fBold(28),O,t,.2,'type',{dur:.5,sp:8}); soft(c,sub,540,540,fMed(24),'#9C9893',t,.4,'ghost'); c.restore();
  list.forEach((nw,k)=>{ const t0=NEWS_IN+k*NEWS_EACH-.35, t1=t0+NEWS_EACH, ein=eo(seg(t,t0,t0+.55)), eout=k<n-1?eo(seg(t,t1-.05,t1+.45)):k2;
    if(ein<=0||eout>=1) return; newsCard(c,nw,k,n,ein*(1-eout),(1-ein)*140-eout*160); });
  if(t>turn){ c.save(); c.globalAlpha*=k2*.8; c.fillStyle='#070708'; c.fillRect(0,440,W,H-440); c.restore();
    const g=c.createRadialGradient(540,1080,10,540,1080,520); g.addColorStop(0,'rgba(255,106,19,'+(.34*k2)+')'); g.addColorStop(1,'rgba(255,106,19,0)'); c.fillStyle=g; c.fillRect(0,640,W,900);
    soft(c,'E mesmo com tudo isso…',540,880,fSerif(fitF(c,'E mesmo com tudo isso…',900,fSerif,62)),'#C9C6C1',t,turn+.25,'ghost');
    soft(c,'NOSSOS ALUNOS',540,1010,fBlack(fitF(c,'NOSSOS ALUNOS',900,fBlack,104)),WH,t,turn+.85,'rise',{big:true});
    const p2='NÃO PARAM DE FATURAR.'; soft(c,p2,540,1130,fBlack(fitF(c,p2,920,fBlack,84)),O,t,turn+1.15,'rise',{big:true});
    soft(c,'Confere os resultados ▼',540,1250,fMed(28),'#9C9893',t,turn+1.8,'ghost'); } }; }
function newsScene(){ const n=Math.min(3,newsOf().list.length), turn=NEWS_IN+n*NEWS_EACH, cues=[[.05,'swish'],[.2,'type']];
  for(let k=0;k<n;k++) cues.push([NEWS_IN+k*NEWS_EACH-.35,'pop'],[NEWS_IN+k*NEWS_EACH-.3,'whoosh']);
  cues.push([turn,'swish'],[turn+.85,'impact'],[turn+1.15,'hit'],[turn+1.2,'cash']);
  return mkScene('cover',turn+3.0,sceneNewsN(n),cues); }
