/* Mesa KA — Command Center de Vendas (PWA) */
'use strict';

const SB_URL = 'https://trgrhjeqtqfbetwvoyzw.supabase.co';
const SB_KEY = 'sb_publishable_FYsJfYwZAkLlyPKrcJ80xA_DWUKnVUV';
const sb = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

const MARCAS = ['Nestlé', 'Ninho', 'Garoto', 'Purina', 'Food'];
const CATS = ['Chocolates Nestlé', 'Garoto', 'Biscoitos', 'Purina', 'Cereais Família', 'Maggi', 'RTD Kids', 'Bebidas POS', 'Cereais Matinais', 'Fórmulas Infantis', 'Cereais Infantis', 'Molico', 'Ninho Fases', 'Leites de Crescimento', 'Ninho', 'Nescafé Solúvel + T&M', 'Leites Culinários', 'NHS Active Nutrition', 'RTD Adultos', 'Sistema Dolce Gusto', 'Compatíveis Nespresso', 'Food'];
const FOCO = ['Nutrição Infantil', 'Bombons Garoto', 'Jumbos Recheados Garoto', 'Biscoitos Chocobiscuit', 'Kit Kat 4 Fingers', 'Jumbos Recheados Nestlé', 'Bebidas POS', 'Cereais Família', 'Cereais Matinais', 'Leites Culinários', 'Maggi', 'Compatíveis Nespresso', 'Nescafé Solúvel + T&M', 'Sistema Dolce Gusto', 'RTD', 'Health Science', 'Premium Dry', 'Wet'];
const TIPOS = { marca: 'Marcas (R$)', categoria: 'Categorias (R$)', foco: 'Categorias foco (clientes)', rede: 'Redes (R$)' };
const PADRAO = { marca: MARCAS, categoria: CATS, foco: FOCO, rede: [] };
const VERBA_CATS = ['Rebaixa', 'Sellout', 'Ação Comercial', 'Evento', 'Outros'];
const VERBA_STATUS = ['Pendente', 'Em análise', 'Conciliado'];
const AG_TIPOS = ['Visita', 'Negociação', 'Reunião', 'Evento', 'Administrativo', 'Outro'];

/* ---------- utilidades ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoje = () => iso(new Date());
const mesAtual = () => hoje().slice(0, 7);
const brData = (s) => (s ? s.slice(0, 10).split('-').reverse().join('/') : '');
const deBr = (s) => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const nomeMes = (m) => { const [a, b] = m.split('-'); return ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+b - 1] + '/' + a.slice(2); };
const fmtR = (n) => (n == null || isNaN(n) ? '—' : 'R$ ' + Math.round(n).toLocaleString('pt-BR'));
const fmtRk = (n) => { if (n == null || isNaN(n)) return '—'; const a = Math.abs(n); return a >= 1e6 ? 'R$ ' + (n / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + ' mi' : a >= 1e4 ? 'R$ ' + (n / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : fmtR(n); };
const fmtN = (n) => (n == null || isNaN(n) ? '—' : Math.round(n).toLocaleString('pt-BR'));
const fmtP = (n, d = 1) => (n == null || !isFinite(n) ? '—' : n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 }) + '%');
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const tituloNome = (s) => String(s || '').toLowerCase().split(/\s+/).map((w) => (['da', 'de', 'do', 'das', 'dos', 'e'].includes(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
const primeiroNome = (s) => String(s || '').split(' ')[0];
function num(s) {
  if (typeof s === 'number') return s;
  s = String(s ?? '').trim().replace(/[R$\s%]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}
const fmtIn = (n) => (n == null || n === '' ? '' : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 }));
const pct = (a, b) => (b ? (100 * a) / b : null);
function toast(msg, ms = 2400) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), ms); }
async function q(p) { const { data, error } = await p; if (error) throw error; return data; }
async function todos(fn) { let out = [], from = 0; for (;;) { const { data, error } = await fn().range(from, from + 999); if (error) throw error; out = out.concat(data); if (data.length < 1000) break; from += 1000; } return out; }
async function emLotes(tabela, linhas, onConflict) { for (let i = 0; i < linhas.length; i += 400) { const lote = linhas.slice(i, i + 400); const { error } = onConflict ? await sb.from(tabela).upsert(lote, { onConflict }) : await sb.from(tabela).insert(lote); if (error) throw error; } }
function erroMsg(e) {
  const m = e?.message || String(e);
  if (/Database error saving new user/i.test(m)) return 'Convite inválido ou expirado. Peça um novo link ao seu supervisor.';
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/already registered/i.test(m)) return 'Este e-mail já tem conta. Use "Entrar".';
  if (/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (/rate limit/i.test(m)) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com a internet.';
  return m;
}
function csv(nome, linhas) {
  const txt = linhas.map((l) => l.map((c) => { const s = c == null ? '' : typeof c === 'number' ? String(c).replace('.', ',') : String(c); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: 'text/csv;charset=utf-8' })); a.download = nome + '.csv'; a.click();
}
const waLink = (fone, txt) => { const d = String(fone || '').replace(/\D/g, ''); const n = d ? (d.length <= 11 ? '55' + d : d) : ''; return `https://wa.me/${n}?text=${encodeURIComponent(txt)}`; };

/* ---------- estado ---------- */
const S = {
  user: null, me: null, sup: false, mes: mesAtual(), periodo: null, perfis: [], vend: null, tema: document.documentElement.dataset.theme,
  d: null, ranking: null, rota: 'hoje', aba: {},
};
try { const v = localStorage.getItem('mka_vend'); if (v) S.vend = v === 'equipe' ? null : v; } catch (e) {}

/* ---------- dias úteis ---------- */
function periodoPadrao(mes) {
  const [a, m] = mes.split('-').map(Number);
  return { mes, inicio: `${mes}-01`, fim: iso(new Date(a, m, 0)), dias_uteis: null, feriados: [], limite_verba: 5000, meta_pct_visitas: 70, meta_pct_positivacao: 70, meta_pct_efetivacao: 95 };
}
function calendario(p) {
  const fer = new Set(p.feriados || []); const hj = hoje();
  let total = 0, dec = 0; const dias = [];
  const d = new Date(p.inicio + 'T12:00:00'); const fim = new Date(p.fim + 'T12:00:00');
  for (; d <= fim; d.setDate(d.getDate() + 1)) {
    const w = d.getDay(), s = iso(d);
    if (w === 0 || w === 6 || fer.has(s)) continue;
    total++; dias.push(s); if (s < hj) dec++;
  }
  if (p.dias_uteis && p.dias_uteis > 0) { const k = p.dias_uteis / Math.max(total, 1); total = p.dias_uteis; dec = Math.min(total, Math.round(dec * k)); }
  if (hj > p.fim) dec = total;
  return { total, dec, rest: Math.max(total - dec, 0), ideal: total ? (100 * dec) / total : 0, dias };
}

/* ---------- carga de dados ---------- */
async function carregarPerfis() {
  if (S.sup) {
    const [perfis, roles] = await Promise.all([q(sb.from('profiles').select('*').order('nome')), q(sb.from('user_roles').select('*'))]);
    const r = Object.fromEntries(roles.map((x) => [x.user_id, x.role]));
    S.perfis = perfis.map((p) => ({ ...p, role: p.user_id ? r[p.user_id] || 'vendedor' : 'pendente' }));
  } else S.perfis = S.me ? [S.me] : [];
}
async function carregarMes() {
  const mes = S.mes;
  const [per, metas, vendas, lanc] = await Promise.all([
    q(sb.from('periodos').select('*').eq('mes', mes).maybeSingle()),
    todos(() => sb.from('metas').select('*').eq('mes', mes).order('id')),
    todos(() => sb.from('vendas').select('vendedor_id,data,tipo,item,efetivo').eq('mes', mes).order('data').order('id')),
    todos(() => sb.from('lancamentos').select('*').eq('mes', mes).order('data')),
  ]);
  const pp = periodoPadrao(mes); S.periodo = { ...pp };
  if (per) for (const k in per) if (per[k] != null) S.periodo[k] = per[k];
  S.cal = calendario(S.periodo);
  const meta = new Map(), ult = new Map(), ultLanc = new Map();
  for (const m of metas) meta.set(`${m.vendedor_id}|${m.tipo}|${m.item}`, m);
  for (const v of vendas) ult.set(`${v.vendedor_id}|${v.tipo}|${v.item}`, v);
  for (const l of lanc) ultLanc.set(l.vendedor_id, l);
  S.d = { metas, vendas, lanc, meta, ult, ultLanc };
  try { S.ranking = await q(sb.rpc('ranking', { p_mes: mes })); } catch (e) { S.ranking = []; }
}
/* vendedores "da mesa" no mês: quem tem meta no mês, ou perfis ativos */
function vendedoresMes() {
  const com = new Set(S.d.metas.map((m) => m.vendedor_id));
  const lista = S.perfis.filter((p) => com.has(p.id) || (p.ativo && p.role !== 'supervisor'));
  return lista.length ? lista : S.perfis.filter((p) => p.ativo);
}
function itens(tipo, vid) {
  const set = new Set();
  for (const m of S.d.metas) if (m.tipo === tipo && (!vid || m.vendedor_id === vid)) set.add(m.item);
  for (const v of S.d.vendas) if (v.tipo === tipo && (!vid || v.vendedor_id === vid)) set.add(v.item);
  if (!set.size || tipo === 'marca') PADRAO[tipo].forEach((x) => set.add(x));
  const ordem = PADRAO[tipo];
  return [...set].sort((a, b) => { const ia = ordem.indexOf(a), ib = ordem.indexOf(b); return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || a.localeCompare(b); });
}
function linha(tipo, item, vids) {
  let meta = 0, ef = 0;
  for (const v of vids) { meta += +(S.d.meta.get(`${v}|${tipo}|${item}`)?.meta || 0); ef += +(S.d.ult.get(`${v}|${tipo}|${item}`)?.efetivo || 0); }
  return { item, meta, ef, at: pct(ef, meta), gap: Math.max(meta - ef, 0) };
}
function resumo(vid) {
  const vids = vid ? [vid] : vendedoresMes().map((p) => p.id);
  const c = S.cal;
  const marcas = itens('marca', vid).map((i) => linha('marca', i, vids));
  const meta = marcas.reduce((s, x) => s + x.meta, 0), ef = marcas.reduce((s, x) => s + x.ef, 0);
  const tend = c.dec ? (ef / c.dec) * c.total : ef;
  const gap = Math.max(meta - ef, 0);
  const L = { visitas_ag: 0, visitas_real: 0, posit_meta: 0, posit_real: 0, efetiv_real: 0, fora_rota: 0, pedidos: 0 };
  let ultData = null;
  for (const v of vids) { const l = S.d.ultLanc.get(v); if (!l) continue; for (const k in L) L[k] += +l[k] || 0; if (!ultData || l.data > ultData) ultData = l.data; }
  const foco = itens('foco', vid).map((i) => linha('foco', i, vids)).filter((x) => x.meta > 0);
  const cats = itens('categoria', vid).map((i) => linha('categoria', i, vids)).filter((x) => x.meta > 0);
  const redes = itens('rede', vid).map((i) => linha('rede', i, vids)).filter((x) => x.meta > 0 || x.ef > 0);
  return {
    vids, meta, ef, at: pct(ef, meta), gap, tend, tendP: pct(tend, meta), metaDia: c.rest ? gap / c.rest : gap,
    marcas, foco, cats, redes, L, ultData,
    visP: pct(L.visitas_real, L.visitas_ag), posP: pct(L.posit_real, L.posit_meta), efeP: pct(L.efetiv_real, L.posit_meta),
    focoBatidos: foco.filter((x) => x.at >= 100).length, focoTotal: foco.length,
  };
}
function sem(at, ideal = S.cal.ideal) { if (at == null) return 'n'; const ref = Math.max(ideal, 1); return at >= ref ? 'ok' : at >= 0.9 * ref ? 'warn' : 'bad'; }
function semMeta(at, metaPct) { if (at == null) return 'n'; return at >= metaPct ? 'ok' : at >= 0.9 * metaPct ? 'warn' : 'bad'; }
const barra = (at, ideal) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, at || 0))}%"></i>${ideal != null ? `<b style="left:${Math.min(100, ideal)}%"></b>` : ''}</div>`;
const nomeDe = (id) => S.perfis.find((p) => p.id === id)?.nome || (S.me?.id === id ? S.me.nome : '—');
const vidAtual = () => (S.sup ? S.vend : S.me?.id);

/* ---------- fila offline ---------- */
const FILA = 'mka_fila';
const lerFila = () => { try { return JSON.parse(localStorage.getItem(FILA) || '[]'); } catch (e) { return []; } };
const gravarFila = (f) => { try { localStorage.setItem(FILA, JSON.stringify(f)); } catch (e) {} };
async function enviarFila() {
  const f = lerFila(); if (!f.length || !navigator.onLine) return;
  const resto = [];
  for (const it of f) { try { const { error } = await sb.from(it.t).upsert(it.rows, { onConflict: it.c }); if (error) throw error; } catch (e) { resto.push(it); } }
  gravarFila(resto);
  if (resto.length < f.length) { toast(`Lançamentos pendentes sincronizados ✓`); if (S.user) { await carregarMes(); render(); } }
}
async function salvar(t, rows, c) {
  try {
    if (!navigator.onLine) throw new Error('offline');
    const { error } = await sb.from(t).upsert(rows, { onConflict: c }); if (error) throw error; return true;
  } catch (e) {
    if (e.message === 'offline' || /Failed to fetch|NetworkError/i.test(e.message)) { const f = lerFila(); f.push({ t, rows, c }); gravarFila(f); return 'fila'; }
    throw e;
  }
}
window.addEventListener('online', enviarFila);

