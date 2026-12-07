/* ===== Acesso dos vendedores (só o supervisor vê) =====
   Em "Quem precisa de você", cada vendedor ganha um botão:
   - "Enviar link": gera um convite só daquele vendedor e manda pelo WhatsApp (ou copia o link)
   - "Com acesso": o vendedor já criou a conta → dá para bloquear o acesso
   - "Bloqueado": o acesso foi cortado → dá para liberar de novo
   O vendedor entra no mesmo painel, mas vê só os próprios números (regras no Supabase). */
(function(){
  'use strict';
  var sb = window.MKA_SB; if(!sb || window.MKA_PAPEL === 'vendedor') return;

  var css = document.createElement('style');
  css.textContent =
    '.te-vrow{ position:relative; }' +
    '.te-vrow > .te-vend{ width:100%; }' +
    '.te-acesso{ position:absolute; right:2px; bottom:6px; z-index:2; display:inline-flex; align-items:center; gap:5px; height:26px; padding:0 11px; border-radius:999px; border:none; cursor:pointer;' +
      ' font:600 11.5px Inter,sans-serif; color:var(--accent); background:rgba(255,255,255,.55);' +
      ' box-shadow:inset 0 1px 1px rgba(255,255,255,.95), inset 0 0 0 1px rgba(31,107,78,.18), 0 4px 10px -6px rgba(22,33,27,.35); }' +
    '.te-acesso:hover{ background:rgba(255,255,255,.85); }' +
    '.te-acesso.ok{ color:#1F6B4E; } .te-acesso.ok::before{ content:""; width:6px; height:6px; border-radius:50%; background:#2FA36B; }' +
    '.te-acesso.env{ color:#fff; background:linear-gradient(180deg, rgba(44,135,100,.92), rgba(28,100,72,.92)); box-shadow:inset 0 1px 1px rgba(255,255,255,.5), 0 6px 14px -8px rgba(31,107,78,.9); }' +
    '.te-acesso.bloq{ color:var(--red); box-shadow:inset 0 1px 1px rgba(255,255,255,.95), inset 0 0 0 1px rgba(210,58,80,.25); }' +
    '.te-acesso[disabled]{ opacity:.6; cursor:wait; }' +
    '.ac-pop{ position:fixed; z-index:9600; width:min(340px, calc(100vw - 24px)); padding:16px; border-radius:24px; color:var(--text); font-family:Inter,sans-serif;' +
      ' background:rgba(255,255,255,.7); border:1px solid rgba(255,255,255,.85); -webkit-backdrop-filter:blur(26px) saturate(185%); backdrop-filter:blur(26px) saturate(185%);' +
      ' box-shadow:inset 0 1px 1px rgba(255,255,255,.95), 0 24px 60px -20px rgba(22,33,27,.45); animation:acIn .3s cubic-bezier(.32,.72,0,1); }' +
    '@keyframes acIn{ from{ opacity:0; transform:translateY(6px) scale(.97); } to{ opacity:1; transform:none; } }' +
    '.ac-pop h4{ margin:0 0 4px; font:700 15px Sora,sans-serif; } .ac-pop p{ margin:0 0 12px; font-size:12.5px; color:var(--text-dim); line-height:1.45; }' +
    '.ac-pop .lk{ font:600 12px ui-monospace,Menlo,monospace; background:rgba(255,255,255,.75); border-radius:12px; padding:9px 11px; word-break:break-all; margin-bottom:12px; }' +
    '.ac-pop .bt{ display:flex; gap:8px; flex-wrap:wrap; } .ac-pop .bt button{ flex:1; min-width:120px; height:40px; border-radius:999px; border:none; cursor:pointer; font:700 13px Inter,sans-serif; }' +
    '.ac-pop .wa{ background:#1FA855; color:#fff; } .ac-pop .cp{ background:rgba(255,255,255,.8); color:var(--text); box-shadow:inset 0 0 0 1px rgba(22,33,27,.1); }' +
    '.ac-pop .rv{ background:rgba(210,58,80,.1); color:var(--red); } .ac-pop .lb{ background:var(--accent); color:#fff; }' +
    '.ac-pop .x{ position:absolute; top:10px; right:12px; border:none; background:none; font-size:18px; cursor:pointer; color:var(--text-dim); }';
  document.head.appendChild(css);

  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function norm(s){ return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function prim(s){ return norm(s).split(' ')[0]; }
  function primNome(s){ var p = String(s || '').trim().split(/\s+/)[0] || ''; return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); }
  async function q(p){ var r = await p; if(r.error) throw r.error; return r.data; }
  function aviso(t){ if(typeof showToast === 'function'){ try{ showToast(t); return; }catch(e){} } window.alert(t); }
  var base = location.origin + location.pathname.replace(/index\.html$/, '');
  function linkDe(c){ return base + '?convite=' + c; }
  function novoCodigo(){ return Array.from(crypto.getRandomValues(new Uint8Array(6)), function(b){ return 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]; }).join(''); }

  var perfis = null, convites = [], carregando = null, uid = null;
  async function carregar(forcar){
    if(carregando && !forcar) return carregando;
    carregando = (async function(){
      try{ uid = uid || await window.MKA_AUTH; }catch(e){}
      perfis = await q(sb.from('profiles').select('id,nome,user_id,ativo,whatsapp,email'));
      var roles = await q(sb.from('user_roles').select('user_id,role'));
      var sups = {}; roles.forEach(function(r){ if(r.role === 'supervisor') sups[r.user_id] = 1; });
      perfis.forEach(function(p){ p.eu = !!(p.user_id && sups[p.user_id]); });
      convites = await q(sb.from('convites').select('codigo,perfil_id,expira_em').is('usado_por', null).gt('expira_em', new Date().toISOString()).order('created_at', { ascending:false }));
    })();
    try{ await carregando; }catch(e){ carregando = null; throw e; }
    return carregando;
  }
  function perfilDe(nome){
    if(!perfis) return null;
    return perfis.find(function(p){ return norm(p.nome) === norm(nome); }) || perfis.find(function(p){ return prim(p.nome) === prim(nome); }) || null;
  }
  function vendedorNome(i){ try{ return state.vendedores[i].nome; }catch(e){ return ''; } }
  function situacao(p){ if(p && p.eu) return 'eu'; if(!p || !p.user_id) return 'env'; return p.ativo ? 'ok' : 'bloq'; }
  var ROT = { env:'🔗 Enviar link', ok:'Com acesso', bloq:'⛔ Bloqueado', eu:'Você' };

  function decorar(){
    var botoes = document.querySelectorAll('.te-vend[data-te-vend]');
    botoes.forEach(function(b){
      var row = b.parentNode.classList && b.parentNode.classList.contains('te-vrow') ? b.parentNode : null;
      if(!row){ row = document.createElement('div'); row.className = 'te-vrow'; b.parentNode.insertBefore(row, b); row.appendChild(b); }
      var a = row.querySelector('.te-acesso');
      if(!a){ a = document.createElement('button'); a.type = 'button'; a.className = 'te-acesso'; row.appendChild(a); a.addEventListener('click', clique); }
      var nome = vendedorNome(+b.dataset.teVend), p = perfilDe(nome), s = situacao(p);
      var txt = perfis ? ROT[s] : '…', cls = 'te-acesso ' + s;
      if(a.dataset.i !== b.dataset.teVend) a.dataset.i = b.dataset.teVend;
      if(a.className !== cls) a.className = cls;
      if(a.textContent !== txt) a.textContent = txt;
      a.hidden = s === 'eu';
      var al = (perfis ? ROT[s] : 'Acesso') + ' — ' + nome; if(a.getAttribute('aria-label') !== al) a.setAttribute('aria-label', al);
    });
  }

  var pop = null;
  function fecharPop(){ if(pop){ pop.remove(); pop = null; } }
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape') fecharPop(); });
  document.addEventListener('click', function(e){ if(pop && !pop.contains(e.target) && !e.target.closest('.te-acesso')) fecharPop(); });
  function abrirPop(ancora, html){
    fecharPop();
    pop = document.createElement('div'); pop.className = 'ac-pop'; pop.setAttribute('role', 'dialog');
    pop.innerHTML = '<button type="button" class="x" aria-label="Fechar">×</button>' + html;
    document.body.appendChild(pop);
    var r = ancora.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    pop.style.left = Math.max(12, Math.min(r.right - w, innerWidth - w - 12)) + 'px';
    pop.style.top = (r.bottom + 8 + h > innerHeight ? Math.max(12, r.top - h - 8) : r.bottom + 8) + 'px';
    pop.querySelector('.x').onclick = fecharPop;
    return pop;
  }

  async function clique(e){
    e.stopPropagation();
    var a = e.currentTarget, nome = vendedorNome(+a.dataset.i);
    a.disabled = true;
    try{
      await carregar();
      var p = perfilDe(nome), s = situacao(p);
      if(s === 'eu') return;
      if(s === 'env'){
        if(!p) p = await q(sb.from('profiles').insert({ nome: nome }).select('id,nome,user_id,ativo,whatsapp,email').single()), perfis.push(p);
        var c = convites.find(function(x){ return x.perfil_id === p.id; });
        var codigo = c ? c.codigo : novoCodigo();
        if(!c){ await q(sb.from('convites').insert({ codigo: codigo, perfil_id: p.id, criado_por: uid })); convites.unshift({ codigo: codigo, perfil_id: p.id }); }
        var link = linkDe(codigo);
        var msg = 'Olá ' + primNome(nome) + '! Liberei seu acesso ao Mesa KA, onde você acompanha suas metas e indicadores.\n\n' +
          '1) Abra o link: ' + link + '\n2) Crie sua conta com seu e-mail e uma senha (o código ' + codigo + ' já vem preenchido)\n' +
          '3) Depois é só entrar com seu e-mail e senha.\n\nO link é só seu e vale por alguns dias.';
        var tel = String(p.whatsapp || '').replace(/\D/g, ''); if(tel && tel.length <= 11) tel = '55' + tel;
        var el = abrirPop(a, '<h4>Acesso de ' + esc(primNome(nome)) + '</h4><p>Link só dele, para criar a conta. Ele verá apenas os próprios números.</p>' +
          '<div class="lk">' + esc(link) + '</div><div class="bt"><button type="button" class="wa">Enviar no WhatsApp</button><button type="button" class="cp">Copiar mensagem</button></div>');
        el.querySelector('.wa').onclick = function(){ window.open('https://wa.me/' + (tel || '') + '?text=' + encodeURIComponent(msg), '_blank'); };
        el.querySelector('.cp').onclick = async function(){ try{ await navigator.clipboard.writeText(msg); this.textContent = 'Copiado ✓'; }catch(x){ window.prompt('Copie a mensagem:', msg); } };
      }else if(s === 'ok'){
        var el2 = abrirPop(a, '<h4>' + esc(primNome(nome)) + ' tem acesso</h4><p>' + esc(p.email || 'Conta criada') + '. Ele vê só os próprios números.</p>' +
          '<div class="bt"><button type="button" class="rv">Bloquear acesso</button></div>');
        el2.querySelector('.rv').onclick = async function(){
          if(!window.confirm('Bloquear o acesso de ' + primNome(nome) + '? Ele não verá mais nada até você liberar.')) return;
          await q(sb.from('profiles').update({ ativo:false }).eq('id', p.id)); p.ativo = false; fecharPop(); decorar(); aviso('Acesso de ' + primNome(nome) + ' bloqueado');
        };
      }else{
        var el3 = abrirPop(a, '<h4>Acesso bloqueado</h4><p>' + esc(primNome(nome)) + ' não consegue ver nada no momento.</p>' +
          '<div class="bt"><button type="button" class="lb">Liberar acesso</button></div>');
        el3.querySelector('.lb').onclick = async function(){
          await q(sb.from('profiles').update({ ativo:true }).eq('id', p.id)); p.ativo = true; fecharPop(); decorar(); aviso('Acesso de ' + primNome(nome) + ' liberado ✓');
        };
      }
    }catch(err){ aviso('Não foi possível: ' + ((err && err.message) || err)); }
    finally{ a.disabled = false; decorar(); }
  }

  var agendado = false;
  new MutationObserver(function(){
    if(agendado) return; agendado = true;
    requestAnimationFrame(function(){ agendado = false; if(document.querySelector('.te-vend[data-te-vend]:not(.te-vrow > .te-vend)') || document.querySelector('.te-acesso')) decorar(); });
  }).observe(document.body, { childList:true, subtree:true });
  (window.MKA_AUTH || Promise.resolve()).then(function(){ return carregar(); }).then(decorar).catch(function(){});
  document.addEventListener('visibilitychange', function(){ if(!document.hidden) carregar(true).then(decorar).catch(function(){}); });
})();
