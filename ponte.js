/* ===== Ponte Mesa KA ⇄ App da equipe =====
   PUXA: o que os vendedores lançaram no celular (marcas, categorias, foco, indicadores da capa)
         entra no painel, no vendedor certo, e o painel recalcula tudo.
   ENVIA: metas e realizados do painel (mês atual) vão para o app da equipe, para cada vendedor
          ver a própria meta, gap e ranking. Só envia quando algo mudou. */
(function(){
  'use strict';
  var sb = window.MKA_SB; if(!sb) return;
  var MARCA_NOME = { nestle: 'Nestlé', ninho: 'Ninho', garoto: 'Garoto', purina: 'Purina', food: 'Food' };
  var LS_MARCA = 'mesaKA__ponteT', LS_HASH = 'mesaKA__ponteHash';
  var rodando = false;

  function norm(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function prim(s){ return norm(s).split(' ')[0]; }
  function pad(n){ return String(n).padStart(2, '0'); }
  function hoje(){ var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function deBr(s){ var m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; }
  function ler(k, def){ try{ return JSON.parse(localStorage.getItem(k) || 'null') || def; }catch(e){ return def; } }
  function gravar(k, v){ try{ (window.MKA_rawSet || function(a, b){ localStorage.setItem(a, b); })(k, JSON.stringify(v)); }catch(e){} }
  function n(x){ x = Number(x); return isFinite(x) ? x : 0; }
  function hash(s){ var h = 0; for(var i = 0; i < s.length; i++){ h = (h * 31 + s.charCodeAt(i)) | 0; } return String(h) + ':' + s.length; }
  async function q(p){ var r = await p; if(r.error) throw r.error; return r.data; }
  async function lotes(t, rows, c){ for(var i = 0; i < rows.length; i += 400){ var r = await sb.from(t).upsert(rows.slice(i, i + 400), { onConflict: c }); if(r.error) throw r.error; } }
  function aviso(txt){
    if(typeof showToast === 'function'){ try{ showToast(txt); return; }catch(e){} }
    var t = document.createElement('div'); t.className = 'mka-aviso-sync'; t.innerHTML = '<span></span>'; t.firstChild.textContent = txt;
    document.body.appendChild(t); setTimeout(function(){ t.remove(); }, 5000);
  }

  /* liga cada vendedor do painel a um perfil da equipe (cria o perfil se faltar) */
  async function mapearPerfis(){
    var perfis = await q(sb.from('profiles').select('id,nome,user_id,ativo'));
    var mapa = [], usados = {};
    for(var i = 0; i < state.vendedores.length; i++){
      var nome = state.vendedores[i].nome || ('Vendedor ' + (i + 1));
      var p = perfis.find(function(x){ return !usados[x.id] && norm(x.nome) === norm(nome); }) ||
              perfis.find(function(x){ return !usados[x.id] && prim(x.nome) === prim(nome); });
      if(!p){
        p = await q(sb.from('profiles').insert({ nome: nome }).select('id,nome,user_id,ativo').single());
        perfis.push(p);
      }
      usados[p.id] = 1; mapa[i] = p.id;
    }
    return mapa;
  }
  function chaveMarca(v, item){
    var ni = norm(item);
    var ks = Object.keys(v.marcas || {});
    return ks.find(function(k){ return norm(MARCA_NOME[k] || '') === ni || norm(v.marcas[k].nome) === ni || k === ni; }) ||
           ks.find(function(k){ return prim(v.marcas[k].nome) === prim(item) || prim(MARCA_NOME[k] || '') === prim(item); });
  }
  function porNome(lista, item){ var ni = norm(item); return (lista || []).find(function(c){ return norm(c.nome) === ni; }); }

  /* ---------- PUXAR lançamentos da equipe ---------- */
  async function puxar(mes, mapa){
    var marcas = ler(LS_MARCA, {}); var desde = marcas[mes] || '1970-01-01T00:00:00Z';
    var vendas = await q(sb.from('vendas').select('vendedor_id,tipo,item,efetivo,data,updated_at').eq('mes', mes).eq('origem', 'app').gt('updated_at', desde).order('updated_at').limit(5000));
    var lanc = await q(sb.from('lancamentos').select('*').eq('mes', mes).eq('origem', 'app').gt('updated_at', desde).order('updated_at').limit(2000));
    if(!vendas.length && !lanc.length) return 0;
    var idx = {}; mapa.forEach(function(pid, i){ idx[pid] = i; });
    var aplicados = 0, maxT = desde, quem = {};
    vendas.forEach(function(r){
      if(r.updated_at > maxT) maxT = r.updated_at;
      var i = idx[r.vendedor_id]; if(i == null) return;
      var v = state.vendedores[i], val = n(r.efetivo), alvo = null;
      if(r.tipo === 'marca'){ var k = chaveMarca(v, r.item); if(k){ alvo = v.marcas[k]; } }
      else if(r.tipo === 'categoria'){ var c = porNome(state.categoriasDetalhadas, r.item); if(c && c.porVendedor && c.porVendedor[i]) alvo = c.porVendedor[i]; }
      else if(r.tipo === 'foco'){ var f = porNome(state.categoriasFoco, r.item); if(f && f.porVendedor && f.porVendedor[i]) alvo = f.porVendedor[i]; }
      if(alvo){ alvo.efetivo = val; if('gap' in alvo || alvo.meta != null) alvo.gap = Math.max(n(alvo.meta) - val, 0); aplicados++; quem[v.nome] = 1; }
    });
    lanc.forEach(function(l){
      if(l.updated_at > maxT) maxT = l.updated_at;
      var i = idx[l.vendedor_id]; if(i == null) return;
      var v = state.vendedores[i];
      var c = v.capaIndicadores || (v.capaIndicadores = { layout: 2 });
      c.layout = 2;
      c.visitas = Object.assign({}, c.visitas, { agendadas: n(l.visitas_ag), realizadas: n(l.visitas_real) });
      c.positivacao = { agendadas: n(l.posit_meta), realizadas: n(l.posit_real) };
      c.efetivacao = { agendadas: n(l.posit_meta), realizadas: n(l.efetiv_real) };
      c.fora = Object.assign({}, c.fora, { efetivo: n(l.fora_rota) });
      var pi = typeof vendorProdInd === 'function' ? vendorProdInd(v) : (v.produtividadeInd || (v.produtividadeInd = {}));
      pi.visitasAgendadas = n(l.visitas_ag); pi.visitasRealizadas = n(l.visitas_real);
      pi.metaPositivacao = n(l.posit_meta); pi.efetivoPositivacao = n(l.posit_real);
      pi.efetivacao = n(l.efetiv_real); pi.pedidosGerados = n(l.pedidos);
      aplicados++; quem[v.nome] = 1;
    });
    marcas[mes] = maxT; gravar(LS_MARCA, marcas);
    if(aplicados){
      if(typeof recalcProdutividadeMesa === 'function') try{ recalcProdutividadeMesa(); }catch(e){}
      if(typeof marcarUltimaAtualizacao === 'function') try{ marcarUltimaAtualizacao(); }catch(e){}
      if(typeof saveState === 'function') saveState();
      if(typeof renderAll === 'function') try{ renderAll(); }catch(e){}
      aviso('📲 Lançamentos da equipe aplicados: ' + Object.keys(quem).join(', '));
    }
    return aplicados;
  }

  /* ---------- PUXAR verbas lançadas pelos vendedores no painel deles ---------- */
  async function puxarVerbas(mapa){
    var LS_V = 'mesaKA__ponteVerbas';
    var desde = ler(LS_V, null) || '1970-01-01T00:00:00Z';
    var rows = await q(sb.from('verbas').select('*').eq('origem', 'app').not('ref', 'is', null).gt('created_at', desde).order('created_at').limit(2000));
    if(!rows.length) return 0;
    var cc = state.contaCorrente; if(!cc || !Array.isArray(cc.lancamentos)) return 0;
    var idx = {}; mapa.forEach(function(pid, i){ idx[pid] = i; });
    var tem = {}; cc.lancamentos.forEach(function(l){ if(l && l.ref) tem[l.ref] = 1; });
    var novos = 0, maxT = desde, quem = {};
    rows.forEach(function(r){
      if(r.created_at > maxT) maxT = r.created_at;
      var i = idx[r.vendedor_id]; if(i == null || tem[r.ref]) return;
      if(typeof cc.proximoId !== 'number') cc.proximoId = cc.lancamentos.reduce(function(m, l){ return Math.max(m, (l && l.id) || 0); }, 0) + 1;
      cc.lancamentos.push({ id: cc.proximoId++, vendedorIdx: i, fornecedor: r.fornecedor || 'NESTLÉ', clienteRede: r.cliente_rede || '', referencia: r.referencia || '',
        data: r.data || hoje(), historico: r.historico || '', tipo: r.tipo === 'credito' ? 'credito' : 'debito', valor: n(r.valor), categoria: r.categoria || 'Outros',
        status: r.status || 'Pendente', obs: r.obs || '', ref: r.ref });
      tem[r.ref] = 1; novos++; quem[state.vendedores[i].nome] = 1;
    });
    gravar(LS_V, maxT);
    if(novos){
      if(typeof saveState === 'function') saveState();
      if(typeof renderAll === 'function') try{ renderAll(); }catch(e){}
      aviso('💰 ' + novos + ' verba(s) lançada(s) pela equipe: ' + Object.keys(quem).join(', '));
    }
    return novos;
  }

  /* ---------- painel individual: a parte do painel que é de cada vendedor ---------- */
  function fatia(i){
    var s = JSON.parse(JSON.stringify(state));
    var v = s.vendedores[i];
    s.vendedores = [v];
    s.filtroVendedor = 0;   // o painel do vendedor já abre filtrado nele (campos editáveis)
    ['categoriasDetalhadas', 'categoriasFoco'].forEach(function(k){
      (s[k] || []).forEach(function(c){
        var pv = c.porVendedor || [];
        var tot = pv.reduce(function(a, x){ return a + n(x && x.meta); }, 0), meu = pv[i] || { meta: 0, efetivo: 0 };
        if(c.metaDia != null) c.metaDia = Array.isArray(c.metaDiaPorVendedor) ? n(c.metaDiaPorVendedor[i]) : (tot ? n(c.metaDia) * n(meu.meta) / tot : 0);
        if(Array.isArray(c.metaDiaPorVendedor)) c.metaDiaPorVendedor = [n(c.metaDiaPorVendedor[i])];
        c.porVendedor = [meu];
      });
    });
    s.redesDetalhadas = (s.redesDetalhadas || []).map(function(r){
      var pv = (r.porVendedor || [])[i];
      if(!pv || !(n(pv.meta) || n(pv.efetivo))) return null;
      return Object.assign({}, r, { porVendedor: [pv], meta: n(pv.meta), efetivo: n(pv.efetivo) });
    }).filter(Boolean);
    var cc = s.contaCorrente;
    if(cc){
      cc.lancamentos = (cc.lancamentos || []).filter(function(l){ return l && l.vendedorIdx === i; }).map(function(l){ return Object.assign({}, l, { vendedorIdx: 0 }); });
      cc.saldoInicialPorVendedor = [n((cc.saldoInicialPorVendedor || [])[i])];
      cc.filtros = Object.assign({}, cc.filtros || {}, { clienteRede: 'todos' });
    }
    // indicadores da mesa = os do próprio vendedor
    var cp = v.capaIndicadores, pi = v.produtividadeInd || {};
    if(cp && cp.layout === 2){
      s.visitas = Object.assign({}, s.visitas, { agendadas: n(cp.visitas && cp.visitas.agendadas), realizadas: n(cp.visitas && cp.visitas.realizadas), metaDia: n(cp.visitas && cp.visitas.metaDia), tendencia: n(cp.visitas && cp.visitas.tendencia) });
      s.positivacao = Object.assign({}, s.positivacao, { meta: n(cp.positivacao && cp.positivacao.agendadas), realizado: n(cp.positivacao && cp.positivacao.realizadas) });
      s.efetivacao = Object.assign({}, s.efetivacao, { meta: n(cp.efetivacao && cp.efetivacao.agendadas), realizado: n(cp.efetivacao && cp.efetivacao.realizadas) });
      s.foraDeRota = Object.assign({}, s.foraDeRota, { meta: n(cp.fora && cp.fora.meta), efetivo: n(cp.fora && cp.fora.efetivo) });
    }else{
      s.visitas = Object.assign({}, s.visitas, { agendadas: n(pi.visitasAgendadas), realizadas: n(pi.visitasRealizadas) });
      s.positivacao = Object.assign({}, s.positivacao, { meta: n(pi.metaPositivacao), realizado: n(pi.efetivoPositivacao) });
      s.efetivacao = Object.assign({}, s.efetivacao, { meta: n(pi.metaPositivacao), realizado: n(pi.efetivacao) });
    }
    function pc(a, b){ return b ? a / b * 100 : 0; }
    if(s.visitas) s.visitas.atingPercent = pc(n(s.visitas.realizadas), n(s.visitas.agendadas));
    if(s.positivacao) s.positivacao.atingPercent = pc(n(s.positivacao.realizado), n(s.positivacao.meta));
    if(s.efetivacao) s.efetivacao.atingPercent = pc(n(s.efetivacao.realizado), n(s.efetivacao.meta));
    if(s.foraDeRota) s.foraDeRota.atingPercent = pc(n(s.foraDeRota.efetivo), n(s.foraDeRota.meta));
    if(s.periodo && v.performanceGeral != null) s.periodo.performanceRelogio = v.performanceGeral;
    return s;
  }
  async function enviarPaineis(mapa){
    // cada lançamento de verba do painel ganha uma identificação: o vendedor não reenvia o que já veio daqui
    var cc = state.contaCorrente, marcou = false;
    ((cc && cc.lancamentos) || []).forEach(function(l){ if(l && !l.ref){ l.ref = 'sup:' + (l.id != null ? l.id : Math.random().toString(36).slice(2)); marcou = true; } });
    if(marcou && typeof saveState === 'function') saveState();
    var hs = ler('mesaKA__paineisHash', {}), mudou = false;
    for(var i = 0; i < state.vendedores.length; i++){
      var f = fatia(i), h = hash(JSON.stringify(f));
      if(hs[mapa[i]] === h) continue;
      await q(sb.from('paineis').upsert({ vendedor_id: mapa[i], state: f }, { onConflict: 'vendedor_id' }));
      hs[mapa[i]] = h; mudou = true;
    }
    if(mudou) gravar('mesaKA__paineisHash', hs);
  }

  /* ---------- ENVIAR metas e realizados do painel ---------- */
  async function enviar(mes, mapa){
    var per = state.periodo || {};
    var inicio = deBr(per.inicio) || (mes + '-01'), fim = deBr(per.fim) || inicio;
    var data = hoje() < fim ? hoje() : fim; if(data < inicio) data = inicio;
    var metas = [], vendas = [], lanc = [];
    function add(pid, tipo, item, meta, ef){
      if(!item) return;
      if(n(meta)) metas.push({ mes: mes, vendedor_id: pid, tipo: tipo, item: item, meta: n(meta) });
      if(n(meta) || n(ef)) vendas.push({ mes: mes, data: data, vendedor_id: pid, tipo: tipo, item: item, efetivo: n(ef), origem: 'mesa' });
    }
    state.vendedores.forEach(function(v, i){
      var pid = mapa[i];
      Object.keys(v.marcas || {}).forEach(function(k){ var m = v.marcas[k]; add(pid, 'marca', MARCA_NOME[k] || m.nome, m.meta, m.efetivo); });
      (state.categoriasDetalhadas || []).forEach(function(c){ var x = c.porVendedor && c.porVendedor[i]; if(x) add(pid, 'categoria', c.nome, x.meta, x.efetivo); });
      (state.categoriasFoco || []).forEach(function(c){ var x = c.porVendedor && c.porVendedor[i]; if(x) add(pid, 'foco', c.nome, x.meta, x.efetivo); });
      var cp = v.capaIndicadores || {}, pi = v.produtividadeInd || {};
      var L = { mes: mes, data: data, vendedor_id: pid, origem: 'mesa',
        visitas_ag: n(cp.visitas ? cp.visitas.agendadas : pi.visitasAgendadas), visitas_real: n(cp.visitas ? cp.visitas.realizadas : pi.visitasRealizadas),
        posit_meta: n(cp.positivacao ? cp.positivacao.agendadas : pi.metaPositivacao), posit_real: n(cp.positivacao ? cp.positivacao.realizadas : pi.efetivoPositivacao),
        efetiv_real: n(cp.efetivacao ? cp.efetivacao.realizadas : pi.efetivacao), fora_rota: n(cp.fora ? cp.fora.efetivo : 0), pedidos: n(pi.pedidosGerados) };
      if(L.visitas_ag || L.visitas_real || L.posit_real || L.pedidos) lanc.push(L);
    });
    var periodo = { mes: mes, inicio: inicio, fim: fim, dias_uteis: n(per.diasUteisTotal) || null };
    var assinatura = hash(JSON.stringify([periodo, metas, vendas, lanc]));
    var hs = ler(LS_HASH, {});
    if(hs[mes] === assinatura) return false;
    await q(sb.from('periodos').upsert(periodo, { onConflict: 'mes' }));
    await lotes('metas', metas, 'mes,vendedor_id,tipo,item');
    await lotes('vendas', vendas, 'data,vendedor_id,tipo,item');
    await lotes('lancamentos', lanc, 'data,vendedor_id');
    hs[mes] = assinatura; gravar(LS_HASH, hs);
    return true;
  }

  async function rodar(){
    if(rodando || document.hidden || window.MKA_PAPEL === 'vendedor') return;
    if(typeof state === 'undefined' || !state || !Array.isArray(state.vendedores) || !state.vendedores.length) return;
    if(state.vendedores.every(function(v){ return /^Vendedor KA \d+$/i.test(String(v.nome || '').trim()); })) return;   // ainda são os dados de exemplo (antes de Restaurar)
    if(window.__amVisualizando || window.__amTrocando || window.__MKA_congelado) return;   // vendo mês anterior / recarregando
    var ini = deBr(state.periodo && state.periodo.inicio); if(!ini) return;
    var mes = ini.slice(0, 7);
    rodando = true;
    try{
      var mapa = await mapearPerfis();
      await puxar(mes, mapa);
      await puxarVerbas(mapa);
      await enviar(mes, mapa);
      await enviarPaineis(mapa);
    }catch(e){ console.warn('Ponte equipe:', e); }
    rodando = false;
  }
  window.MKA_ponte = rodar;
  function comecar(){ setTimeout(rodar, 1500); setInterval(rodar, 60000); document.addEventListener('visibilitychange', function(){ if(!document.hidden) setTimeout(rodar, 1500); }); }
  if(window.MKA_syncPronto) comecar(); else document.addEventListener('mka-sync-pronto', comecar, { once: true });
})();