/* ---------- autenticação ---------- */
function telaLogin(modo = 'entrar', msg = '') {
  const conv = new URLSearchParams(location.search).get('convite') || '';
  if (conv && modo === 'entrar' && !telaLogin._viu) { telaLogin._viu = true; modo = 'criar'; }
  $('#app').innerHTML = `
  <div class="auth"><div class="card">
    <div class="brand"><img src="../icons/icon-192.png" alt=""> Mesa KA</div>
    <div class="tabs" style="justify-content:center"><button data-m="entrar" class="${modo === 'entrar' ? 'on' : ''}">Entrar</button><button data-m="criar" class="${modo === 'criar' ? 'on' : ''}">Criar conta</button></div>
    ${msg ? `<div class="alert bad" style="margin-bottom:12px">${esc(msg)}</div>` : ''}
    <form id="fa" class="grid">
      ${modo === 'criar' ? `<div><label class="f">Seu nome</label><input name="nome" required autocomplete="name" placeholder="Nome e sobrenome"></div>` : ''}
      <div><label class="f">E-mail</label><input name="email" type="email" required autocomplete="email" inputmode="email"></div>
      <div><label class="f">Senha</label><input name="senha" type="password" required minlength="6" autocomplete="${modo === 'criar' ? 'new-password' : 'current-password'}"></div>
      ${modo === 'criar' ? `<div><label class="f">Código de convite</label><input name="convite" value="${esc(conv)}" placeholder="Ex.: K7Q2MX" style="text-transform:uppercase"><div class="small muted mt">Recebeu o link do supervisor? O código já vem preenchido. <b>Supervisor no primeiro acesso:</b> deixe em branco.</div></div>` : ''}
      <button class="btn p big" type="submit">${modo === 'criar' ? 'Criar conta' : 'Entrar'}</button>
      ${modo === 'entrar' ? `<button class="btn g sm" type="button" id="esqueci">Esqueci a senha</button>` : ''}
    </form>
    <div class="row mt" style="justify-content:center"><a href="#instalar" id="lnk-inst" class="small">📲 Como instalar no celular/computador</a></div>
  </div></div>`;
  $$('.tabs button').forEach((b) => (b.onclick = () => telaLogin(b.dataset.m)));
  $('#lnk-inst').onclick = (e) => { e.preventDefault(); modal(htmlInstalar(), () => bindInstalar()); };
  const es = $('#esqueci');
  if (es) es.onclick = async () => {
    const email = $('#fa [name=email]').value.trim(); if (!email) return toast('Digite seu e-mail primeiro');
    try { await q(sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })); toast('Enviamos um link para o seu e-mail', 4000); } catch (e) { toast(erroMsg(e), 4000); }
  };
  $('#fa').onsubmit = async (ev) => {
    ev.preventDefault();
    const f = Object.fromEntries(new FormData(ev.target)); const bt = $('#fa button[type=submit]'); bt.disabled = true; bt.textContent = 'Aguarde…';
    try {
      if (modo === 'criar') {
        const { data, error } = await sb.auth.signUp({ email: f.email.trim(), password: f.senha, options: { data: { nome: f.nome.trim(), convite: (f.convite || '').trim().toUpperCase() } } });
        if (error) throw error;
        if (!data.session) { const r = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.senha }); if (r.error) throw r.error; }
        history.replaceState(null, '', location.pathname);
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: f.email.trim(), password: f.senha }); if (error) throw error;
      }
    } catch (e) { telaLogin(modo, erroMsg(e)); }
  };
}

async function iniciar(session) {
  S.user = session.user;
  try {
    S.me = await q(sb.from('profiles').select('*').eq('user_id', S.user.id).maybeSingle());
    S.sup = !!(await q(sb.rpc('is_sup')));
    if (!S.me) { $('#app').innerHTML = `<div class="auth"><div class="card"><h2>Conta sem perfil</h2><p class="muted">Sua conta foi criada, mas não está ligada a nenhum perfil da equipe. Fale com o supervisor.</p><button class="btn" id="sair">Sair</button></div></div>`; $('#sair').onclick = () => sb.auth.signOut(); return; }
    await carregarPerfis();
    if (S.sup && S.vend && !S.perfis.some((p) => p.id === S.vend)) S.vend = null;
    // abre no mês que o painel Mesa KA está usando (o último período enviado), se o mês do calendário ainda não tiver dados
    try { const ult = await q(sb.from('periodos').select('mes').order('mes', { ascending: false }).limit(1)); if (ult[0] && ult[0].mes < S.mes) { const tem = await q(sb.from('metas').select('id').eq('mes', S.mes).limit(1)); if (!tem.length) S.mes = ult[0].mes; } } catch (e) {}
    await carregarMes();
    enviarFila();
    window.onhashchange = () => render();
    render();
  } catch (e) {
    $('#app').innerHTML = `<div class="auth"><div class="card"><h2>Não foi possível carregar</h2><p class="muted">${esc(erroMsg(e))}</p><button class="btn p" onclick="location.reload()">Tentar de novo</button></div></div>`;
  }
}

/* ---------- navegação ---------- */
const MENU_VEND = [['hoje', '🏠', 'Meu dia'], ['lancar', '✍️', 'Lançar'], ['evolucao', '📈', 'Evolução'], ['verbas', '💰', 'Verbas'], ['agenda', '📅', 'Agenda'], ['ranking', '🏆', 'Ranking'], ['notas', '💬', '1:1'], ['instalar', '📲', 'Instalar']];
const MENU_SUP = [['hoje', '🏠', 'Painel'], ['lancar', '✍️', 'Lançar'], ['matriz', '🧮', 'Marcas & Categorias'], ['evolucao', '📈', 'Evolução'], ['ranking', '🏆', 'Ranking'], ['verbas', '💰', 'Verbas'], ['agenda', '📅', 'Agenda & Plano'], ['notas', '💬', '1:1'], ['sep', '', 'Gestão'], ['equipe', '👥', 'Equipe & Convites'], ['instalar', '📲', 'Instalar app']];
const BOTTOM = [['hoje', '🏠', 'Hoje'], ['lancar', '✍️', 'Lançar'], ['verbas', '💰', 'Verbas'], ['agenda', '📅', 'Agenda'], ['mais', '☰', 'Mais']];
const TITULOS = { hoje: 'Meu dia', lancar: 'Lançar', evolucao: 'Evolução', verbas: 'Conta corrente de verbas', agenda: 'Agenda & Plano de ação', ranking: 'Ranking', notas: 'Notas de 1:1', instalar: 'Instalar o app', matriz: 'Marcas & Categorias', metas: 'Metas & Período', equipe: 'Equipe & Convites', importar: 'Importar backup' };

