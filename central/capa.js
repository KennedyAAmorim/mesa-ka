/* Leitor da Capa de Indicadores (PDF), o mesmo do painel Mesa KA. */
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const CATEGORIAS_CAPA=["Chocolates Nestlé", "Garoto", "Biscoitos", "Purina", "Cereais Família", "Maggi", "RTD Kids", "Bebidas POS", "Cereais Matinais", "Fórmulas Infantis", "Cereais Infantis", "Molico", "Ninho Fases", "Leites de Crescimento", "Ninho", "Nescafé Solúvel + T&M", "Leites Culinários", "NHS Active Nutrition", "RTD Adultos", "Sistema Dolce Gusto", "Compatíveis Nespresso", "Food"];
function normalizarChave(s){ return String(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''); }
function agruparLinhasPdf(items){
  const arr = items.filter(i=>i.s && String(i.s).trim()).map(i=>({s:String(i.s).trim(), x:i.x, y:i.y}));
  arr.sort((a,b)=> (b.y-a.y) || (a.x-b.x));
  const linhas=[]; let cur=[], cy=null;
  const fecha=()=>{ if(cur.length){ cur.sort((a,b)=>a.x-b.x); linhas.push(cur.map(i=>i.s).join(' ').replace(/\s+/g,' ').trim()); } cur=[]; };
  for(const it of arr){
    if(cy===null || Math.abs(it.y-cy)<=3){ if(cy===null) cy=it.y; cur.push(it); }
    else { fecha(); cur=[it]; cy=it.y; }
  }
  fecha();
  return linhas;
}
function parseCapaIndicadores(linhas){
  const L = linhas.map(l=>String(l).replace(/\s+/g,' ').trim()).filter(Boolean);
  const texto = L.join('\n');
  if(!/CAPA DE INDICADORES/i.test(texto) || !/FATURAMENTO/i.test(texto)) return {ok:false};
  const N = s => {
    if(s==null) return null; s=String(s).trim(); if(s===''||s==='-') return null;
    const v=parseFloat(s.replace('%','').replace(/\./g,'').replace(',','.')); return isNaN(v)?null:v;
  };
  const NUMTOK = /^-?[\d.]+(?:,\d+)?%?$|^-$/;
  const primeiros = (resto,n)=>{ const out=[]; for(const t of resto.trim().split(' ')){ if(out.length>=n||!NUMTOK.test(t)) break; out.push(t); } return out; };
  const r = { ok:true, avisos:[], marcas:{}, categorias:[], foco:[], visitas:{}, positivacao:{}, efetivacao:{}, fora:{}, total:null };
  const KEYS=['nestle','ninho','garoto','purina',null,'food'];
  const mk = k => r.marcas[k] || (r.marcas[k]={cob:{}});
  const preencher=(toks,fn)=>toks.forEach((t,i)=>{ const k=KEYS[i]; if(!k) return; const v=N(t); fn(mk(k), v==null?0:v); });

  // cabeçalho
  const dts = texto.match(/\d{2}\/\d{2}\/\d{4}/g)||[];
  r.inicio=dts[0]||null; r.fim=dts[1]||null;
  let m;
  if((m=texto.match(/D\.\s*[ÚU]teis:\s*(\d+)/i))) r.uteis=+m[1];
  if((m=texto.match(/D\.\s*Corridos:\s*(\d+)/i))) r.corridos=+m[1];
  if((m=texto.match(/Ideal Venda:\s*([\d,]+)%/i))) r.ideal=N(m[1]);
  if((m=texto.match(/^(\d+)\s+([A-ZÀ-Ú][A-ZÀ-Ú .'\-]+?)\s+(?:CONTA CHAVE\s+)?Rota:\s*(.+)$/m))){
    r.codigo=m[1]; r.nome=m[2].replace(/\s+CONTA CHAVE.*$/,'').trim();
    r.rota=m[3].replace(/\s+(Faixa\s*\d+)/i,' · $1').trim();
  }
  if((m=texto.match(/Emitido em:\s*(\d{2}\/\d{2}\/\d{4})\s*[-–]\s*(\d{2}:\d{2})/i))) r.emitido=m[1]+' · '+m[2];

  let sec=null;
  for(const l0 of L){
    let l=l0;
    if(/^COBERTURAS\b/.test(l)){ sec='cob'; continue; }
    if(/^FATURAMENTO CATEGORIAS/.test(l)){ sec='catHdr'; continue; }
    if(/^FATURAMENTO\b.*NESTL/.test(l)){ sec='fat'; continue; }
    if(/^CATEGORIAS META EFETIVO/.test(l)){ sec='cat'; continue; }
    if(/VENDA DE COMBOS/.test(l)){ sec='fim'; continue; }

    if(sec==='cob'){
      if((m=l.match(/^(CARTEIRA|META DIA|META|EFETIVO|GAP):\s*(.*)$/))){
        const campo={CARTEIRA:'carteira','META DIA':'metaDia',META:'meta',EFETIVO:'efetivo',GAP:'gap'}[m[1]];
        preencher(primeiros(m[2],6),(o,v)=>{ o.cob[campo]=v; });
      }
    } else if(sec==='fat'){
      if((m=l.match(/^(META DIA|META|EFETIVO|GAP|TEND[ÊE]NCIA):\s*(.*)$/))){
        const toks=primeiros(m[2],6);
        if(/^TEND/.test(m[1])){ const pct=toks.some(t=>t.includes('%')); preencher(toks,(o,v)=>{ o[pct?'tendPercent':'tendValor']=v; }); }
        else { const campo={'META DIA':'metaDia',META:'meta',EFETIVO:'efetivo',GAP:'gap'}[m[1]]; preencher(toks,(o,v)=>{ o[campo]=v; }); }
      }
      let t;
      // Quadro "VISITAS": as 3 colunas de valores são POSITIVAÇÃO, EFETIVAÇÃO e FORA DE ROTA
      // (AGENDADAS = meta, REALIZADAS = realizado). As visitas vêm do quadro PRODUTIVIDADE (meta / efetivo).
      if((t=l.match(/AGENDADAS:\s*(\d+)\s+(\d+)\s+(\d+)/))){ r.positivacao.agendadas=+t[1]; r.efetivacao.agendadas=+t[2]; r.fora.meta=+t[3]; }
      if((t=l.match(/REALIZADAS:\s*(\d+)\s+(\d+)\s+(\d+)/))){ r.positivacao.realizadas=+t[1]; r.efetivacao.realizadas=+t[2]; r.fora.efetivo=+t[3]; }
      if((t=l.match(/\sMETA:\s*([\d.,]+)%\s+([\d.,]+)%\s+([\d.,]+)%/))){ r.positivacao.metaPct=N(t[1]); r.efetivacao.metaPct=N(t[2]); r.fora.metaPct=N(t[3]); }
      if((t=l.match(/\sMETA:\s*(-?[\d.]+)\s*$/))) r.visitas.agendadas=N(t[1]);
      if((t=l.match(/\sEFETIVO:\s*(-?[\d.]+)\s*$/))) r.visitas.realizadas=N(t[1]);
      if((t=l.match(/\sMETA DIA:\s*(-?[\d.]+)\s*$/))) r.visitas.metaDia=N(t[1]);
      if(!/%/.test(l) && (t=l.match(/TEND[ÊE]NCIA:\s*(-?[\d.]+)\s*$/))) r.visitas.tendencia=N(t[1]);
    } else if(sec==='cat'){
      if(/^TOTAL\b/.test(l)){ const t=l.match(/^TOTAL\s+(\S+)\s+(\S+)/); if(t) r.total={meta:N(t[1]),efetivo:N(t[2])}; sec='fim'; continue; }
      // Os rótulos verticais da capa ("CATEGORIAS FOCO 2026", "NUTRIÇÃO INFANTIL") grudam no começo
      // da última linha de cada bloco (ex.: CEREAIS MATINAIS, NINHO). Tenta sem as primeiras palavras e
      // fica com o nome que existe no painel.
      const RE_CAT=/^([A-ZÀ-Ú][A-ZÀ-Ú0-9 &+.\-]*?)\s+(\d[\d.]*)\s+(\d[\d.]*)\s+(-|[\d,]+%)\s+(-|[\d,]+%)\s+(\d[\d.]*)\s+(\d[\d.]*)(?:\s+(.*))?$/;
      const nk=x=>normalizarChave(x).replace(/\s+/g,' ').trim();
      const conhecidas=CATEGORIAS_CAPA.map(nk);
      const toks=l.replace(/^\s*(?:(?:CATEGORIAS\s+FOCO(?:\s+\d{4})?|NUTRI[ÇC][ÃA]O\s+INFANTIL)\s+)+(?=\S+\s+\S)/i,'').trim().split(/\s+/);
      let mm=null, mm0=null;
      for(let k=0;k<=5 && k<toks.length;k++){
        const cand=toks.slice(k).join(' ').replace(/^(?:\S{1,2}\s+)+(?=[A-ZÀ-Ú]{3})/,'').match(RE_CAT);
        if(!cand) continue;
        if(!mm0) mm0=cand;
        if(!conhecidas.length || conhecidas.indexOf(nk(cand[1].trim()))>=0){ mm=cand; break; }
      }
      if(!mm) mm=mm0;
      if(mm){
        r.categorias.push({ nome:mm[1].trim(), meta:N(mm[2]), efetivo:N(mm[3]), tendValor:N(mm[6]), metaDia:N(mm[7]) });
        const rr=(mm[8]||'').match(/^([A-ZÀ-Ú0-9][A-ZÀ-Ú0-9 &+.\-]*?)\s+(\d+)\s+(\d+)\s+(-|[\d,]+%)\s*$/);
        if(rr) r.foco.push({ nome:rr[1].trim(), meta:N(rr[2]), efetivo:N(rr[3]) });
      }
    }
  }
  const ms=Object.values(r.marcas);
  if(!r.marcas.nestle || r.marcas.nestle.meta==null){ return {ok:false}; }
  const somaMeta=['nestle','ninho','garoto','purina','food'].reduce((s,k)=>s+((r.marcas[k]&&r.marcas[k].meta)||0),0);
  if(r.total && Math.abs(somaMeta-r.total.meta)>1) r.avisos.push('A soma das metas por marca ('+somaMeta.toLocaleString('pt-BR')+') não bate com o TOTAL do PDF ('+r.total.meta.toLocaleString('pt-BR')+'). Confira o arquivo.');
  if(!r.nome) r.avisos.push('Não consegui ler o nome do vendedor no PDF.');
  return r;
}

/* PERFORMANCE (reloginho): percentual logo abaixo do título, na mesma coluna */
function acharPerformance(items){
  const NUM=/^(\d{1,3}(?:[.,]\d{1,2})?)\s*%?$/;
  const it=items.map(i=>({s:String(i.str||'').trim(),x:i.transform[4],y:i.transform[5],w:Number(i.width)||0})).filter(i=>i.s);
  const h=it.find(i=>/^PERFORMANCE$/i.test(i.s)); if(!h) return null;
  const cx=h.x+(h.w||h.s.length*5)/2;
  const c=it.filter(i=>{ if(i===h||!NUM.test(i.s.replace(/\s+/g,''))) return false; const dy=h.y-i.y; return dy>2&&dy<160&&Math.abs(i.x+(i.w||i.s.length*5)/2-cx)<90; })
    .sort((a,b)=>(/%/.test(a.s)?0:1)-(/%/.test(b.s)?0:1)||b.y-a.y);
  return c.length?parseFloat(c[0].s.replace(/\s+/g,'').match(NUM)[1].replace(',','.')):null;
}
let _pdfjs;
function carregarPdfjs(){
  if(window.pdfjsLib) return Promise.resolve();
  return _pdfjs||(_pdfjs=new Promise((ok,no)=>{ const s=document.createElement('script'); s.src=PDFJS+'pdf.min.js';
    s.onload=()=>{ pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js'; ok(); };
    s.onerror=()=>{ _pdfjs=null; no(new Error('O leitor de PDF não carregou. Confira a internet e tente de novo.')); }; document.head.append(s); }));
}
/* Lê um arquivo e devolve o documento pronto para gravar */
async function lerCapa(file){
  await carregarPdfjs();
  const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;
  let linhas=[],perf=null;
  for(let p=1;p<=pdf.numPages;p++){
    const tc=await (await pdf.getPage(p)).getTextContent();
    linhas.push(...agruparLinhasPdf(tc.items.map(i=>({s:i.str,x:i.transform[4],y:i.transform[5]}))));
    if(perf==null) perf=acharPerformance(tc.items);
  }
  const r=parseCapaIndicadores(linhas);
  if(!r.ok) return {ok:false,motivo:'Este PDF não parece ser a Capa de Indicadores.'};
  if(!r.codigo||!r.inicio) return {ok:false,motivo:'Não consegui ler o setor ou o período desta Capa.'};
  const T=x=>x==null||isNaN(x)?0:Math.trunc(x), iso=d=>d&&d.slice(0,10).split('/').reverse().join('-');
  const marcas={}; for(const k in r.marcas){ const m=r.marcas[k]; marcas[k]={meta:T(m.meta),efetivo:T(m.efetivo),tend:T(m.tendValor),cob:{carteira:T(m.cob.carteira),meta:T(m.cob.meta),efetivo:T(m.cob.efetivo)}}; }
  if(perf==null) r.avisos.push('Não encontrei o percentual do reloginho (PERFORMANCE) neste PDF.');
  if(!r.emitido) r.avisos.push('Não encontrei a data de emissão. Vou usar a data de hoje.');
  const h=new Date(), hoje=h.getFullYear()+'-'+String(h.getMonth()+1).padStart(2,'0')+'-'+String(h.getDate()).padStart(2,'0');
  return {ok:true,avisos:r.avisos,capa:{mes:iso(r.inicio).slice(0,7),data:iso(r.emitido)||hoje,emitido:r.emitido||'',codigo:r.codigo,
    nome:String(r.nome||'Setor '+r.codigo).toLowerCase().replace(/(^|\s)(\S)/g,(m,a,b)=>a+b.toUpperCase()),rota:r.rota||'',uteis:r.uteis||0,corridos:r.corridos||0,ideal:r.ideal||0,performance:perf,marcas,
    categorias:r.categorias.map(c=>({nome:c.nome,meta:T(c.meta),efetivo:T(c.efetivo)})),foco:r.foco.map(c=>({nome:c.nome,meta:T(c.meta),efetivo:T(c.efetivo)})),
    prod:{visitas:[T(r.visitas.realizadas),T(r.visitas.agendadas)],positivacao:[T(r.positivacao.realizadas),T(r.positivacao.agendadas)],efetivacao:[T(r.efetivacao.realizadas),T(r.efetivacao.agendadas)],fora:[T(r.fora.efetivo),T(r.fora.meta)]}}};
}
