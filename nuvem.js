/* ===== Mesa KA na nuvem (Supabase) =====
   - login (só o supervisor usa o painel completo; vendedor vai para o app da equipe)
   - substitui o banco do Claude: guarda os dados do painel por usuário, em pedaços, igual antes
   - itens extras no menu "⋯ Mais" */
(function(){
  'use strict';
  var SB_URL = 'https://trgrhjeqtqfbetwvoyzw.supabase.co';
  var SB_KEY = 'sb_publishable_FYsJfYwZAkLlyPKrcJ80xA_DWUKnVUV';
  var sb = window.MKA_SB = supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  var resolver; window.MKA_AUTH = new Promise(function(r){ resolver = r; });
  document.documentElement.classList.add('mka-trava');
  /* papel (supervisor/vendedor) da última vez: decide cedo o que sincronizar e o que mostrar */
  var papelSalvo = null; try{ papelSalvo = localStorage.getItem('mka_papel'); }catch(e){}
  window.MKA_PAPEL = papelSalvo || 'supervisor';
  if(window.MKA_PAPEL === 'vendedor') document.documentElement.classList.add('mka-vendedor');

  var css = document.createElement('style');
  css.textContent =
    'html.mka-trava body > *:not(#mkaLogin){ visibility:hidden !important; }' +
    '#mkaLogin{ position:fixed; inset:0; z-index:100001; display:flex; align-items:center; justify-content:center; padding:20px; background:var(--bg,#F4F6F3); font-family:Inter,system-ui,sans-serif; }' +
    '#mkaLogin .bx{ width:min(400px,100%); background:var(--surface,#fff); border:1px solid var(--border-soft,#EBEFEB); border-radius:20px; padding:26px; box-shadow:0 30px 80px -30px rgba(22,33,27,.35); color:var(--text,#16211B); }' +
    '#mkaLogin .mk{ width:44px; height:44px; border-radius:12px; background:var(--accent,#1F6B4E); color:#fff; display:flex; align-items:center; justify-content:center; font:800 16px Sora,sans-serif; margin:0 auto 10px; }' +
    '#mkaLogin h1{ font:700 20px Sora,sans-serif; text-align:center; margin:0 0 4px; }' +
    '#mkaLogin p.s{ text-align:center; color:var(--text-dim,#55625A); font-size:13px; margin:0 0 18px; }' +
    '#mkaLogin .tabs{ display:flex; gap:4px; padding:4px; background:var(--surface-3,#ECF0EC); border-radius:999px; margin-bottom:16px; }' +
    '#mkaLogin .tabs button{ flex:1; border:0; background:transparent; padding:8px; border-radius:999px; font-weight:600; color:var(--text-dim,#55625A); cursor:pointer; }' +
    '#mkaLogin .tabs button.on{ background:var(--accent,#1F6B4E); color:#fff; }' +
    '#mkaLogin label{ display:block; font-size:12px; color:var(--text-dim,#55625A); margin:10px 0 5px; }' +
    '#mkaLogin input{ width:100%; box-sizing:border-box; height:44px; border-radius:12px; border:1px solid var(--border,#E1E6E1); padding:0 14px; font:15px Inter,sans-serif; background:var(--surface,#fff); color:var(--text,#16211B); }' +
    '#mkaLogin input:focus{ outline:none; border-color:var(--accent,#1F6B4E); box-shadow:0 0 0 4px rgba(31,107,78,.10); }' +
    '#mkaLogin .go{ width:100%; height:48px; margin-top:18px; border:0; border-radius:999px; background:var(--accent,#1F6B4E); color:#fff; font:700 15px Inter,sans-serif; cursor:pointer; }' +
    '#mkaLogin .go:disabled{ opacity:.6; }' +
    '#mkaLogin .er{ background:var(--red-soft,#D23A5014); color:var(--red,#D23A50); border-radius:12px; padding:10px 12px; font-size:13px; font-weight:600; margin-bottom:6px; }' +
    '#mkaLogin .h{ font-size:12px; color:var(--text-faint,#88938C); margin-top:6px; line-height:1.4; }' +
    '#mkaLogin .lk{ display:block; text-align:center; margin-top:14px; font-size:13px; color:var(--accent,#1F6B4E); background:none; border:0; cursor:pointer; width:100%; }';
  document.head.appendChild(css);

  function erroMsg(e){
    var m = (e && e.message) || String(e);
    if(/Database error saving new user/i.test(m)) return 'Convite inválido ou expirado. Peça um novo link ao supervisor.';
    if(/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
    if(/already registered/i.test(m)) return 'Este e-mail já tem conta. Use "Entrar".';
    if(/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
    if(/rate limit/i.test(m)) return 'Muitas tentativas. Aguarde alguns minutos.';
    if(/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com a internet.';
    return m;
  }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }

  function telaLogin(modo, msg){
    var conv = new URLSearchParams(location.search).get('convite') || '';
    if(conv && !modo) modo = 'criar';
    modo = modo || 'entrar';
    var el = document.getElementById('mkaLogin');
    if(!el){ el = document.createElement('div'); el.id = 'mkaLogin'; document.body.appendChild(el); }
    el.innerHTML = '<form class="bx" autocomplete="on"><div class="mk">KA</div><h1>Mesa KA</h1><p class="s">Command Center de Vendas</p>' +
      '<div class="tabs"><button type="button" data-m="entrar" class="' + (modo === 'entrar' ? 'on' : '') + '">Entrar</button><button type="button" data-m="criar" class="' + (modo === 'criar' ? 'on' : '') + '">Criar conta</button></div>' +
      (msg ? '<div class="er">' + esc(msg) + '</div>' : '') +
      (modo === 'criar' ? '<label>Seu nome</label><input name="nome" required autocomplete="name">' : '') +
      '<label>E-mail</label><input name="email" type="email" required autocomplete="email" inputmode="email">' +
      '<label>Senha</label><input name="senha" type="password" minlength="6" required autocomplete="' + (modo === 'criar' ? 'new-password' : 'current-password') + '">' +
      (modo === 'criar' ? '<label>Código de convite</label><input name="convite" value="' + esc(conv) + '" style="text-transform:uppercase"><div class="h">Vendedor: o código vem no link do convite. <b>Supervisor no primeiro acesso:</b> deixe em branco.</div>' : '') +
      '<button class="go" type="submit">' + (modo === 'criar' ? 'Criar conta' : 'Entrar') + '</button>' +
      (modo === 'entrar' ? '<button type="button" class="lk" id="mkaEsqueci">Esqueci a senha</button>' : '') + '</form>';
    el.querySelectorAll('[data-m]').forEach(function(b){ b.onclick = function(){ telaLogin(b.dataset.m); }; });
    var es = document.getElementById('mkaEsqueci');
    if(es) es.onclick = async function(){
      var email = el.querySelector('[name=email]').value.trim(); if(!email){ telaLogin('entrar', 'Digite seu e-mail e toque de novo em "Esqueci a senha".'); return; }
      var r = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      telaLogin('entrar', r.error ? erroMsg(r.error) : 'Enviamos um link de nova senha para o seu e-mail.');
    };
    el.querySelector('form').onsubmit = async function(ev){
      ev.preventDefault();
      var f = new FormData(ev.target), bt = el.querySelector('.go'); bt.disabled = true; bt.textContent = 'Aguarde…';
      var email = String(f.get('email')).trim(), senha = String(f.get('senha'));
      try{
        if(modo === 'criar'){
          var r = await sb.auth.signUp({ email: email, password: senha, options: { data: { nome: String(f.get('nome')).trim(), convite: String(f.get('convite') || '').trim().toUpperCase() } } });
          if(r.error) throw r.error;
          if(!r.data.session){ var r2 = await sb.auth.signInWithPassword({ email: email, password: senha }); if(r2.error) throw r2.error; }
        }else{
          var r3 = await sb.auth.signInWithPassword({ email: email, password: senha }); if(r3.error) throw r3.error;
        }
        location.replace(location.pathname);
      }catch(e){ telaLogin(modo, erroMsg(e)); }
    };
  }

  async function checar(){
    var s = null;
    try{ s = (await sb.auth.getSession()).data.session; }catch(e){}
    if(!s){ telaLogin(); return; }
    var sup = false, ok = true;
    try{ var r = await sb.rpc('is_sup'); if(r.error) throw r.error; sup = !!r.data; }catch(e){ ok = false; }
    var papel = ok ? (sup ? 'supervisor' : 'vendedor') : (papelSalvo || 'supervisor');
    if(papel !== papelSalvo){
      try{ localStorage.setItem('mka_papel', papel); }catch(e){}
      // trocou de conta neste aparelho: começa limpo para não misturar dados
      if(papelSalvo){ try{ Object.keys(localStorage).forEach(function(k){ if(/^mesaKA|^lembretesDashboard/.test(k)) localStorage.removeItem(k); }); }catch(e){} }
      location.reload(); return;
    }
    window.MKA_USER = s.user;
    document.documentElement.classList.remove('mka-trava');
    var el = document.getElementById('mkaLogin'); if(el) el.remove();
    resolver(s.user.id);
  }
  sb.auth.onAuthStateChange(function(ev){
    if(ev === 'PASSWORD_RECOVERY') setTimeout(async function(){
      var n = window.prompt('Digite a nova senha (mínimo 6 caracteres):');
      if(n){ var r = await sb.auth.updateUser({ password: n }); window.alert(r.error ? erroMsg(r.error) : 'Senha alterada.'); }
    }, 300);
  });
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checar); else checar();

  /* ---------- "coleção" no formato que a sincronização do painel já usa ---------- */
  window.MKA_colecao = function(uid){
    function doc(id){
      var api = {
        get: async function(){
          var r = await sb.from('mka_docs').select('data').eq('id', id).maybeSingle();
          if(r.error) throw r.error;
          return { exists: !!r.data, data: function(){ return r.data ? r.data.data : null; }, metadata: { hasPendingWrites: false } };
        },
        set: async function(obj){ var r = await sb.from('mka_docs').upsert({ owner: uid, id: id, data: obj }); if(r.error) throw r.error; },
        delete: async function(){ var r = await sb.from('mka_docs').delete().eq('id', id); if(r.error) throw r.error; },
        onSnapshot: function(cb, onErr){
          var ultimo = null;
          async function tick(){
            try{ var s = await api.get(); var t = s.exists ? JSON.stringify(s.data()) : ''; if(t !== ultimo){ ultimo = t; cb(s); } }
            catch(e){ if(onErr) try{ onErr(e); }catch(x){} }
          }
          tick(); setInterval(function(){ if(!document.hidden) tick(); }, 20000);
          return function(){};
        }
      };
      return api;
    }
    return {
      doc: doc,
      get: async function(){
        var out = [], de = 0;
        for(;;){
          var r = await sb.from('mka_docs').select('id,data').order('id').range(de, de + 99);
          if(r.error) throw r.error;
          out = out.concat(r.data); if(r.data.length < 100) break; de += 100;
        }
        return { docs: out.map(function(x){ return { id: x.id, data: function(){ return x.data; } }; }) };
      }
    };
  };

  /* ---------- itens extras no menu "⋯ Mais" ---------- */
  (function addMenu(){
    var menu = document.getElementById('tbMenu'); if(!menu){ return setTimeout(addMenu, 800); }
    if(document.getElementById('tbBtnEquipe')) return;
    function bt(id, txt, fn){ var b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = txt; b.addEventListener('click', fn); menu.appendChild(b); }
    if(window.MKA_PAPEL !== 'vendedor') bt('tbBtnEquipe', '👥 Equipe e convites', function(){ location.href = 'equipe/#equipe'; });
    bt('tbBtnInstalar', '📲 Instalar o app', instalar);
    bt('tbBtnSair', '🚪 Sair da conta', async function(){ await sb.auth.signOut(); try{ localStorage.removeItem('mka_papel'); }catch(e){} location.reload(); });
  })();

  /* ---------- instruções de instalação (iPhone, Android, Mac, Windows) ---------- */
  var promptInst = null;
  window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); promptInst = e; });
  function instalar(){
    var u = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1);
    var passos = ios ? ['Abra este link no <b>Safari</b> (se veio pelo WhatsApp: ⋯ → Abrir no Safari).', 'Toque em <b>Compartilhar</b> (quadrado com seta ↑).', 'Toque em <b>Adicionar à Tela de Início</b> → <b>Adicionar</b>.']
      : /Android/.test(u) ? ['Abra este link no <b>Chrome</b>.', 'Toque no menu <b>⋮</b>.', 'Toque em <b>Instalar app</b> (ou Adicionar à tela inicial).']
      : ['No <b>Chrome</b> ou <b>Edge</b>: clique no ícone de instalar (monitor com seta) na barra de endereço.', 'Ou menu ⋮ → <b>Transmitir, salvar e compartilhar → Instalar página como app</b>.', 'No Safari do Mac: <b>Arquivo → Adicionar ao Dock</b>.'];
    var ov = document.createElement('div'); ov.className = 'mka-dlg-ov'; ov.id = 'mkaInst';
    ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(22,33,27,.35);display:flex;align-items:center;justify-content:center;padding:20px';
    ov.innerHTML = '<div style="width:min(440px,100%);background:var(--surface,#fff);color:var(--text);border:1px solid var(--border-soft);border-radius:18px;padding:22px;font-family:Inter,sans-serif">' +
      '<h3 style="margin:0 0 12px;font:700 17px Sora,sans-serif">📲 Instalar o Mesa KA</h3>' +
      (promptInst ? '<button type="button" id="mkaInstJa" class="btn-primary" style="width:100%;justify-content:center;margin-bottom:12px">Instalar agora</button>' : '') +
      passos.map(function(p, i){ return '<div style="display:flex;gap:10px;margin:10px 0;font-size:14px;line-height:1.45"><b style="flex:none;width:24px;height:24px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:12px">' + (i + 1) + '</b><span>' + p + '</span></div>'; }).join('') +
      '<div style="font-size:12px;color:var(--text-faint);margin-top:12px">Link: ' + esc(location.origin + location.pathname) + '</div>' +
      '<div style="text-align:right;margin-top:14px"><button type="button" class="btn-outline" style="width:auto" id="mkaInstFechar">Fechar</button></div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#mkaInstFechar').onclick = function(){ ov.remove(); };
    var ja = ov.querySelector('#mkaInstJa'); if(ja) ja.onclick = async function(){ promptInst.prompt(); await promptInst.userChoice; promptInst = null; ov.remove(); };
  }

  if('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(function(){});
})();
