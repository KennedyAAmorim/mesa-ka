/* ===== Mesa KA — modo VENDEDOR =====
   O vendedor usa o mesmo painel, mas:
   - vê só os próprios dados (o "painel individual" que o painel do supervisor gera)
   - só as abas Unidades de Negócio, Categorias FOCO, Produtividade & Visitas, Controle de Verba e BI Analítico
   - metas e configurações ficam travadas (quem define é o supervisor)
   - tudo o que ele alimenta (efetivos, capa/planilha importada, visitas, verbas) vai para o painel do supervisor */
(function(){
  'use strict';
  if(window.MKA_PAPEL !== 'vendedor') return;
  var sb = window.MKA_SB; if(!sb) return;
  var MARCA_NOME = { nestle: 'Nestlé', ninho: 'Ninho', garoto: 'Garoto', purina: 'Purina', food: 'Food' };
  var VIEWS = ['unidades', 'categorias', 'produtividade', 'verba', 'bi'];
  var LS_PAINEL = 'mesaKA__painelT', LS_ENV = 'mesaKA__vendEnviado', STATE_KEY = 'mesaKA_dashboard_state_v1';
  var pid = null, enviando = false;

  function n(x){ x = Number(x); return isFinite(x) ? x : 0; }
  function pad(x){ return String(x).padStart(2, '0'); }
  function hoje(){ var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function deBr(s){ var m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; }
  function norm(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function ls(k, def){ try{ return JSON.parse(localStorage.getItem(k) || 'null') || def; }catch(e){ return def; } }
  function grava(k, v){ try{ (window.MKA_rawSet || function(a, b){ localStorage.setItem(a, b); })(k, typeof v === 'string' ? v : JSON.stringify(v)); }catch(e){} }
  async function q(p){ var r = await p; if(r.error) throw r.error; return r.data; }

  /* ---------- visual: só as abas do vendedor e nada de metas ---------- */
  var css = document.createElement('style');
  css.textContent =
    'html.mka-vendedor .nav-item:not([data-view="unidades"]):not([data-view="categorias"]):not([data-view="produtividade"]):not([data-view="verba"]):not([data-view="bi"]){ display:none !important; }' +
    'html.mka-vendedor #topAiSupervisor, html.mka-vendedor #tbVendedorSel, html.mka-vendedor #tbMesSel, html.mka-vendedor .tb-field:has(#tbVendedorSel), html.mka-vendedor .tb-field:has(#tbMesSel),' +
    ' html.mka-vendedor #btnAcompMensal, html.mka-vendedor .vendor-remove, html.mka-vendedor #aiSupervisorPanel, html.mka-vendedor .lembrete-banner-slot{ display:none !important; }' +
    'html.mka-vendedor #tbMenu > *:not(#btnImportar):not(#tbBtnTema):not(#tbBtnSair):not(#tbBtnInstalar):not(#btnLembretes){ display:none !important; }' +
    'html.mka-vendedor .mka-travado{ opacity:.55; cursor:not-allowed !important; }' +
    '.mka-vend-tag{ display:inline-flex; align-items:center; gap:6px; height:30px; padding:0 12px; border-radius:999px; font:600 11.5px Inter,sans-serif; background:var(--accent-soft); color:var(--accent); white-space:nowrap; }' +
    '#mkaSemPainel{ position:fixed; inset:0; z-index:100000; display:flex; align-items:center; justify-content:center; padding:20px; background:var(--bg); font-family:Inter,sans-serif; }' +
    '#mkaSemPainel .bx{ max-width:420px; background:var(--surface); border:1px solid var(--border-soft); border-radius:20px; padding:26px; text-align:center; color:var(--text); box-shadow:var(--shadow-card); }' +
    '#mkaSemPainel h2{ font:700 18px Sora,sans-serif; margin:8px 0; } #mkaSemPainel p{ color:var(--text-dim); font-size:14px; line-height:1.5; }' +
    '#mkaSemPainel button{ margin-top:14px; border:0; border-radius:999px; background:var(--accent); color:#fff; padding:11px 20px; font-weight:700; cursor:pointer; }';
  document.head.appendChild(css);

  // campos de meta / configuração: só o supervisor altera
  var TRAVA = '[data-role$="-meta"], [data-role="cob-carteira"], [data-role="prod-meta-positivacao"], [data-role="positivacao-ating"], [data-role="efetivacao-ating"],' +
    ' #fVendMetaNestle, #fVendMetaNinho, #fVendMetaGaroto, #fVendMetaPurina, #fVendMetaFood, #fVendNome, #fVendBonus, #fDiasRestantes, #fDiasTotal, #fIdealPercent,' +
    ' #fMesaPerformance, #fSaldoInicialVendedor, .vendor-name-input, .cat-name-input, .foco-name-input';
  function travar(raiz){
    (raiz || document).querySelectorAll(TRAVA).forEach(function(el){
      if(el.disabled) return;
      el.disabled = true; el.readOnly = true; el.classList.add('mka-travado'); el.title = 'Definido pelo supervisor';
      var st = el.closest && el.closest('.qty-stepper'); if(st) st.querySelectorAll('.qty-btn').forEach(function(b){ b.disabled = true; b.classList.add('mka-travado'); });
    });
  }
  function limpar(){ ['topAiSupervisor', 'openAiSupervisor', 'aiSupervisorPanel', 'btnAcompMensal'].forEach(function(id){ var el = document.getElementById(id); if(el) el.remove(); }); }
  new MutationObserver(function(){ travar(); limpar(); }).observe(document.documentElement, { childList: true, subtree: true });

  function irPara(view){ var b = document.querySelector('.nav-item[data-view="' + view + '"]'); if(b) b.click(); }
  function garantirView(){
    var at = document.querySelector('.nav-item.active');
    if(!at || VIEWS.indexOf(at.dataset.view) < 0) irPara('unidades');
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('.nav-item');
    if(b && VIEWS.indexOf(b.dataset.view) < 0){ e.preventDefault(); e.stopImmediatePropagation(); irPara('unidades'); }
  }, true);

  function semPainel(){
    var el = document.createElement('div'); el.id = 'mkaSemPainel';
    el.innerHTML = '<div class="bx"><div style="font-size:34px">⏳</div><h2>Seu painel ainda está sendo preparado</h2><p>Sua conta foi criada. Assim que o supervisor abrir o Mesa KA, o seu painel com as suas metas aparece aqui automaticamente.</p><button type="button">Tentar de novo</button></div>';
    el.querySelector('button').onclick = function(){ location.reload(); };
    document.body.appendChild(el);
  }

  /* ---------- o que este vendedor alimentou, no formato das tabelas ---------- */
  function valoresAtuais(){
    var v = state.vendedores && state.vendedores[0]; if(!v) return {};
    var out = {};
    Object.keys(v.marcas || {}).forEach(function(k){ out['marca|' + (MARCA_NOME[k] || v.marcas[k].nome)] = n(v.marcas[k].efetivo); });
    (state.categoriasDetalhadas || []).forEach(function(c){ var x = c.porVendedor && c.porVendedor[0]; if(x) out['categoria|' + c.nome] = n(x.efetivo); });
    (state.categoriasFoco || []).forEach(function(c){ var x = c.porVendedor && c.porVendedor[0]; if(x) out['foco|' + c.nome] = n(x.efetivo); });
    var pi = v.produtividadeInd || {};
    out['lanc'] = JSON.stringify({ visitas_ag: n(state.visitas && state.visitas.agendadas), visitas_real: n(state.visitas && state.visitas.realizadas),
      posit_meta: n(state.positivacao && state.positivacao.meta), posit_real: n(state.positivacao && state.positivacao.realizado),
      efetiv_real: n(state.efetivacao && state.efetivacao.realizado), fora_rota: n(state.foraDeRota && state.foraDeRota.efetivo), pedidos: n(pi.pedidosGerados) });
    return out;
  }
  function mesAtivo(){ var ini = deBr(state.periodo && state.periodo.inicio); return ini ? ini.slice(0, 7) : null; }

  async function enviarPendentes(){
    if(enviando || !pid || typeof state === 'undefined' || !state.vendedores) return;
    enviando = true;
    try{
      var mes = mesAtivo(); if(!mes){ enviando = false; return; }
      var fim = deBr(state.periodo.fim) || hoje(), data = hoje() < fim ? hoje() : fim;
      var ja = ls(LS_ENV, {}), agora = valoresAtuais(), vendas = [], lanc = null;
      Object.keys(agora).forEach(function(k){
        if(ja[k] === agora[k]) return;
        if(k === 'lanc'){ lanc = Object.assign({ mes: mes, data: data, vendedor_id: pid, origem: 'app' }, JSON.parse(agora[k])); return; }
        var p = k.split('|'); vendas.push({ mes: mes, data: data, vendedor_id: pid, tipo: p[0], item: p.slice(1).join('|'), efetivo: agora[k], origem: 'app' });
      });
      if(vendas.length) await q(sb.from('vendas').upsert(vendas, { onConflict: 'data,vendedor_id,tipo,item' }));
      if(lanc) await q(sb.from('lancamentos').upsert(lanc, { onConflict: 'data,vendedor_id' }));
      // verbas novas (sem ref) → tabela de verbas
      var cc = state.contaCorrente, novas = [], mudouCC = false;
      ((cc && cc.lancamentos) || []).forEach(function(l){
        if(!l || l.ref) return;
        l.ref = pid + ':' + Date.now().toString(36) + ':' + l.id; mudouCC = true;
        novas.push({ ref: l.ref, vendedor_id: pid, origem: 'app', fornecedor: String(l.fornecedor || 'NESTLÉ').toUpperCase(), cliente_rede: l.clienteRede || '—', referencia: l.referencia || null,
          data: /^\d{4}-\d{2}-\d{2}$/.test(l.data || '') ? l.data : hoje(), historico: l.historico || null, tipo: l.tipo === 'credito' ? 'credito' : 'debito', valor: n(l.valor), categoria: l.categoria || 'Outros', status: l.status || 'Pendente', obs: l.obs || null });
      });
      if(novas.length){ await q(sb.from('verbas').insert(novas)); }
      if(mudouCC && typeof saveState === 'function') saveState();
      if(vendas.length || lanc || novas.length){ grava(LS_ENV, agora); mostrarSelo('ok', 'Enviado ao supervisor'); }
    }catch(e){ console.warn('Envio ao supervisor:', e); mostrarSelo('erro', 'Não enviou (tentando de novo)'); }
    enviando = false;
  }

  /* ---------- monta o painel deste vendedor: base do supervisor + o que ele lançou depois ---------- */
  async function montar(painel){
    var st = painel.state, T = painel.gerado_em; st.filtroVendedor = 0;
    var v = st.vendedores[0];
    var mes = (deBr(st.periodo && st.periodo.inicio) || '').slice(0, 7);
    var vendas = await q(sb.from('vendas').select('tipo,item,efetivo,updated_at').eq('vendedor_id', pid).eq('mes', mes).eq('origem', 'app').gt('updated_at', T).order('updated_at'));
    vendas.forEach(function(r){
      var alvo = null, ni = norm(r.item);
      if(r.tipo === 'marca'){ var k = Object.keys(v.marcas || {}).find(function(k){ return norm(MARCA_NOME[k] || '') === ni || norm(v.marcas[k].nome) === ni; }); if(k) alvo = v.marcas[k]; }
      else { var lista = r.tipo === 'categoria' ? st.categoriasDetalhadas : r.tipo === 'foco' ? st.categoriasFoco : null; var c = (lista || []).find(function(c){ return norm(c.nome) === ni; }); if(c && c.porVendedor) alvo = c.porVendedor[0]; }
      if(alvo){ alvo.efetivo = n(r.efetivo); alvo.gap = Math.max(n(alvo.meta) - alvo.efetivo, 0); }
    });
    var lanc = await q(sb.from('lancamentos').select('*').eq('vendedor_id', pid).eq('mes', mes).eq('origem', 'app').gt('updated_at', T).order('updated_at', { ascending: false }).limit(1));
    if(lanc[0]){
      var l = lanc[0]; st.visitas = Object.assign({}, st.visitas, { agendadas: n(l.visitas_ag), realizadas: n(l.visitas_real) });
      st.positivacao = Object.assign({}, st.positivacao, { meta: n(l.posit_meta), realizado: n(l.posit_real) });
      st.efetivacao = Object.assign({}, st.efetivacao, { meta: n(l.posit_meta), realizado: n(l.efetiv_real) });
      st.foraDeRota = Object.assign({}, st.foraDeRota, { efetivo: n(l.fora_rota) });
      v.produtividadeInd = Object.assign({}, v.produtividadeInd, { visitasAgendadas: n(l.visitas_ag), visitasRealizadas: n(l.visitas_real), metaPositivacao: n(l.posit_meta), efetivoPositivacao: n(l.posit_real), efetivacao: n(l.efetiv_real), pedidosGerados: n(l.pedidos) });
      if(v.capaIndicadores && v.capaIndicadores.layout === 2){ // capa com os números que o vendedor lançou depois
        var c = v.capaIndicadores;
        c.visitas = Object.assign({}, c.visitas, { agendadas: n(l.visitas_ag), realizadas: n(l.visitas_real) });
        c.positivacao = { agendadas: n(l.posit_meta), realizadas: n(l.posit_real) };
        c.efetivacao = { agendadas: n(l.posit_meta), realizadas: n(l.efetiv_real) };
        c.fora = Object.assign({}, c.fora, { efetivo: n(l.fora_rota) });
      }
    }
    var cc = st.contaCorrente || (st.contaCorrente = { lancamentos: [] }); cc.lancamentos = cc.lancamentos || [];
    var refs = {}; cc.lancamentos.forEach(function(l){ if(l.ref) refs[l.ref] = 1; });
    var minhas = await q(sb.from('verbas').select('*').eq('vendedor_id', pid).eq('origem', 'app').not('ref', 'is', null).order('created_at'));
    var prox = cc.lancamentos.reduce(function(m, l){ return Math.max(m, l.id || 0); }, 0) + 1;
    minhas.forEach(function(r){ if(refs[r.ref]) return; cc.lancamentos.push({ id: prox++, vendedorIdx: 0, fornecedor: r.fornecedor, clienteRede: r.cliente_rede, referencia: r.referencia || '', data: r.data, historico: r.historico || '', tipo: r.tipo, valor: n(r.valor), categoria: r.categoria, status: r.status, obs: r.obs || '', ref: r.ref }); });
    cc.proximoId = prox;
    return st;
  }

  var selo = null;
  function mostrarSelo(tipo, txt){
    if(!selo){
      selo = document.querySelector('.mka-nuvem');
      if(!selo){ selo = document.createElement('span'); selo.className = 'mka-nuvem'; selo.innerHTML = '<i></i><span></span>'; var a = document.querySelector('.main > .topbar .topbar-actions'); if(a) a.insertBefore(selo, a.firstChild); }
    }
    selo.className = 'mka-nuvem ' + tipo; if(selo.lastChild) selo.lastChild.textContent = txt;
  }

  async function iniciar(){
    try{ await window.MKA_AUTH; }catch(e){ return; }
    pid = await q(sb.rpc('my_profile_id')).catch(function(){ return null; });
    if(!pid){ semPainel(); return; }
    var painel = await q(sb.from('paineis').select('state,gerado_em').eq('vendedor_id', pid).maybeSingle()).catch(function(){ return null; });
    if(!painel){ semPainel(); return; }
    var marcado = localStorage.getItem(LS_PAINEL), temLocal = !!localStorage.getItem(STATE_KEY);
    if(marcado !== painel.gerado_em || !temLocal){
      if(marcado && temLocal) await enviarPendentes();           // não perde o que foi lançado neste aparelho
      if(sessionStorage.getItem('mka_montou') === painel.gerado_em){ console.warn('Painel: evitando recarregar de novo'); }
      else{
        var st = await montar(painel);
        if(window.MKA_congelar) window.MKA_congelar();
        if(typeof window.mesaBloquearAutosave === 'function') window.mesaBloquearAutosave();
        grava(STATE_KEY, JSON.stringify(st)); grava(LS_PAINEL, painel.gerado_em);
        grava('mesaKA__vendBase', '1');   // na próxima carga: o que veio do painel não precisa ser reenviado
        try{ sessionStorage.setItem('mka_montou', painel.gerado_em); }catch(e){}
        location.reload();
        return;
      }
    }
    // painel em dia: começa a enviar o que o vendedor alimentar
    if(!localStorage.getItem(LS_ENV) || localStorage.getItem('mesaKA__vendBase')){ grava(LS_ENV, valoresAtuais()); try{ localStorage.removeItem('mesaKA__vendBase'); }catch(e){} }
    garantirView(); travar();
    var nome = state.vendedores[0] && state.vendedores[0].nome;
    var acts = document.querySelector('.main > .topbar .topbar-actions');
    if(acts && nome){ var tg = document.createElement('span'); tg.className = 'mka-vend-tag'; tg.textContent = '👤 ' + nome; acts.insertBefore(tg, acts.firstChild); }
    mostrarSelo('ok', 'Conectado ao supervisor');
    window.MKA_vendEnviar = enviarPendentes;
    setInterval(enviarPendentes, 15000);
    document.addEventListener('visibilitychange', async function(){
      if(document.hidden){ enviarPendentes(); return; }
      try{
        var p = await q(sb.from('paineis').select('gerado_em').eq('vendedor_id', pid).maybeSingle());
        if(p && p.gerado_em !== localStorage.getItem(LS_PAINEL)){ await enviarPendentes(); location.reload(); }
      }catch(e){}
    });
    window.addEventListener('pagehide', function(){ enviarPendentes(); });
  }
  if(document.readyState === 'complete') iniciar(); else window.addEventListener('load', iniciar);
})();