function render() {
  const r = (location.hash || '#hoje').slice(1).split('?')[0] || 'hoje';
  S.rota = r;
  if (r === 'mais') return modalMais();
  const menu = S.sup ? MENU_SUP : MENU_VEND;
  const so = { matriz: 1, metas: 1, equipe: 1, importar: 1 };
  const rota = !S.sup && so[r] ? 'hoje' : r;
  const titulo = rota === 'hoje' && S.sup && !S.vend ? 'Painel da equipe' : rota === 'hoje' && S.sup ? nomeDe(S.vend) : TITULOS[rota] || 'Mesa KA';
  const fila = lerFila().length;
  $('#app').innerHTML = `
  <div class="shell">
    <nav class="side">
      <div class="brand"><img src="../icons/icon-192.png" alt=""> Mesa KA</div>
      ${S.sup ? '<a href="../" class="painel-link"><span>📊</span>Abrir o Mesa KA</a>' : ''}
      ${menu.map(([k, ic, t]) => (k === 'sep' ? `<div class="sep">${t}</div>` : `<a href="#${k}" class="${k === rota ? 'on' : ''}"><span>${ic}</span>${t}</a>`)).join('')}
      <div class="sep">Conta</div>
      <a href="#" id="tema2"><span>🌓</span>Tema claro/escuro</a>
      <a href="#" id="sair2"><span>🚪</span>Sair (${esc(primeiroNome(S.me.nome))})</a>
    </nav>
    <div class="main">
      <header class="top">
        <h1>${esc(titulo)}</h1>
        <div class="ctl">
          ${fila ? `<span class="pill offline-badge" title="Lançamentos aguardando internet">⏳ ${fila} pendente(s)</span>` : ''}
          <input type="month" id="mesSel" value="${S.mes}" aria-label="Mês">
          ${S.sup ? `<select id="vendSel" aria-label="Visão"><option value="">👥 Equipe</option>${S.perfis.filter((p) => p.ativo).map((p) => `<option value="${p.id}" ${p.id === S.vend ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>` : ''}
        </div>
      </header>
      <main class="content" id="view"></main>
    </div>
    <nav class="bottom">${BOTTOM.map(([k, ic, t]) => `<a href="#${k}" class="${k === rota ? 'on' : ''}"><span class="ic">${ic}</span>${t}</a>`).join('')}</nav>
  </div>`;
  $('#mesSel').onchange = async (e) => { if (!e.target.value) return; S.mes = e.target.value; $('#view').innerHTML = skel(); await carregarMes(); render(); };
  const vs = $('#vendSel'); if (vs) vs.onchange = (e) => { S.vend = e.target.value || null; try { localStorage.setItem('mka_vend', S.vend || 'equipe'); } catch (x) {} render(); };
  $('#tema2').onclick = (e) => { e.preventDefault(); trocarTema(); };
  $('#sair2').onclick = (e) => { e.preventDefault(); sair(); };
  const v = $('#view');
  const views = { hoje: vHoje, lancar: vLancar, evolucao: vEvolucao, verbas: vVerbas, agenda: vAgenda, ranking: vRanking, notas: vNotas, instalar: vInstalar, matriz: vMatriz, metas: vMetas, equipe: vEquipe, importar: vImportar };
  (views[rota] || vHoje)(v);
  window.scrollTo(0, 0);
}
const skel = () => `<div class="grid"><div class="skel"></div><div class="skel"></div><div class="skel" style="height:220px"></div></div>`;
function trocarTema() { S.tema = S.tema === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = S.tema; try { localStorage.setItem('mesaKaTema', S.tema === 'dark' ? 'escuro' : 'claro'); } catch (e) {} render(); }
async function sair() { await sb.auth.signOut(); location.hash = ''; }
function modalMais() {
  const menu = (S.sup ? MENU_SUP : MENU_VEND).filter(([k]) => k !== 'sep' && !['hoje', 'lancar', 'verbas', 'agenda'].includes(k));
  modal(`<h3>Mais</h3><div class="sheet-links">${menu.map(([k, ic, t]) => `<a href="#${k}" data-close>${ic} ${t}</a>`).join('')}
  ${S.sup ? '<a href="../">📊 Abrir o Mesa KA (painel completo)</a>' : ''}<a href="#" id="mt">🌓 Tema claro/escuro</a><a href="#" id="ms">🚪 Sair</a></div>`, () => {
    $('#mt').onclick = (e) => { e.preventDefault(); fecharModal(); trocarTema(); };
    $('#ms').onclick = (e) => { e.preventDefault(); fecharModal(); sair(); };
  });
  history.replaceState(null, '', '#' + (S.rota === 'mais' ? 'hoje' : S.rota));
  if (!$('#view')) { S.rota = 'hoje'; render(); modalMais(); }
}
function modal(html, bind) {
  const m = $('#modal'); m.innerHTML = `<div class="box">${html}<div class="row mt"><span class="sp"></span><button class="btn g" data-close>Fechar</button></div></div>`; m.hidden = false;
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) fecharModal(); };
  bind && bind(m);
}
function fecharModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }

/* ---------- KPIs reutilizáveis ---------- */
function kpisVendedor(R) {
  const c = S.cal, P = S.periodo;
  const s = sem(R.at);
  return `
  <div class="kpis">
    <div class="kpi hero"><div class="l">Atingimento do mês</div><div class="v">${fmtP(R.at)}</div>${barra(R.at, c.ideal)}<div class="s">Ideal hoje ${fmtP(c.ideal, 0)} · ${fmtR(R.ef)} de ${fmtR(R.meta)}</div></div>
    <div class="kpi"><div class="l">Gap</div><div class="v ${!R.meta ? '' : R.gap ? 'bad' : 'ok'}">${fmtRk(R.gap)}</div><div class="s">${!R.meta ? 'sem meta cadastrada no mês' : R.gap ? 'falta para a meta' : 'meta batida 🎉'}</div></div>
    <div class="kpi"><div class="l">Meta / dia útil</div><div class="v">${fmtRk(R.metaDia)}</div><div class="s">${c.rest} dia(s) útil(eis) restante(s)</div></div>
    <div class="kpi"><div class="l">Tendência</div><div class="v ${semMeta(R.tendP, 100)}">${fmtP(R.tendP, 0)}</div><div class="s">${fmtRk(R.tend)} no ritmo atual</div></div>
    <div class="kpi"><div class="l">Status</div><div class="v"><span class="pill ${s}">${s === 'ok' ? 'No ritmo' : s === 'warn' ? 'Atenção' : s === 'bad' ? 'Abaixo do ideal' : 'Sem dados'}</span></div><div class="s">${c.dec}/${c.total} dias úteis</div></div>
  </div>
  <div class="kpis mt">
    <div class="kpi"><div class="l">Visitas</div><div class="v ${semMeta(R.visP, P.meta_pct_visitas)}">${fmtP(R.visP, 0)}</div><div class="s">${fmtN(R.L.visitas_real)} de ${fmtN(R.L.visitas_ag)} agendadas</div></div>
    <div class="kpi"><div class="l">Positivação</div><div class="v ${semMeta(R.posP, P.meta_pct_positivacao)}">${fmtP(R.posP, 0)}</div><div class="s">${fmtN(R.L.posit_real)} de ${fmtN(R.L.posit_meta)} clientes · meta ${P.meta_pct_positivacao}%</div></div>
    <div class="kpi"><div class="l">Efetivação</div><div class="v ${semMeta(R.efeP, P.meta_pct_efetivacao)}">${fmtP(R.efeP, 0)}</div><div class="s">${fmtN(R.L.efetiv_real)} efetivadas · meta ${P.meta_pct_efetivacao}%</div></div>
    <div class="kpi"><div class="l">Foco batidas</div><div class="v">${R.focoTotal ? `${R.focoBatidos}/${R.focoTotal}` : '—'}</div><div class="s">categorias foco ≥ 100%</div></div>
    <div class="kpi"><div class="l">Fora de rota · Pedidos</div><div class="v">${fmtN(R.L.fora_rota)} · ${fmtN(R.L.pedidos)}</div><div class="s">${R.ultData ? 'atualizado ' + brData(R.ultData) : 'sem lançamento no mês'}</div></div>
  </div>`;
}
function tabelaItens(linhas, unidade = 'R$', destacarPiores = 0) {
  if (!linhas.length) return `<div class="empty"><div class="ic">🗂️</div>Sem metas cadastradas para este mês.</div>`;
  const ord = [...linhas].filter((x) => x.meta > 0).sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
  const piores = new Set(ord.slice(0, destacarPiores).map((x) => x.item));
  const f = unidade === 'R$' ? fmtR : fmtN;
  return `<div class="tw"><table><thead><tr><th>Item</th><th class="r">Meta</th><th class="r">Efetivo</th><th class="r">Gap</th><th class="r">Ating.</th><th style="width:22%"></th></tr></thead><tbody>
  ${linhas.map((x) => `<tr class="${piores.has(x.item) ? 'worst' : ''}"><td>${esc(x.item)}</td><td class="r">${f(x.meta)}</td><td class="r">${f(x.ef)}</td><td class="r">${x.gap ? f(x.gap) : '✓'}</td><td class="r"><span class="pill ${sem(x.at)}">${fmtP(x.at, 0)}</span></td><td>${barra(x.at, S.cal.ideal)}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function diagnostico(R, T) {
  const P = S.periodo, out = [];
  const cmp = (nome, v, t, meta, acao) => { if (v == null) return; const abaixoMeta = meta != null && v < meta; const abaixoTime = t != null && v < t - 3; if (abaixoMeta || abaixoTime) out.push({ nome, v, t, meta, acao, grav: (meta != null ? meta - v : 0) + (t != null ? t - v : 0) }); };
  cmp('Visitas', R.visP, T?.visP, P.meta_pct_visitas, 'Disciplina de roteiro: revisar agenda da semana e cumprimento das visitas planejadas.');
  cmp('Positivação', R.posP, T?.posP, P.meta_pct_positivacao, 'Cobertura: listar clientes da carteira sem pedido no mês e atacar os 10 maiores.');
  cmp('Efetivação', R.efeP, T?.efeP, P.meta_pct_efetivacao, 'Conversão: visita sem pedido. Levar sugestão de pedido pronta (giro × estoque) e trabalhar objeções.');
  const fp = R.focoTotal ? (100 * R.focoBatidos) / R.focoTotal : null, ft = T && T.focoTotal ? (100 * T.focoBatidos) / T.focoTotal : null;
  cmp('Categorias foco batidas', fp, ft, null, 'Mix: incluir as categorias foco em todo pedido (checklist no PDV).');
  if (R.at != null && R.at < S.cal.ideal * 0.9 && !out.length) out.push({ nome: 'Ticket médio', v: R.at, acao: 'Indicadores de rotina OK, mas o R$ não acompanha: aumentar ticket (combos, categorias de maior valor, negociar volume nas redes).', grav: 1 });
  out.sort((a, b) => b.grav - a.grav);
  if (!out.length) return `<div class="alert ok">✅ Nenhum ponto crítico: indicadores na meta${T ? ' e acima da média da equipe' : ''}.</div>`;
  return out.map((o) => `<div class="li"><span class="dot bad" style="margin-top:6px"></span><div class="b"><div class="t">${esc(o.nome)}: ${fmtP(o.v, 0)}${o.meta != null ? ` <span class="muted small">(meta ${o.meta}%)</span>` : ''}${o.t != null ? ` <span class="muted small">· média equipe ${fmtP(o.t, 0)}</span>` : ''}</div><div class="m">${esc(o.acao)}</div></div></div>`).join('');
}

/* ---------- VIEW: Hoje / Painel ---------- */
function vHoje(v) {
  if (S.sup && !S.vend) return vPainel(v);
  const vid = vidAtual(); const R = resumo(vid);
  const rk = (S.ranking || []).find((x) => (S.sup ? x.nome === nomeDe(vid) : x.eu));
  const lancouHoje = R.ultData === hoje();
  const T = S.sup ? resumo(null) : null;
  v.innerHTML = `
    ${!lancouHoje && S.mes === mesAtual() ? `<div class="alert warn" style="margin-bottom:14px">⏰ ${S.sup ? 'Ainda não lançou hoje.' : 'Você ainda não lançou hoje.'} <span class="sp"></span><a class="btn sm p" href="#lancar">Lançar hoje</a></div>` : ''}
    ${kpisVendedor(R)}
    ${rk ? `<div class="card mt row"><div style="font-size:30px">🏆</div><div><div class="muted small">Posição no ranking</div><div style="font-size:22px;font-weight:800">${rk.posicao}º de ${S.ranking.length} · ${fmtP(+rk.ating)}</div></div><span class="sp"></span><a class="btn sm" href="#ranking">Ver ranking</a></div>` : ''}
    <div class="grid g2 mt">
      <div class="card"><h2>Marcas <small>meta × efetivo</small></h2>${tabelaItens(R.marcas)}</div>
      <div class="card"><h2>Diagnóstico <small>onde está perdendo</small></h2>${diagnostico(R, T)}</div>
    </div>
    <div class="card mt"><h2>Categorias foco <small>nº de clientes · em vermelho as 5 piores</small></h2>${tabelaItens(R.foco, 'n', 5)}</div>
    ${R.redes.length ? `<div class="card mt"><h2>Redes</h2>${tabelaItens(R.redes)}</div>` : ''}
    ${R.cats.length ? `<div class="card mt"><h2>Categorias <small>R$ · em vermelho as 5 piores</small></h2>${tabelaItens(R.cats, 'R$', 5)}</div>` : ''}
    <a class="btn p big mt" href="#lancar">✍️ Lançar hoje</a>`;
}
function vPainel(v) {
  const T = resumo(null); const vend = vendedoresMes(); const hj = hoje();
  const linhas = vend.map((p) => ({ p, R: resumo(p.id) }));
  const naoLancou = S.mes === mesAtual() ? linhas.filter((x) => x.R.ultData !== hj && x.p.user_id !== S.user.id) : [];
  v.innerHTML = `
    ${kpisVendedor(T)}
    ${naoLancou.length ? `<div class="card mt"><h2>⏰ Ainda não lançaram hoje <small>${naoLancou.length} de ${linhas.length}</small></h2>
      ${naoLancou.map(({ p, R }) => `<div class="li"><span class="dot bad" style="margin-top:6px"></span><div class="b"><div class="t">${esc(p.nome)}</div><div class="m">Último lançamento: ${R.ultData ? brData(R.ultData) : 'nenhum no mês'}${p.user_id ? '' : ' · ainda não criou conta'}</div></div>
      <a class="btn sm w" target="_blank" rel="noopener" href="${waLink(p.whatsapp, `Fala ${primeiroNome(p.nome)}! Ainda não vi seu lançamento de hoje no Mesa KA. Consegue atualizar até as 18h? Bora fechar o mês forte 💪`)}">WhatsApp</a></div>`).join('')}</div>` : ''}
    <div class="card mt"><h2>Equipe <small>clique para abrir o vendedor · ideal hoje ${fmtP(S.cal.ideal, 0)}</small><button class="btn sm" id="csvEq">⬇ CSV</button></h2>
      <div class="tw"><table><thead><tr><th></th><th>Vendedor</th><th class="r">Meta</th><th class="r">Efetivo</th><th class="r">Ating.</th><th class="r">Tend.</th><th class="r">Gap</th><th class="r">Meta/dia</th><th class="r">Visitas</th><th class="r">Positiv.</th><th class="r">Efetiv.</th><th class="r">Foco</th><th>Lançou</th></tr></thead><tbody>
      ${linhas.sort((a, b) => (b.R.at ?? -1) - (a.R.at ?? -1)).map(({ p, R }) => `<tr class="click" data-v="${p.id}"><td><span class="dot ${sem(R.at)}"></span></td><td><b>${esc(p.nome)}</b></td><td class="r">${fmtRk(R.meta)}</td><td class="r">${fmtRk(R.ef)}</td><td class="r"><span class="pill ${sem(R.at)}">${fmtP(R.at, 1)}</span></td><td class="r ${semMeta(R.tendP, 100)}">${fmtP(R.tendP, 0)}</td><td class="r">${fmtRk(R.gap)}</td><td class="r">${fmtRk(R.metaDia)}</td><td class="r ${semMeta(R.visP, S.periodo.meta_pct_visitas)}">${fmtP(R.visP, 0)}</td><td class="r ${semMeta(R.posP, S.periodo.meta_pct_positivacao)}">${fmtP(R.posP, 0)}</td><td class="r ${semMeta(R.efeP, S.periodo.meta_pct_efetivacao)}">${fmtP(R.efeP, 0)}</td><td class="r">${R.focoTotal ? R.focoBatidos + '/' + R.focoTotal : '—'}</td><td>${R.ultData ? brData(R.ultData).slice(0, 5) : '—'}</td></tr>`).join('')}
      </tbody></table></div>
      ${!linhas.length ? `<div class="empty"><div class="ic">👥</div>Nenhum vendedor ainda. Abra o <a href="../">Mesa KA</a> (os vendedores do painel aparecem aqui sozinhos) ou cadastre em <a href="#equipe">Equipe & Convites</a>.</div>` : ''}
    </div>
    <div class="card mt"><h2>Vendedor × Marca <small>% de atingimento</small></h2>
      <div class="tw"><table><thead><tr><th>Marca</th>${linhas.map(({ p }) => `<th class="r">${esc(primeiroNome(p.nome))}</th>`).join('')}<th class="r">Equipe</th></tr></thead><tbody>
      ${itens('marca').map((m) => `<tr><td>${esc(m)}</td>${linhas.map(({ p }) => { const x = linha('marca', m, [p.id]); return `<td class="r"><span class="pill ${sem(x.at)}" title="${fmtR(x.ef)} de ${fmtR(x.meta)}">${fmtP(x.at, 0)}</span></td>`; }).join('')}<td class="r"><b>${fmtP(linha('marca', m, T.vids).at, 0)}</b></td></tr>`).join('')}
      </tbody></table></div></div>
    <div class="grid g2 mt">
      <div class="card"><h2>Categorias foco da equipe <small>5 piores em vermelho</small></h2>${tabelaItens(T.foco, 'n', 5)}</div>
      <div class="card"><h2>Redes</h2>${T.redes.length ? tabelaItens(T.redes) : '<div class="empty">Sem metas por rede neste mês.</div>'}</div>
    </div>`;
  $$('tr[data-v]', v).forEach((tr) => (tr.onclick = () => { S.vend = tr.dataset.v; try { localStorage.setItem('mka_vend', S.vend); } catch (e) {} render(); }));
  $('#csvEq').onclick = () => csv(`equipe-${S.mes}`, [['Vendedor', 'Meta', 'Efetivo', 'Ating%', 'Tend%', 'Gap', 'Meta/dia', 'Visitas%', 'Positivação%', 'Efetivação%', 'Foco batidas', 'Último lançamento'], ...linhas.map(({ p, R }) => [p.nome, R.meta, R.ef, R.at?.toFixed(1), R.tendP?.toFixed(1), R.gap, Math.round(R.metaDia), R.visP?.toFixed(1), R.posP?.toFixed(1), R.efeP?.toFixed(1), `${R.focoBatidos}/${R.focoTotal}`, brData(R.ultData)])]);
}

/* ---------- VIEW: Lançar ---------- */
function vLancar(v) {
  const vid = vidAtual();
  if (!vid) { v.innerHTML = `<div class="card"><h2>Lançar por qual vendedor?</h2><p class="muted">Escolha o vendedor no seletor do topo (ou você mesmo) para lançar os números.</p><div class="grid">${S.perfis.filter((p) => p.ativo).map((p) => `<button class="btn" data-v="${p.id}">${esc(p.nome)}</button>`).join('')}</div></div>`; $$('[data-v]', v).forEach((b) => (b.onclick = () => { S.vend = b.dataset.v; render(); })); return; }
  const aba = S.aba.lancar || 'ind';
  const l = S.d.ultLanc.get(vid) || {};
  const dataL = S.aba.lancarData || hoje();
  const abas = [['ind', 'Indicadores'], ['marca', 'Marcas'], ['foco', 'Foco'], ['categoria', 'Categorias']];
  let corpo = '';
  if (aba === 'ind') {
    const campos = [['visitas_ag', 'Visitas agendadas'], ['visitas_real', 'Visitas realizadas'], ['posit_meta', 'Positivação — meta (clientes)'], ['posit_real', 'Positivação — realizada'], ['efetiv_real', 'Efetivação — realizada'], ['fora_rota', 'Fora de rota (efetivo)'], ['pedidos', 'Pedidos gerados']];
    corpo = `<p class="muted small">Informe o <b>acumulado do mês</b> (como está na Capa de Indicadores de hoje).</p>
      ${campos.map(([k, t]) => `<div class="inrow"><div class="nm">${t}</div><div class="stepper"><button type="button" data-st="-1" data-k="${k}">−</button><input name="${k}" inputmode="numeric" value="${l[k] ?? ''}"><button type="button" data-st="1" data-k="${k}">+</button></div></div>`).join('')}
      <div class="mt"><label class="f">Observação do dia (opcional)</label><textarea name="obs" placeholder="Ex.: ruptura de Ninho no cliente X, negociação de ponta na rede Y">${esc(l.data === dataL ? l.obs || '' : '')}</textarea></div>`;
  } else {
    const lista = itens(aba, vid);
    const un = aba === 'foco' ? 'clientes' : 'R$';
    corpo = `<p class="muted small">Informe o <b>realizado acumulado do mês</b> em ${un}. Deixe em branco o que não mudou.</p>
      ${lista.map((it) => { const m = S.d.meta.get(`${vid}|${aba}|${it}`); const u = S.d.ult.get(`${vid}|${aba}|${it}`); const at = m && m.meta ? pct(+(u?.efetivo || 0), +m.meta) : null; return `<div class="inrow"><div class="nm">${esc(it)}<small>meta ${aba === 'foco' ? fmtN(m?.meta) : fmtR(m?.meta)} · ${fmtP(at, 0)}</small></div><input data-item="${esc(it)}" inputmode="decimal" value="${fmtIn(u?.efetivo)}" placeholder="0"></div>`; }).join('')}
      ${aba === 'rede' ? `<div class="row mt"><input id="novaRede" placeholder="Adicionar rede (ex.: Rede Compras)"><button type="button" class="btn" id="addRede">Adicionar</button></div>` : ''}`;
  }
  v.innerHTML = `
    <div class="card">
      <h2>${S.sup ? 'Lançando por: ' + esc(nomeDe(vid)) : 'Lançamento'} <small><input type="date" id="dataL" value="${dataL}" max="${hoje()}" style="width:auto;min-height:32px;padding:4px 8px"></small></h2>
      <div class="tabs">${abas.map(([k, t]) => `<button data-a="${k}" class="${k === aba ? 'on' : ''}">${t}</button>`).join('')}</div>
      <form id="fl">${corpo}<div class="sticky-save"><button class="btn p big" type="submit">💾 Salvar ${abas.find((a) => a[0] === aba)[1].toLowerCase()}</button></div></form>
    </div>`;
  $$('.tabs button', v).forEach((b) => (b.onclick = () => { S.aba.lancar = b.dataset.a; vLancar(v); }));
  $('#dataL').onchange = (e) => { S.aba.lancarData = e.target.value || hoje(); };
  $$('[data-st]', v).forEach((b) => (b.onclick = () => { const i = $(`[name=${b.dataset.k}]`, v); i.value = Math.max(0, (num(i.value) || 0) + +b.dataset.st); }));
  const ar = $('#addRede'); if (ar) ar.onclick = () => { const n = $('#novaRede').value.trim(); if (!n) return; if (!S.d.metas.some((m) => m.tipo === 'rede' && m.item === n)) S.d.metas.push({ mes: S.mes, vendedor_id: vid, tipo: 'rede', item: n, meta: 0 }); vLancar(v); };
  $('#fl').onsubmit = async (ev) => {
    ev.preventDefault();
    const data = S.aba.lancarData || hoje();
    if (data.slice(0, 7) !== S.mes) return toast('A data precisa estar dentro do mês selecionado no topo.', 3500);
    const bt = $('#fl button[type=submit]'); bt.disabled = true;
    try {
      let res;
      if (aba === 'ind') {
        const f = new FormData(ev.target); const row = { mes: S.mes, data, vendedor_id: vid, obs: f.get('obs') || null, origem: 'app' };
        for (const k of ['visitas_ag', 'visitas_real', 'posit_meta', 'posit_real', 'efetiv_real', 'fora_rota', 'pedidos']) row[k] = Math.round(num(f.get(k)) || 0);
        res = await salvar('lancamentos', [row], 'data,vendedor_id');
      } else {
        const rows = $$('[data-item]', v).map((i) => ({ it: i.dataset.item, val: num(i.value) })).filter((x) => x.val != null).map((x) => ({ mes: S.mes, data, vendedor_id: vid, tipo: aba, item: x.it, efetivo: x.val, origem: 'app' }));
        if (!rows.length) { bt.disabled = false; return toast('Nada para salvar'); }
        res = await salvar('vendas', rows, 'data,vendedor_id,tipo,item');
      }
      toast(res === 'fila' ? 'Sem internet: salvo no aparelho, envio automático ao reconectar ⏳' : 'Lançado ✓', 3000);
      if (res !== 'fila') await carregarMes();
      vLancar(v);
    } catch (e) { bt.disabled = false; toast('Erro: ' + erroMsg(e), 4000); }
  };
}

/* ---------- VIEW: Evolução ---------- */
async function vEvolucao(v) {
  const vid = vidAtual();
  const vids = vid ? [vid] : vendedoresMes().map((p) => p.id);
  const R = resumo(vid);
  v.innerHTML = `<div class="card"><h2>Evolução diária ${vid ? '— ' + esc(nomeDe(vid)) : '— Equipe'} <small>realizado acumulado × ritmo ideal</small></h2><div class="chart-box"><canvas id="c1"></canvas></div></div>
    <div class="card mt"><h2>Últimos meses <small>% de atingimento no fechamento</small></h2><div class="chart-box"><canvas id="c2"></canvas></div><div id="histTab" class="mt"></div></div>`;
  // série diária
  const dias = S.cal.dias; const atual = new Map(); const porData = new Map();
  for (const x of S.d.vendas) if (x.tipo === 'marca' && vids.includes(x.vendedor_id)) { if (!porData.has(x.data)) porData.set(x.data, []); porData.get(x.data).push(x); }
  const datas = [...new Set([...dias, ...porData.keys()])].sort();
  const hj = hoje(); const real = [], ideal = [], labels = [];
  let k = 0; const totalDias = S.cal.total || dias.length || 1; const primeira = [...porData.keys()].sort()[0];
  for (const d of datas) {
    (porData.get(d) || []).forEach((x) => atual.set(x.vendedor_id + '|' + x.item, +x.efetivo));
    if (dias.includes(d)) k++;
    labels.push(brData(d).slice(0, 5));
    real.push(primeira && d >= primeira && d <= hj ? [...atual.values()].reduce((s, x) => s + x, 0) : null);
    ideal.push((R.meta * Math.min(k, totalDias)) / totalDias);
  }
  const cor = getComputedStyle(document.documentElement);
  const tx2 = cor.getPropertyValue('--tx2').trim(), line = cor.getPropertyValue('--line').trim(), pri = cor.getPropertyValue('--pri').trim();
  Chart.defaults.color = tx2; Chart.defaults.borderColor = line;
  new Chart($('#c1'), { type: 'line', data: { labels, datasets: [{ label: 'Realizado', data: real, borderColor: pri, backgroundColor: pri + '33', fill: true, tension: .25, spanGaps: true, pointRadius: 2 }, { label: 'Ideal', data: ideal, borderColor: getComputedStyle(document.documentElement).getPropertyValue('--warn').trim(), borderDash: [6, 4], pointRadius: 0 }, { label: 'Meta', data: labels.map(() => R.meta), borderColor: tx2, borderWidth: 1, pointRadius: 0 }] }, options: { maintainAspectRatio: false, interaction: { mode: 'index', intersect: false }, plugins: { tooltip: { callbacks: { label: (c) => `${c.dataset.label}: ${fmtR(c.parsed.y)}` } } }, scales: { y: { ticks: { callback: (x) => fmtRk(x) } } } } });
  // histórico
  try {
    let h = await q(sb.from('historico_mensal').select('*').order('mes'));
    h = h.filter((x) => vids.includes(x.vendedor_id));
    const pm = new Map();
    for (const x of h) { const o = pm.get(x.mes) || { meta: 0, ef: 0 }; o.meta += +x.meta; o.ef += +x.efetivo; pm.set(x.mes, o); }
    if (R.meta) pm.set(S.mes, { meta: R.meta, ef: R.ef, atual: S.mes === mesAtual() });
    const meses = [...pm.keys()].sort().slice(-12);
    new Chart($('#c2'), { type: 'bar', data: { labels: meses.map((m) => nomeMes(m) + (pm.get(m).atual ? ' (atual)' : '')), datasets: [{ label: 'Atingimento %', data: meses.map((m) => pct(pm.get(m).ef, pm.get(m).meta)), backgroundColor: meses.map((m) => { const a = pct(pm.get(m).ef, pm.get(m).meta); const c = getComputedStyle(document.documentElement); return (a >= 100 ? c.getPropertyValue('--ok') : a >= 90 ? c.getPropertyValue('--warn') : c.getPropertyValue('--bad')).trim(); }), borderRadius: 8 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => fmtP(c.parsed.y) } } }, scales: { y: { beginAtZero: true, ticks: { callback: (x) => x + '%' } } } } });
    $('#histTab').innerHTML = `<div class="tw"><table><thead><tr><th>Mês</th><th class="r">Meta</th><th class="r">Efetivo</th><th class="r">Ating.</th></tr></thead><tbody>${meses.map((m) => { const o = pm.get(m); return `<tr><td>${nomeMes(m)}${o.atual ? ' (parcial)' : ''}</td><td class="r">${fmtR(o.meta)}</td><td class="r">${fmtR(o.ef)}</td><td class="r"><span class="pill ${semMeta(pct(o.ef, o.meta), 100)}">${fmtP(pct(o.ef, o.meta))}</span></td></tr>`; }).join('')}</tbody></table></div>
      ${S.sup ? `<div class="row mt"><span class="muted small">No fim do mês, grave o fechamento para alimentar este histórico.</span><span class="sp"></span><button class="btn sm" id="fechar">🔒 Fechar mês ${nomeMes(S.mes)}</button></div>` : ''}`;
    const fb = $('#fechar'); if (fb) fb.onclick = fecharMes;
  } catch (e) { $('#histTab').textContent = erroMsg(e); }
}
async function fecharMes() {
  if (!confirm(`Gravar o fechamento de ${nomeMes(S.mes)} no histórico? (pode refazer depois)`)) return;
  const rows = vendedoresMes().map((p) => { const R = resumo(p.id); return { mes: S.mes, vendedor_id: p.id, meta: R.meta, efetivo: R.ef }; }).filter((r) => r.meta > 0);
  try { await emLotes('historico_mensal', rows, 'mes,vendedor_id'); toast('Fechamento gravado ✓'); render(); } catch (e) { toast(erroMsg(e), 4000); }
}

/* ---------- VIEW: Ranking ---------- */
function vRanking(v) {
  const r = S.ranking || [];
  const med = ['🥇', '🥈', '🥉'];
  v.innerHTML = `<div class="card"><h2>Ranking de ${nomeMes(S.mes)} <small>% de atingimento em marcas · ideal hoje ${fmtP(S.cal.ideal, 0)}</small></h2>
    ${r.length ? r.map((x) => `<div class="rank ${x.eu ? 'me' : ''}"><div class="pos">${med[x.posicao - 1] || x.posicao + 'º'}</div><div style="flex:1"><b>${esc(x.nome)}</b>${x.eu ? ' <span class="pill n">você</span>' : ''}${barra(+x.ating, S.cal.ideal)}</div><div style="font-size:20px;font-weight:800" class="${sem(+x.ating)}">${fmtP(+x.ating)}</div></div>`).join('') : '<div class="empty"><div class="ic">🏆</div>O ranking aparece quando houver metas e lançamentos no mês.</div>'}
    <p class="muted small mt">${S.sup ? 'Os vendedores veem apenas nome, posição e %, nunca os valores em R$ nem a comissão dos colegas.' : 'Você vê só posição e % dos colegas. Os valores em R$ de cada um são privados.'}</p></div>`;
}

/* ---------- VIEW: Verbas ---------- */
async function vVerbas(v) {
  v.innerHTML = skel();
  let lista;
  try { lista = await todos(() => sb.from('verbas').select('*').order('data', { ascending: false }).order('id', { ascending: false })); } catch (e) { v.innerHTML = `<div class="alert bad">${esc(erroMsg(e))}</div>`; return; }
  const F = (S.aba.vf ||= { status: '', busca: '', forn: '', cat: '' });
  const vid = vidAtual();
  let L = lista.filter((x) => (!vid || x.vendedor_id === vid) && (!F.status || x.status === F.status) && (!F.forn || x.fornecedor === F.forn) && (!F.cat || x.categoria === F.cat) && (!F.busca || norm(x.cliente_rede + ' ' + x.historico + ' ' + x.referencia).includes(norm(F.busca))));
  const sinal = (x) => (x.tipo === 'credito' ? 1 : -1) * +x.valor;
  const saldo = L.reduce((s, x) => s + sinal(x), 0);
  const cred = L.filter((x) => x.tipo === 'credito').reduce((s, x) => s + +x.valor, 0), deb = L.filter((x) => x.tipo === 'debito').reduce((s, x) => s + +x.valor, 0);
  const pend = L.filter((x) => x.status !== 'Conciliado');
  const limite = 30 * 864e5; const velhas = pend.filter((x) => Date.now() - new Date(x.data + 'T12:00').getTime() > limite);
  const porRede = new Map(); for (const x of L) { const o = porRede.get(x.cliente_rede) || { s: 0, p: 0, n: 0 }; o.s += sinal(x); if (x.status !== 'Conciliado') o.p += +x.valor; o.n++; porRede.set(x.cliente_rede, o); }
  const lim = +S.periodo.limite_verba || 5000;
  const fornecedores = [...new Set(lista.map((x) => x.fornecedor))].sort();
  v.innerHTML = `
    ${saldo < 0 ? `<div class="alert bad">⚠️ Saldo negativo de ${fmtR(saldo)}: há mais débito que crédito na conta corrente${vid ? '' : ' da equipe'}.</div>` : saldo < lim && L.length ? `<div class="alert warn">⚠️ Saldo abaixo do limite de alerta (${fmtR(lim)}).</div>` : ''}
    ${velhas.length ? `<div class="alert bad mt">📎 ${velhas.length} verba(s) sem conciliação há mais de 30 dias (${fmtR(velhas.reduce((s, x) => s + +x.valor, 0))}). Cobre a comprovação.</div>` : ''}
    <div class="kpis ${saldo < lim || velhas.length ? 'mt' : ''}">
      <div class="kpi"><div class="l">Saldo</div><div class="v ${saldo < 0 ? 'bad' : saldo < lim ? 'warn' : 'ok'}">${fmtR(saldo)}</div><div class="s">${L.length} lançamento(s)</div></div>
      <div class="kpi"><div class="l">Créditos</div><div class="v">${fmtR(cred)}</div></div>
      <div class="kpi"><div class="l">Débitos</div><div class="v">${fmtR(deb)}</div></div>
      <div class="kpi"><div class="l">Pendente de conciliação</div><div class="v warn">${fmtR(pend.reduce((s, x) => s + +x.valor, 0))}</div><div class="s">${pend.length} item(ns)</div></div>
    </div>
    <div class="card mt"><div class="fg">
      <div><label class="f">Buscar</label><input id="fb" value="${esc(F.busca)}" placeholder="Rede, histórico, referência"></div>
      <div><label class="f">Status</label><select id="fs"><option value="">Todos</option>${VERBA_STATUS.map((s) => `<option ${s === F.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div><label class="f">Fornecedor</label><select id="ff"><option value="">Todos</option>${fornecedores.map((s) => `<option ${s === F.forn ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
      <div><label class="f">Categoria</label><select id="fc"><option value="">Todas</option>${VERBA_CATS.map((s) => `<option ${s === F.cat ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    </div><div class="row mt"><button class="btn p" id="nova">＋ Nova verba</button><span class="sp"></span><button class="btn sm" id="csvV">⬇ CSV</button></div></div>
    <div class="grid g2 mt">
      <div class="card"><h2>Lançamentos</h2>${L.length ? L.map((x) => `<div class="li" data-id="${x.id}" style="cursor:pointer"><div class="b"><div class="t">${esc(x.cliente_rede)} · ${esc(x.historico || x.categoria)}</div><div class="m">${brData(x.data)} · ${esc(x.fornecedor)} · ${esc(x.categoria)}${x.referencia ? ' · ref ' + esc(x.referencia) : ''}${!vid && S.sup ? ' · ' + esc(nomeDe(x.vendedor_id)) : ''}${x.comprovante_path ? ' · 📎' : ''}</div></div><div style="text-align:right"><div class="num ${x.tipo === 'credito' ? 'ok' : 'bad'}" style="font-weight:800">${x.tipo === 'credito' ? '+' : '−'}${fmtR(x.valor)}</div><span class="pill ${x.status === 'Conciliado' ? 'ok' : x.status === 'Em análise' ? 'warn' : 'bad'}">${esc(x.status)}</span></div></div>`).join('') : '<div class="empty"><div class="ic">💰</div>Nenhuma verba lançada.</div>'}</div>
      <div class="card"><h2>Saldo por rede</h2><div class="tw"><table><thead><tr><th>Rede</th><th class="r">Saldo</th><th class="r">Pendente</th></tr></thead><tbody>${[...porRede].sort((a, b) => a[1].s - b[1].s).map(([r, o]) => `<tr><td>${esc(r)}</td><td class="r ${o.s < 0 ? 'bad' : ''}">${fmtR(o.s)}</td><td class="r">${o.p ? fmtR(o.p) : '—'}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">—</td></tr>'}</tbody></table></div>
      ${porRede.size ? `<p class="small muted mt">Concentração: a maior rede responde por ${fmtP(pct(Math.max(...[...porRede.values()].map((o) => Math.abs(o.s))), [...porRede.values()].reduce((s, o) => s + Math.abs(o.s), 0) || 1), 0)} do saldo movimentado.</p>` : ''}</div>
    </div>`;
  const re = () => vVerbas(v);
  $('#fb').onchange = (e) => { F.busca = e.target.value; re(); };
  $('#fs').onchange = (e) => { F.status = e.target.value; re(); };
  $('#ff').onchange = (e) => { F.forn = e.target.value; re(); };
  $('#fc').onchange = (e) => { F.cat = e.target.value; re(); };
  $('#nova').onclick = () => formVerba(null, lista, re);
  $$('.li[data-id]', v).forEach((el) => (el.onclick = () => formVerba(lista.find((x) => x.id == el.dataset.id), lista, re)));
  $('#csvV').onclick = () => csv('verbas', [['Data', 'Vendedor', 'Fornecedor', 'Rede', 'Referência', 'Histórico', 'Tipo', 'Valor', 'Categoria', 'Status', 'Obs'], ...L.map((x) => [brData(x.data), nomeDe(x.vendedor_id), x.fornecedor, x.cliente_rede, x.referencia, x.historico, x.tipo, +x.valor, x.categoria, x.status, x.obs])]);
}
function formVerba(x, lista, depois) {
  const vid = vidAtual() || S.me.id;
  const redes = [...new Set(lista.map((y) => y.cliente_rede))].sort();
  x = x || { fornecedor: 'NESTLÉ', tipo: 'debito', categoria: 'Rebaixa', status: 'Pendente', data: hoje(), vendedor_id: vid };
  modal(`<h3>${x.id ? 'Editar verba' : 'Nova verba'}</h3><form id="fv" class="grid">
    ${S.sup ? `<div><label class="f">Vendedor</label><select name="vendedor_id">${S.perfis.map((p) => `<option value="${p.id}" ${p.id === x.vendedor_id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div>` : ''}
    <div class="fg"><div><label class="f">Tipo</label><select name="tipo"><option value="debito" ${x.tipo === 'debito' ? 'selected' : ''}>Débito (investimento)</option><option value="credito" ${x.tipo === 'credito' ? 'selected' : ''}>Crédito (verba recebida)</option></select></div>
    <div><label class="f">Valor (R$)</label><input name="valor" inputmode="decimal" required value="${fmtIn(x.valor)}"></div></div>
    <div><label class="f">Cliente / rede</label><input name="cliente_rede" list="dlr" required value="${esc(x.cliente_rede || '')}"><datalist id="dlr">${redes.map((r) => `<option value="${esc(r)}">`).join('')}</datalist></div>
    <div class="fg"><div><label class="f">Fornecedor</label><input name="fornecedor" list="dlf" value="${esc(x.fornecedor)}"><datalist id="dlf"><option value="NESTLÉ"><option value="GAROTO"><option value="PURINA"></datalist></div>
    <div><label class="f">Categoria</label><select name="categoria">${VERBA_CATS.map((c) => `<option ${c === x.categoria ? 'selected' : ''}>${c}</option>`).join('')}</select></div></div>
    <div class="fg"><div><label class="f">Data</label><input type="date" name="data" value="${x.data}"></div><div><label class="f">Referência</label><input name="referencia" placeholder="mm/aaaa" value="${esc(x.referencia || '')}"></div></div>
    <div><label class="f">Histórico</label><input name="historico" placeholder="Ex.: REBAIXA LINHA CHOCOLATES" value="${esc(x.historico || '')}"></div>
    <div><label class="f">Status</label><select name="status">${VERBA_STATUS.map((c) => `<option ${c === x.status ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    <div><label class="f">Observação</label><textarea name="obs">${esc(x.obs || '')}</textarea></div>
    <div><label class="f">Comprovante (foto ou PDF)</label><input type="file" name="arq" accept="image/*,application/pdf">${x.comprovante_path ? `<button type="button" class="btn sm mt" id="verC">📎 Ver comprovante atual</button>` : ''}</div>
    <div class="row"><button class="btn p" type="submit">Salvar</button>${x.id ? `<button class="btn d" type="button" id="delV">Excluir</button>` : ''}</div>
  </form>`, () => {
    const vc = $('#verC'); if (vc) vc.onclick = async () => { try { const d = await q(sb.storage.from('comprovantes').createSignedUrl(x.comprovante_path, 300)); window.open(d.signedUrl, '_blank'); } catch (e) { toast(erroMsg(e)); } };
    const dv = $('#delV'); if (dv) dv.onclick = async () => { if (!confirm('Excluir esta verba?')) return; try { await q(sb.from('verbas').delete().eq('id', x.id)); fecharModal(); toast('Excluída'); depois(); } catch (e) { toast(erroMsg(e)); } };
    $('#fv').onsubmit = async (ev) => {
      ev.preventDefault(); const f = new FormData(ev.target); const bt = $('#fv button[type=submit]'); bt.disabled = true;
      const row = { vendedor_id: f.get('vendedor_id') || x.vendedor_id || vid, tipo: f.get('tipo'), valor: num(f.get('valor')), cliente_rede: f.get('cliente_rede').trim(), fornecedor: (f.get('fornecedor') || 'NESTLÉ').trim().toUpperCase(), categoria: f.get('categoria'), data: f.get('data') || hoje(), referencia: f.get('referencia') || null, historico: f.get('historico') || null, status: f.get('status'), obs: f.get('obs') || null };
      if (row.valor == null) { bt.disabled = false; return toast('Valor inválido'); }
      try {
        const arq = f.get('arq');
        if (arq && arq.size) { const path = `${row.vendedor_id}/${Date.now()}-${arq.name.replace(/[^\w.-]+/g, '_')}`; const { error } = await sb.storage.from('comprovantes').upload(path, arq, { upsert: false }); if (error) throw error; row.comprovante_path = path; }
        if (x.id) await q(sb.from('verbas').update(row).eq('id', x.id)); else await q(sb.from('verbas').insert(row));
        fecharModal(); toast('Verba salva ✓'); depois();
      } catch (e) { bt.disabled = false; toast(erroMsg(e), 4000); }
    };
  });
}

/* ---------- VIEW: Agenda & Plano ---------- */
async function vAgenda(v) {
  v.innerHTML = skel();
  const vid = vidAtual();
  let ag, pl;
  try {
    const desde = iso(new Date(Date.now() - 14 * 864e5));
    let qa = sb.from('agenda').select('*').gte('data', desde).order('data').order('hora_ini'); if (vid) qa = qa.eq('vendedor_id', vid);
    let qp = sb.from('plano_acao').select('*').order('prazo', { nullsFirst: false }); if (vid) qp = qp.eq('vendedor_id', vid);
    [ag, pl] = await Promise.all([q(qa), q(qp)]);
  } catch (e) { v.innerHTML = `<div class="alert bad">${esc(erroMsg(e))}</div>`; return; }
  const hj = hoje();
  const grupos = new Map(); for (const a of ag) { if (!grupos.has(a.data)) grupos.set(a.data, []); grupos.get(a.data).push(a); }
  const dia = (d) => { const dt = new Date(d + 'T12:00'); const ws = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][dt.getDay()]; return (d === hj ? 'Hoje · ' : '') + ws + ', ' + brData(d); };
  v.innerHTML = `<div class="grid g2">
    <div class="card"><h2>📅 Agenda <button class="btn sm p" id="na">＋ Compromisso</button></h2>
      ${grupos.size ? [...grupos].map(([d, it]) => `<div class="muted small mt" style="font-weight:800;${d < hj ? 'opacity:.6' : ''}">${dia(d)}</div>${it.map((a) => `<div class="li ${a.feito ? 'done' : ''}"><input type="checkbox" class="chk" data-ag="${a.id}" ${a.feito ? 'checked' : ''}><div class="b" data-ed="${a.id}" style="cursor:pointer"><div class="t">${'❗'.repeat(Math.max(0, a.prio - 1))} ${esc(a.titulo)}</div><div class="m">${a.hora_ini ? esc(a.hora_ini) + (a.hora_fim ? '–' + esc(a.hora_fim) : '') + ' · ' : ''}${esc(a.tipo || '')}${a.rede ? ' · ' + esc(a.rede) : ''}${a.local ? ' · ' + esc(a.local) : ''}${!vid ? ' · ' + esc(nomeDe(a.vendedor_id)) : ''}</div>${a.fazer ? `<div class="m">→ ${esc(a.fazer)}</div>` : ''}</div></div>`).join('')}`).join('') : '<div class="empty"><div class="ic">📅</div>Nada agendado. Toque em ＋ Compromisso.</div>'}
    </div>
    <div class="card"><h2>✅ Plano de ação <button class="btn sm p" id="np">＋ Ação</button></h2>
      ${pl.length ? pl.map((p) => `<div class="li ${p.status === 'Concluído' ? 'done' : ''}"><div class="b" data-pe="${p.id}" style="cursor:pointer"><div class="t">${esc(p.texto)}</div><div class="m">${p.responsavel ? '👤 ' + esc(p.responsavel) + ' · ' : ''}${p.prazo ? '⏱ ' + brData(p.prazo) : 'sem prazo'}${p.prazo && p.prazo < hj && p.status !== 'Concluído' ? ' · <b class="bad">atrasada</b>' : ''}${!vid ? ' · ' + esc(nomeDe(p.vendedor_id)) : ''}</div></div><select data-ps="${p.id}" style="width:auto">${['Pendente', 'Em andamento', 'Concluído'].map((s) => `<option ${s === p.status ? 'selected' : ''}>${s}</option>`).join('')}</select></div>`).join('') : '<div class="empty"><div class="ic">✅</div>Sem ações. Registre O QUÊ, QUEM e QUANDO.</div>'}
    </div></div>`;
  const re = () => vAgenda(v);
  $$('[data-ag]', v).forEach((c) => (c.onchange = async () => { try { await q(sb.from('agenda').update({ feito: c.checked }).eq('id', c.dataset.ag)); re(); } catch (e) { toast(erroMsg(e)); } }));
  $$('[data-ps]', v).forEach((c) => (c.onchange = async () => { try { await q(sb.from('plano_acao').update({ status: c.value }).eq('id', c.dataset.ps)); re(); } catch (e) { toast(erroMsg(e)); } }));
  $('#na').onclick = () => formAgenda(null, re);
  $$('[data-ed]', v).forEach((b) => (b.onclick = () => formAgenda(ag.find((a) => a.id == b.dataset.ed), re)));
  $('#np').onclick = () => formPlano(null, re);
  $$('[data-pe]', v).forEach((b) => (b.onclick = () => formPlano(pl.find((a) => a.id == b.dataset.pe), re)));
}
const selVend = (atual) => (S.sup ? `<div><label class="f">Vendedor</label><select name="vendedor_id">${S.perfis.filter((p) => p.ativo).map((p) => `<option value="${p.id}" ${p.id === atual ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></div>` : '');
function formAgenda(a, depois) {
  a = a || { data: hoje(), tipo: 'Visita', prio: 2, vendedor_id: vidAtual() || S.me.id };
  modal(`<h3>${a.id ? 'Editar' : 'Novo'} compromisso</h3><form id="fa2" class="grid">${selVend(a.vendedor_id)}
    <div><label class="f">Título</label><input name="titulo" required value="${esc(a.titulo || '')}" placeholder="Ex.: Negociação ponta de gôndola"></div>
    <div class="fg"><div><label class="f">Data</label><input type="date" name="data" value="${a.data}"></div><div><label class="f">Início</label><input type="time" name="hora_ini" value="${esc(a.hora_ini || '')}"></div><div><label class="f">Fim</label><input type="time" name="hora_fim" value="${esc(a.hora_fim || '')}"></div></div>
    <div class="fg"><div><label class="f">Tipo</label><select name="tipo">${AG_TIPOS.map((t) => `<option ${t === a.tipo ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div><label class="f">Prioridade</label><select name="prio">${[[1, 'Baixa'], [2, 'Média'], [3, 'Alta']].map(([n, t]) => `<option value="${n}" ${n == a.prio ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="fg"><div><label class="f">Rede / cliente</label><input name="rede" value="${esc(a.rede || '')}"></div><div><label class="f">Local</label><input name="local" value="${esc(a.local || '')}"></div></div>
    <div><label class="f">O que fazer</label><textarea name="fazer">${esc(a.fazer || '')}</textarea></div>
    <div class="row"><button class="btn p" type="submit">Salvar</button>${a.id ? '<button class="btn d" type="button" id="delA">Excluir</button>' : ''}</div></form>`, () => {
    const d = $('#delA'); if (d) d.onclick = async () => { try { await q(sb.from('agenda').delete().eq('id', a.id)); fecharModal(); depois(); } catch (e) { toast(erroMsg(e)); } };
    $('#fa2').onsubmit = async (ev) => {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      const row = { vendedor_id: f.vendedor_id || a.vendedor_id, titulo: f.titulo, data: f.data || hoje(), hora_ini: f.hora_ini || null, hora_fim: f.hora_fim || null, tipo: f.tipo, prio: +f.prio, rede: f.rede || null, local: f.local || null, fazer: f.fazer || null };
      try { if (a.id) await q(sb.from('agenda').update(row).eq('id', a.id)); else await q(sb.from('agenda').insert(row)); fecharModal(); toast('Salvo ✓'); depois(); } catch (e) { toast(erroMsg(e), 4000); }
    };
  });
}
function formPlano(p, depois) {
  p = p || { status: 'Pendente', vendedor_id: vidAtual() || S.me.id };
  modal(`<h3>${p.id ? 'Editar' : 'Nova'} ação</h3><form id="fp" class="grid">${selVend(p.vendedor_id)}
    <div><label class="f">O QUÊ</label><textarea name="texto" required>${esc(p.texto || '')}</textarea></div>
    <div class="fg"><div><label class="f">QUEM</label><input name="responsavel" value="${esc(p.responsavel || '')}"></div><div><label class="f">QUANDO</label><input type="date" name="prazo" value="${p.prazo || ''}"></div></div>
    <div class="row"><button class="btn p" type="submit">Salvar</button>${p.id ? '<button class="btn d" type="button" id="delP">Excluir</button>' : ''}</div></form>`, () => {
    const d = $('#delP'); if (d) d.onclick = async () => { try { await q(sb.from('plano_acao').delete().eq('id', p.id)); fecharModal(); depois(); } catch (e) { toast(erroMsg(e)); } };
    $('#fp').onsubmit = async (ev) => {
      ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
      const row = { vendedor_id: f.vendedor_id || p.vendedor_id, texto: f.texto, responsavel: f.responsavel || null, prazo: f.prazo || null };
      try { if (p.id) await q(sb.from('plano_acao').update(row).eq('id', p.id)); else await q(sb.from('plano_acao').insert({ ...row, status: 'Pendente' })); fecharModal(); toast('Salvo ✓'); depois(); } catch (e) { toast(erroMsg(e), 4000); }
    };
  });
}

/* ---------- VIEW: Notas 1:1 ---------- */
async function vNotas(v) {
  const vid = vidAtual();
  v.innerHTML = skel();
  let ns;
  try { let qq = sb.from('notas_1a1').select('*').order('data', { ascending: false }).order('id', { ascending: false }); if (vid) qq = qq.eq('vendedor_id', vid); ns = await q(qq); } catch (e) { v.innerHTML = `<div class="alert bad">${esc(erroMsg(e))}</div>`; return; }
  v.innerHTML = `
    ${S.sup ? `<div class="card"><h2>Nova nota de 1:1</h2><form id="fn" class="grid">${selVend(vid || S.perfis.find((p) => p.ativo)?.id)}
      <div><label class="f">Conversa / feedback</label><textarea name="texto" required placeholder="Fatos e números, o que está bom, o que precisa mudar"></textarea></div>
      <div><label class="f">Compromissos (o quê, quando)</label><textarea name="compromissos" placeholder="Ex.: positivar 8 clientes inativos até sexta"></textarea></div>
      <button class="btn p" type="submit">Salvar nota</button></form></div>` : ''}
    <div class="card ${S.sup ? 'mt' : ''}"><h2>Histórico</h2>
      ${ns.length ? ns.map((n) => `<div class="li"><div class="b"><div class="m">${brData(n.data)}${!vid ? ' · <b>' + esc(nomeDe(n.vendedor_id)) + '</b>' : ''}</div><div style="white-space:pre-wrap">${esc(n.texto)}</div>${n.compromissos ? `<div class="alert n mt" style="white-space:pre-wrap">🎯 ${esc(n.compromissos)}</div>` : ''}
        ${S.sup ? (n.resposta ? `<div class="mt small"><b>Resposta:</b> ${esc(n.resposta)}</div>` : '') : `<div class="mt"><label class="f">Sua resposta / comentário</label><textarea data-r="${n.id}">${esc(n.resposta || '')}</textarea><button class="btn sm mt" data-rs="${n.id}">Enviar resposta</button></div>`}
        ${S.sup ? `<button class="btn sm d g mt" data-del="${n.id}">Excluir</button>` : ''}</div></div>`).join('') : '<div class="empty"><div class="ic">💬</div>Nenhuma nota de 1:1 ainda.</div>'}
    </div>`;
  const re = () => vNotas(v);
  const fn = $('#fn'); if (fn) fn.onsubmit = async (ev) => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); try { await q(sb.from('notas_1a1').insert({ vendedor_id: f.vendedor_id, texto: f.texto, compromissos: f.compromissos || null })); toast('Nota salva ✓'); re(); } catch (e) { toast(erroMsg(e)); } };
  $$('[data-rs]', v).forEach((b) => (b.onclick = async () => { try { await q(sb.from('notas_1a1').update({ resposta: $(`[data-r="${b.dataset.rs}"]`).value }).eq('id', b.dataset.rs)); toast('Resposta enviada ✓'); } catch (e) { toast(erroMsg(e)); } }));
  $$('[data-del]', v).forEach((b) => (b.onclick = async () => { if (!confirm('Excluir a nota?')) return; try { await q(sb.from('notas_1a1').delete().eq('id', b.dataset.del)); re(); } catch (e) { toast(erroMsg(e)); } }));
}

/* ---------- VIEW: Matriz (supervisor) ---------- */
function vMatriz(v) {
  const tipo = S.aba.mt || 'categoria';
  const vend = vendedoresMes();
  const lista = itens(tipo).map((it) => ({ it, cols: vend.map((p) => linha(tipo, it, [p.id])), tot: linha(tipo, it, vend.map((p) => p.id)) })).filter((x) => x.tot.meta > 0 || x.tot.ef > 0);
  const ord = S.aba.mto || 'at';
  lista.sort((a, b) => (ord === 'at' ? (a.tot.at ?? 999) - (b.tot.at ?? 999) : ord === 'gap' ? b.tot.gap - a.tot.gap : a.it.localeCompare(b.it)));
  const piores = new Set([...lista].filter((x) => x.tot.meta > 0).sort((a, b) => (a.tot.at ?? 0) - (b.tot.at ?? 0)).slice(0, 5).map((x) => x.it));
  const f = tipo === 'foco' ? fmtN : fmtRk;
  v.innerHTML = `<div class="card"><div class="tabs">${Object.entries(TIPOS).map(([k, t]) => `<button data-t="${k}" class="${k === tipo ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="row"><label class="small muted">Ordenar:</label><select id="ord" style="width:auto"><option value="at" ${ord === 'at' ? 'selected' : ''}>Pior atingimento</option><option value="gap" ${ord === 'gap' ? 'selected' : ''}>Maior gap</option><option value="nome" ${ord === 'nome' ? 'selected' : ''}>Nome</option></select><span class="sp"></span><span class="small muted">Em vermelho: 5 piores · ideal hoje ${fmtP(S.cal.ideal, 0)}</span><button class="btn sm" id="csvM">⬇ CSV</button></div>
    <div class="tw tall mt"><table><thead><tr><th>Item</th>${vend.map((p) => `<th class="r">${esc(primeiroNome(p.nome))}</th>`).join('')}<th class="r">Meta</th><th class="r">Efetivo</th><th class="r">Gap</th><th class="r">Equipe</th></tr></thead><tbody>
    ${lista.map((x) => `<tr class="${piores.has(x.it) ? 'worst' : ''}"><td><b>${esc(x.it)}</b></td>${x.cols.map((c) => `<td class="r" title="${f(c.ef)} de ${f(c.meta)}">${c.meta ? `<span class="pill ${sem(c.at)}">${fmtP(c.at, 0)}</span>` : '<span class="muted">—</span>'}</td>`).join('')}<td class="r">${f(x.tot.meta)}</td><td class="r">${f(x.tot.ef)}</td><td class="r">${x.tot.gap ? f(x.tot.gap) : '✓'}</td><td class="r"><b class="${sem(x.tot.at)}">${fmtP(x.tot.at, 0)}</b></td></tr>`).join('')}
    </tbody></table></div>${!lista.length ? '<div class="empty">Sem metas deste tipo no mês.</div>' : ''}</div>`;
  $$('[data-t]', v).forEach((b) => (b.onclick = () => { S.aba.mt = b.dataset.t; vMatriz(v); }));
  $('#ord').onchange = (e) => { S.aba.mto = e.target.value; vMatriz(v); };
  $('#csvM').onclick = () => csv(`${tipo}-${S.mes}`, [['Item', ...vend.flatMap((p) => [p.nome + ' meta', p.nome + ' efetivo']), 'Meta', 'Efetivo', 'Ating%'], ...lista.map((x) => [x.it, ...x.cols.flatMap((c) => [c.meta, c.ef]), x.tot.meta, x.tot.ef, x.tot.at?.toFixed(1)])]);
}

/* ---------- VIEW: Metas & Período (supervisor) ---------- */
function vMetas(v) {
  const P = S.periodo; const cal = calendario({ ...P, dias_uteis: null });
  const tipo = S.aba.mm || 'marca';
  const vend = S.perfis.filter((p) => p.ativo);
  const lista = itens(tipo);
  const extra = (S.aba.mmExtra ||= {}); (extra[tipo] || []).forEach((x) => { if (!lista.includes(x)) lista.push(x); });
  v.innerHTML = `
  <div class="card"><h2>Período de ${nomeMes(S.mes)}</h2><form id="fper"><div class="fg">
    <div><label class="f">Início</label><input type="date" name="inicio" value="${P.inicio}"></div>
    <div><label class="f">Fim</label><input type="date" name="fim" value="${P.fim}"></div>
    <div><label class="f">Dias úteis (vazio = automático: ${cal.total})</label><input name="dias_uteis" inputmode="numeric" value="${P.dias_uteis ?? ''}"></div>
    <div><label class="f">Feriados (dd/mm, separados por vírgula)</label><input name="feriados" value="${(P.feriados || []).map((d) => brData(d).slice(0, 5)).join(', ')}"></div>
    <div><label class="f">Meta % visitas</label><input name="meta_pct_visitas" inputmode="numeric" value="${P.meta_pct_visitas}"></div>
    <div><label class="f">Meta % positivação</label><input name="meta_pct_positivacao" inputmode="numeric" value="${P.meta_pct_positivacao}"></div>
    <div><label class="f">Meta % efetivação</label><input name="meta_pct_efetivacao" inputmode="numeric" value="${P.meta_pct_efetivacao}"></div>
    <div><label class="f">Alerta de saldo de verba (R$)</label><input name="limite_verba" inputmode="decimal" value="${fmtIn(P.limite_verba)}"></div>
  </div><button class="btn p mt" type="submit">Salvar período</button></form></div>
  <div class="card mt"><h2>Metas de ${nomeMes(S.mes)} <small>cole direto do Excel: clique numa célula e Ctrl/Cmd+V</small></h2>
    <div class="tabs">${Object.entries(TIPOS).map(([k, t]) => `<button data-t="${k}" class="${k === tipo ? 'on' : ''}">${t}</button>`).join('')}</div>
    ${!vend.length ? '<div class="empty">Cadastre a equipe primeiro em <a href="#equipe">Equipe & Convites</a>.</div>' : `
    <div class="tw tall"><table class="matrix"><thead><tr><th>Item</th>${vend.map((p) => `<th class="r">${esc(p.nome)}</th>`).join('')}</tr></thead><tbody>
    ${lista.map((it, r) => `<tr><td><b>${esc(it)}</b></td>${vend.map((p, c) => `<td><input data-r="${r}" data-c="${c}" inputmode="decimal" value="${fmtIn(S.d.meta.get(`${p.id}|${tipo}|${it}`)?.meta)}"></td>`).join('')}</tr>`).join('')}
    </tbody></table></div>
    <div class="row mt"><input id="novoItem" placeholder="Adicionar item (ex.: nova rede ou categoria)" style="max-width:320px"><button class="btn" id="addIt">Adicionar</button><span class="sp"></span><button class="btn p" id="salvM">💾 Salvar metas</button></div>`}
  </div>`;
  $$('[data-t]', v).forEach((b) => (b.onclick = () => { S.aba.mm = b.dataset.t; vMetas(v); }));
  $('#fper').onsubmit = async (ev) => {
    ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); const ano = S.mes.slice(0, 4);
    const fer = (f.feriados || '').split(/[,;\s]+/).filter(Boolean).map((s) => { const m = s.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/); return m ? `${m[3] || ano}-${pad(m[2])}-${pad(m[1])}` : null; }).filter(Boolean);
    const row = { mes: S.mes, inicio: f.inicio, fim: f.fim, dias_uteis: num(f.dias_uteis) || null, feriados: fer, meta_pct_visitas: num(f.meta_pct_visitas) ?? 70, meta_pct_positivacao: num(f.meta_pct_positivacao) ?? 70, meta_pct_efetivacao: num(f.meta_pct_efetivacao) ?? 95, limite_verba: num(f.limite_verba) ?? 5000 };
    try { await q(sb.from('periodos').upsert(row)); await carregarMes(); toast('Período salvo ✓'); vMetas(v); } catch (e) { toast(erroMsg(e), 4000); }
  };
  if (!vend.length) return;
  $('#addIt').onclick = () => { const n = $('#novoItem').value.trim(); if (!n) return; (extra[tipo] ||= []).push(n); vMetas(v); };
  v.onpaste = (e) => {
    const alvo = e.target.closest('input[data-r]'); if (!alvo) return;
    const txt = e.clipboardData.getData('text'); if (!/[\t\n]/.test(txt)) return;
    e.preventDefault();
    const r0 = +alvo.dataset.r, c0 = +alvo.dataset.c;
    txt.replace(/\r/g, '').split('\n').filter((l, i, a) => l !== '' || i < a.length - 1).forEach((l, i) => l.split('\t').forEach((cel, j) => { const inp = $(`input[data-r="${r0 + i}"][data-c="${c0 + j}"]`, v); if (inp) inp.value = cel.trim(); }));
    toast('Colado — confira e clique em Salvar metas');
  };
  $('#salvM').onclick = async () => {
    const rows = [];
    $$('input[data-r]', v).forEach((i) => { const val = num(i.value); if (val == null) return; rows.push({ mes: S.mes, vendedor_id: vend[+i.dataset.c].id, tipo, item: lista[+i.dataset.r], meta: val }); });
    try { await emLotes('metas', rows, 'mes,vendedor_id,tipo,item'); await carregarMes(); toast(`${rows.length} meta(s) salvas ✓`); vMetas(v); } catch (e) { toast(erroMsg(e), 4000); }
  };
}

/* ---------- VIEW: Equipe & Convites (supervisor) ---------- */
async function vEquipe(v) {
  await carregarPerfis();
  let conv = [];
  try { conv = await q(sb.from('convites').select('*').is('usado_por', null).gt('expira_em', new Date().toISOString()).order('created_at', { ascending: false })); } catch (e) {}
  const base = location.origin + location.pathname.replace(/equipe\/?$/, '');
  const linkDe = (c) => `${base}?convite=${c}`;
  v.innerHTML = `
  <div class="card"><h2>Adicionar vendedor</h2><form id="fe" class="fg">
    <div><label class="f">Nome</label><input name="nome" required></div><div><label class="f">Código vendedor</label><input name="codigo"></div>
    <div><label class="f">Rota</label><input name="rota" placeholder="JPA · Faixa 2"></div><div><label class="f">WhatsApp (DDD + número)</label><input name="whatsapp" inputmode="tel" placeholder="83 9 9999-9999"></div>
    <div style="align-self:end"><button class="btn p" type="submit" style="width:100%">Adicionar e gerar convite</button></div></form>
    <p class="small muted mt">Fluxo: adicione o vendedor → envie o convite pelo WhatsApp → ele cria a conta com o próprio e-mail e já cai no perfil dele (com os dados importados).</p></div>
  <div class="card mt"><h2>Equipe</h2><div class="tw"><table><thead><tr><th>Nome</th><th>Situação</th><th>Código</th><th>Rota</th><th>WhatsApp</th><th></th></tr></thead><tbody>
    ${S.perfis.map((p) => { const c = conv.find((x) => x.perfil_id === p.id); return `<tr><td><b>${esc(p.nome)}</b><div class="small muted">${esc(p.email || '')}</div></td>
      <td>${p.role === 'supervisor' ? '<span class="pill ok">Supervisor</span>' : p.user_id ? '<span class="pill ok">Ativo no app</span>' : '<span class="pill warn">Aguardando cadastro</span>'}${p.ativo ? '' : ' <span class="pill n">inativo</span>'}</td>
      <td>${esc(p.codigo || '')}</td><td>${esc(p.rota || '')}</td><td>${esc(p.whatsapp || '')}</td>
      <td class="row" style="flex-wrap:nowrap">${!p.user_id ? (c ? `<button class="btn sm w" data-wa="${p.id}" data-c="${c.codigo}">Enviar convite</button><button class="btn sm" data-cp="${c.codigo}">Copiar link</button>` : `<button class="btn sm" data-gc="${p.id}">Gerar convite</button>`) : ''}<button class="btn sm g" data-edp="${p.id}">Editar</button></td></tr>`; }).join('')}
  </tbody></table></div></div>
  <div class="card mt"><h2>Convite avulso <small>para quem ainda não está na lista</small></h2><button class="btn" id="avulso">Gerar convite avulso</button>
    ${conv.filter((c) => !c.perfil_id).map((c) => `<div class="li"><div class="b"><div class="t">${c.codigo}</div><div class="m">expira ${brData(c.expira_em)}</div></div><button class="btn sm" data-cp="${c.codigo}">Copiar link</button></div>`).join('')}</div>`;
  const re = () => vEquipe(v);
  const novoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
  const gerar = async (perfil_id) => { const codigo = novoCodigo(); await q(sb.from('convites').insert({ codigo, perfil_id, criado_por: S.user.id })); return codigo; };
  const msg = (p, c) => `Olá ${primeiroNome(p?.nome || '')}! Este é o seu acesso ao Mesa KA, nosso app da equipe para lançar e acompanhar os indicadores.\n\n1) Abra o link: ${linkDe(c)}\n2) Crie sua conta com seu e-mail e uma senha (o código ${c} já vem preenchido)\n3) Instale na tela inicial: no iPhone use Safari → Compartilhar → "Adicionar à Tela de Início"; no Android use Chrome → menu ⋮ → "Instalar app"\n\nLançamento diário até as 18h. Bora! 💪`;
  $('#fe').onsubmit = async (ev) => {
    ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
    try { const p = await q(sb.from('profiles').insert({ nome: f.nome.trim(), codigo: f.codigo || null, rota: f.rota || null, whatsapp: f.whatsapp || null }).select().single()); await gerar(p.id); toast('Vendedor adicionado ✓'); re(); } catch (e) { toast(erroMsg(e), 4000); }
  };
  $$('[data-gc]', v).forEach((b) => (b.onclick = async () => { try { await gerar(b.dataset.gc); re(); } catch (e) { toast(erroMsg(e)); } }));
  $$('[data-wa]', v).forEach((b) => (b.onclick = () => { const p = S.perfis.find((x) => x.id === b.dataset.wa); window.open(waLink(p.whatsapp, msg(p, b.dataset.c)), '_blank'); }));
  $$('[data-cp]', v).forEach((b) => (b.onclick = async () => { try { await navigator.clipboard.writeText(linkDe(b.dataset.cp)); toast('Link copiado ✓'); } catch (e) { prompt('Copie o link:', linkDe(b.dataset.cp)); } }));
  $('#avulso').onclick = async () => { try { await gerar(null); re(); } catch (e) { toast(erroMsg(e)); } };
  $$('[data-edp]', v).forEach((b) => (b.onclick = () => {
    const p = S.perfis.find((x) => x.id === b.dataset.edp);
    modal(`<h3>Editar ${esc(p.nome)}</h3><form id="fep" class="grid"><div><label class="f">Nome</label><input name="nome" value="${esc(p.nome)}"></div><div class="fg"><div><label class="f">Código</label><input name="codigo" value="${esc(p.codigo || '')}"></div><div><label class="f">Rota</label><input name="rota" value="${esc(p.rota || '')}"></div></div><div><label class="f">WhatsApp</label><input name="whatsapp" value="${esc(p.whatsapp || '')}"></div><label class="row"><input type="checkbox" name="ativo" class="chk" ${p.ativo ? 'checked' : ''}> Ativo na equipe</label><button class="btn p" type="submit">Salvar</button></form>`, () => {
      $('#fep').onsubmit = async (ev) => { ev.preventDefault(); const f = new FormData(ev.target); try { await q(sb.from('profiles').update({ nome: f.get('nome'), codigo: f.get('codigo') || null, rota: f.get('rota') || null, whatsapp: f.get('whatsapp') || null, ativo: f.get('ativo') === 'on' }).eq('id', p.id)); fecharModal(); toast('Salvo ✓'); re(); } catch (e) { toast(erroMsg(e)); } };
    });
  }));
}

/* ---------- VIEW: Importar backup (supervisor) ---------- */
function vImportar(v) {
  v.innerHTML = `<div class="card"><h2>Importar backup do Mesa KA antigo</h2>
    <p class="muted">Selecione o arquivo <b>backup-mesa-ka-AAAA-MM.json</b> exportado do app antigo. Importa metas e realizados por marca, categoria, foco e rede, indicadores da capa, conta corrente de verbas, histórico mensal, agenda, plano de ação e notas de 1:1. Pode importar de novo sem duplicar.</p>
    <input type="file" id="arq" accept="application/json,.json"><div id="prev" class="mt"></div></div>`;
  $('#arq').onchange = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    let J; try { J = JSON.parse(await file.text()); } catch (x) { return toast('Arquivo inválido'); }
    if (!J.state || !Array.isArray(J.state.vendedores)) return toast('Este arquivo não parece um backup do Mesa KA');
    const meses = mesesDoBackup(J);
    const nomes = new Map(); for (const st of Object.values(meses)) for (const vd of st.vendedores || []) if (vd.nome && (!nomes.has(norm(vd.nome)) || nomes.get(norm(vd.nome)) === nomes.get(norm(vd.nome)).toUpperCase())) nomes.set(norm(vd.nome), vd.nome);
    await carregarPerfis();
    const op = (sel) => `<option value="__novo">＋ Criar novo perfil</option>${S.perfis.map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.nome)}${p.role === 'supervisor' ? ' (você)' : ''}</option>`).join('')}`;
    const sug = (n) => S.perfis.find((p) => norm(p.nome) === n)?.id || (S.perfis.find((p) => primeiroNome(norm(p.nome)) === primeiroNome(n))?.id) || null;
    $('#prev').innerHTML = `
      <div class="alert n">Backup exportado em ${brData((J.exportadoEm || '').slice(0, 10))} · ${Object.keys(meses).length} mês(es) · ${nomes.size} vendedor(es) · ${(J.state.contaCorrente?.lancamentos || []).length} verba(s)</div>
      <h3 class="mt">1. Meses</h3><div class="row">${Object.keys(meses).sort().map((m) => `<label class="row"><input type="checkbox" class="chk" name="mes" value="${m}" checked> ${nomeMes(m)}</label>`).join(' ')}</div>
      <h3 class="mt">2. Quem é quem</h3><p class="small muted">Ligue cada vendedor do backup a um perfil. Se você também vende, escolha "(você)" para o seu nome.</p>
      <div class="grid">${[...nomes].map(([n, nome]) => `<div class="inrow"><div class="nm">${esc(nome)}</div><select data-map="${esc(n)}">${op(sug(n))}</select></div>`).join('')}</div>
      <h3 class="mt">3. Metas de rede sem vendedor definido vão para:</h3><select id="redePid">${S.perfis.map((p) => `<option value="${p.id}" ${p.user_id === S.user.id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}<option value="__novo_rede" disabled>(adicione perfis antes)</option></select>
      <button class="btn p big mt" id="imp">📥 Importar agora</button><pre id="log" class="small muted" style="white-space:pre-wrap"></pre>`;
    $('#imp').onclick = async () => {
      const bt = $('#imp'); bt.disabled = true; const log = (s) => { $('#log').textContent += s + '\n'; };
      try {
        const mapa = {};
        for (const s of $$('[data-map]')) {
          let id = s.value;
          if (id === '__novo') { const p = await q(sb.from('profiles').insert({ nome: tituloNome(nomes.get(s.dataset.map)) }).select().single()); id = p.id; log('Perfil criado: ' + p.nome); }
          mapa[s.dataset.map] = id;
        }
        const mesesSel = $$('input[name=mes]:checked').map((i) => i.value);
        await importarBackup(J, meses, mesesSel, mapa, $('#redePid').value || mapa[[...nomes.keys()][0]], log);
        log('✅ Importação concluída.'); toast('Backup importado ✓', 3000);
        await carregarPerfis(); await carregarMes();
      } catch (e) { log('❌ Erro: ' + erroMsg(e)); bt.disabled = false; }
    };
  };
}
function mesesDoBackup(J) {
  const meses = {};
  try { const m = JSON.parse(J.extras?.mesaKA_dashboard_meses_v1 || '{}'); for (const [k, x] of Object.entries(m)) if (x && x.snapshot && x.snapshot.vendedores) meses[k] = x.snapshot; } catch (e) {}
  const ini = deBr(J.state.periodo?.inicio); if (ini) meses[ini.slice(0, 7)] = J.state;
  return meses;
}
async function importarBackup(J, meses, mesesSel, mapa, redePid, log) {
  const pid = (nome) => mapa[norm(nome)];
  const hj = hoje();
  for (const mes of mesesSel.sort()) {
    const st = meses[mes]; const per = st.periodo || {};
    const inicio = deBr(per.inicio) || `${mes}-01`, fim = deBr(per.fim) || periodoPadrao(mes).fim;
    await q(sb.from('periodos').upsert({ mes, inicio, fim, dias_uteis: per.diasUteisTotal || null }, { onConflict: 'mes', ignoreDuplicates: false }));
    const data = fim < hj ? fim : hj;
    const metas = [], vendas = [], lanc = [];
    const add = (vid, tipo, item, meta, ef, extra) => { if (!vid || !item) return; if (+meta) metas.push({ mes, vendedor_id: vid, tipo, item, meta: +meta, extra: extra || {} }); if (+ef || +meta) vendas.push({ mes, data, vendedor_id: vid, tipo, item, efetivo: +ef || 0 }); };
    const vs = st.vendedores || [];
    vs.forEach((vd, i) => {
      const vid = pid(vd.nome); if (!vid) return;
      for (const m of Object.values(vd.marcas || {})) add(vid, 'marca', m.nome, m.meta, m.efetivo, m.cob ? { carteira: m.cob.carteira, cob_meta: m.cob.meta, cob_efetivo: m.cob.efetivo } : {});
      for (const c of st.categoriasDetalhadas || []) { const x = c.porVendedor?.[i]; if (x) add(vid, 'categoria', c.nome, x.meta, x.efetivo); }
      for (const c of st.categoriasFoco || []) { const x = c.porVendedor?.[i]; if (x) add(vid, 'foco', c.nome, x.meta, x.efetivo); }
      for (const r of st.redesDetalhadas || []) { const x = r.porVendedor?.[i]; if (x && (+x.meta || +x.efetivo)) add(vid, 'rede', r.nome, x.meta, x.efetivo); }
      const cp = vd.capaIndicadores || {}, pi = vd.produtividadeInd || {};
      const L = { mes, data, vendedor_id: vid, visitas_ag: +(cp.visitas?.agendadas ?? pi.visitasAgendadas ?? 0), visitas_real: +(cp.visitas?.realizadas ?? pi.visitasRealizadas ?? 0), posit_meta: +(cp.positivacao?.agendadas ?? pi.metaPositivacao ?? 0), posit_real: +(cp.positivacao?.realizadas ?? pi.efetivoPositivacao ?? 0), efetiv_real: +(cp.efetivacao?.realizadas ?? pi.efetivacao ?? 0), fora_rota: +(cp.fora?.efetivo ?? 0), pedidos: +(pi.pedidosGerados ?? 0), obs: 'Importado do backup' };
      if (L.visitas_ag || L.visitas_real || L.posit_real || L.pedidos) lanc.push(L);
    });
    for (const r of st.redesDetalhadas || []) { const temVend = (r.porVendedor || []).some((x) => +x.meta || +x.efetivo); if (!temVend && (+r.meta || +r.efetivo)) add(redePid, 'rede', r.nome, r.meta, r.efetivo); }
    await emLotes('metas', metas, 'mes,vendedor_id,tipo,item');
    await emLotes('vendas', vendas, 'data,vendedor_id,tipo,item');
    await emLotes('lancamentos', lanc, 'data,vendedor_id');
    log(`${nomeMes(mes)}: ${metas.length} metas, ${vendas.length} realizados, ${lanc.length} indicadores`);
  }
  // verbas (estado atual)
  const st = J.state; const nomesIdx = (st.vendedores || []).map((x) => x.nome);
  const existentes = await todos(() => sb.from('verbas').select('vendedor_id,cliente_rede,data,valor,historico,tipo'));
  const chave = (x) => [x.vendedor_id, norm(x.cliente_rede), x.data, (+x.valor).toFixed(2), norm(x.historico), x.tipo].join('|');
  const ja = new Set(existentes.map(chave));
  const verbas = (st.contaCorrente?.lancamentos || []).map((x) => ({ vendedor_id: pid(nomesIdx[x.vendedorIdx]) || redePid, fornecedor: (x.fornecedor || 'NESTLÉ').toUpperCase(), cliente_rede: x.clienteRede || '—', referencia: x.referencia || null, data: x.data || hj, historico: x.historico || null, tipo: x.tipo === 'credito' ? 'credito' : 'debito', valor: +x.valor || 0, categoria: x.categoria || 'Outros', status: x.status || 'Pendente', obs: x.obs || null })).filter((x) => !ja.has(chave(x)));
  if (verbas.length) await emLotes('verbas', verbas);
  log(`Verbas: ${verbas.length} nova(s)`);
  // histórico mensal
  try {
    const h = JSON.parse(J.extras?.mesaKA_mensal_historico_v1 || '{}'); const rows = [];
    for (const [mes, o] of Object.entries(h)) for (const x of o.porVendedor || []) { const vid = pid(x.nome); if (vid && +x.meta) rows.push({ mes, vendedor_id: vid, meta: +x.meta, efetivo: +x.efetivo || 0 }); }
    if (rows.length) await emLotes('historico_mensal', rows, 'mes,vendedor_id');
    log(`Histórico mensal: ${rows.length} registro(s)`);
  } catch (e) { log('Histórico mensal: não encontrado'); }
  // agenda
  try {
    const ag = JSON.parse(J.extras?.mesaKA_agenda_v1 || '[]');
    const ex = await q(sb.from('agenda').select('titulo,data')); const k = new Set(ex.map((x) => norm(x.titulo) + x.data));
    const rows = ag.filter((a) => a.titulo && a.data && !k.has(norm(a.titulo) + a.data)).map((a) => ({ vendedor_id: pid(a.quem) || redePid, titulo: a.titulo, data: a.data, hora_ini: a.ini || null, hora_fim: a.fim || null, tipo: a.tipo || 'Outro', local: a.local || null, rede: a.rede || null, fazer: a.fazer || null, prio: +a.prio || 2, feito: !!a.feito }));
    if (rows.length) await emLotes('agenda', rows);
    log(`Agenda: ${rows.length} compromisso(s)`);
  } catch (e) { log('Agenda: não encontrada'); }
  // plano de ação
  try {
    const pl = JSON.parse(J.extras?.mesaKA_planoAcao_v1 || '[]').filter((p) => (p.texto || '').trim());
    const ex = await q(sb.from('plano_acao').select('texto')); const k = new Set(ex.map((x) => norm(x.texto)));
    const rows = pl.filter((p) => !k.has(norm(p.texto))).map((p) => ({ vendedor_id: redePid, texto: p.texto, responsavel: p.responsavel || null, prazo: deBr(p.prazo) || (/^\d{4}-\d{2}-\d{2}$/.test(p.prazo || '') ? p.prazo : null), status: p.status || 'Pendente' }));
    if (rows.length) await emLotes('plano_acao', rows);
    log(`Plano de ação: ${rows.length} ação(ões)`);
  } catch (e) { log('Plano de ação: não encontrado'); }
  // notas 1:1
  const ex = await q(sb.from('notas_1a1').select('texto')); const kn = new Set(ex.map((x) => norm(x.texto)));
  const notas = (st.vendedores || []).filter((vd) => vd.notas1a1?.texto && pid(vd.nome) && !kn.has(norm(vd.notas1a1.texto))).map((vd) => ({ vendedor_id: pid(vd.nome), texto: vd.notas1a1.texto, data: deBr(vd.notas1a1.data) || hj }));
  if (notas.length) await emLotes('notas_1a1', notas);
  log(`Notas de 1:1: ${notas.length}`);
}

/* ---------- VIEW: Instalar ---------- */
let promptInstalar = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); promptInstalar = e; const b = $('#btnInst'); if (b) b.hidden = false; });
function plataforma() { const u = navigator.userAgent; if (/iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1)) return 'ios'; if (/Android/.test(u)) return 'android'; if (/Mac/.test(u)) return 'mac'; if (/Win/.test(u)) return 'win'; return 'outro'; }
function htmlInstalar() {
  const p = plataforma(); const inst = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const passos = {
    ios: ['iPhone / iPad', ['Abra este link no <b>Safari</b> (não funciona pelo navegador do WhatsApp: toque em ⋯ → "Abrir no Safari").', 'Toque no botão <b>Compartilhar</b> (quadrado com seta ↑).', 'Role e toque em <b>Adicionar à Tela de Início</b> → <b>Adicionar</b>.', 'Abra pelo ícone <b>Mesa KA</b> na tela inicial.']],
    android: ['Android', ['Abra este link no <b>Chrome</b>.', 'Toque no menu <b>⋮</b> (canto superior direito).', 'Toque em <b>Instalar app</b> (ou "Adicionar à tela inicial").', 'Abra pelo ícone <b>Mesa KA</b>.']],
    mac: ['Mac', ['No <b>Chrome</b> ou <b>Edge</b>: clique no ícone de instalar (monitor com ↓) na barra de endereço, ou menu ⋮ → <b>Transmitir, salvar e compartilhar → Instalar página como app</b>.', 'No <b>Safari</b> (macOS 14+): menu <b>Arquivo → Adicionar ao Dock</b>.', 'O Mesa KA aparece no Launchpad/Dock como um app.']],
    win: ['Windows', ['No <b>Edge</b> ou <b>Chrome</b>: clique no ícone de instalar na barra de endereço, ou menu ⋯ → <b>Aplicativos → Instalar este site como aplicativo</b>.', 'Marque "Fixar na barra de tarefas" se quiser.', 'Abra pelo Menu Iniciar → Mesa KA.']],
  };
  const ordem = [p, ...Object.keys(passos).filter((k) => k !== p)].filter((k) => passos[k]);
  return `<h3>📲 Instalar o Mesa KA</h3>
    ${inst ? '<div class="alert ok">✅ Você já está usando o app instalado.</div>' : ''}
    <button class="btn p big" id="btnInst" ${promptInstalar ? '' : 'hidden'}>Instalar agora</button>
    ${ordem.map((k, i) => `<details ${i === 0 ? 'open' : ''} class="mt"><summary style="font-weight:800;cursor:pointer">${passos[k][0]}${k === p ? ' (seu aparelho)' : ''}</summary>${passos[k][1].map((s, j) => `<div class="install-step"><div class="n">${j + 1}</div><div>${s}</div></div>`).join('')}</details>`).join('')}
    <p class="small muted mt">Link do app: <b>${esc(location.origin + location.pathname)}</b></p>`;
}
function bindInstalar() { const b = $('#btnInst'); if (b) b.onclick = async () => { if (!promptInstalar) return; promptInstalar.prompt(); await promptInstalar.userChoice; promptInstalar = null; b.hidden = true; }; }
function vInstalar(v) { v.innerHTML = `<div class="card">${htmlInstalar()}</div>`; bindInstalar(); }

/* ---------- inicialização ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('../sw.js').catch(() => {});
let iniciado; // undefined = ainda não decidiu
sb.auth.onAuthStateChange((ev, session) => {
  if (ev === 'PASSWORD_RECOVERY') {
    setTimeout(async () => { const s = prompt('Digite a nova senha (mín. 6 caracteres):'); if (s) { const { error } = await sb.auth.updateUser({ password: s }); toast(error ? erroMsg(error) : 'Senha alterada ✓', 3500); } }, 300);
  }
  const uid = session?.user?.id || null;
  if (uid === iniciado) return;
  iniciado = uid;
  if (session) setTimeout(() => iniciar(session), 0); else { S.user = null; S.me = null; telaLogin(); }
});
