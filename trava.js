// Tela de entrada com senha de 4 números.
// É uma cortina contra curiosos, não um cofre: os lançamentos não são criptografados.
// Esqueceu a senha: segurar "Fala, Quebra-Galho" por 5 segundos cria outra, sem apagar nada.
(function (g) {
  const SENHA = 'truckerson-senha', SESSAO = 'truckerson-sessao', PRAZO = 3 * 60e3, SEGURA = 5000;
  const TXT = { criar: 'Crie uma senha de 4 números', repetir: 'Digite de novo para confirmar', entrar: 'Digite sua senha', atual: 'Digite a senha atual' };
  let tela, liberado = false, passo, digitos = '', primeira = '', visto = 0, ocupado = false, espera, depois;
  const le = k => localStorage.getItem(k);
  const guarda = (k, v) => v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  const marca = async (sal, s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sal + ':' + s)))].map(x => x.toString(16).padStart(2, '0')).join('');
  const venceu = () => Date.now() - visto >= PRAZO;
  const $ = s => tela.querySelector(s);

  const pinta = () => tela.querySelectorAll('.pts i').forEach((p, i) => p.classList.toggle('c', i < digitos.length));
  function abre(p, aviso = '') {
    passo = p; digitos = ''; ocupado = false;
    $('#tv-t').textContent = liberado ? 'Trocar a senha' : 'Fala, Quebra-Galho'; $('#tv-p').textContent = p === 'criar' && le(SENHA) ? 'Crie a senha nova, com 4 números' : TXT[p]; $('#tv-e').textContent = aviso; pinta();
    $('#tv-sair').hidden = !liberado; $('#tv-esq').hidden = liberado || p !== 'entrar';
    if (!tela.open) tela.showModal();
  }
  function libera() { liberado = true; visto = Date.now(); guarda(SESSAO, visto); primeira = digitos = ''; tela.close(); }
  function trava() { liberado = false; primeira = ''; depois = null; guarda(SESSAO, null); abre('entrar'); }
  // Três minutos sem tocar (no aplicativo ou fora dele) pede a senha de novo.
  const confere = () => { if (liberado && venceu()) trava(); };
  function toque() { if (!liberado) return; if (venceu()) return trava(); visto = Date.now(); guarda(SESSAO, visto); }

  async function decide() {
    const s = digitos; if (s.length !== 4) return;
    if (passo === 'criar') { primeira = s; return abre('repetir'); }
    if (passo === 'repetir') {
      if (s !== primeira) return abre('criar', 'As senhas não foram iguais. Crie de novo.');
      const sal = String(Math.random()).slice(2);
      guarda(SENHA, sal + '$' + await marca(sal, s));
      const f = depois; depois = null; libera(); f?.(); return;
    }
    const [sal, h] = le(SENHA).split('$');
    const certa = await marca(sal, s) === h;
    if (!certa) abre(passo, 'Senha errada. Tente de novo.'); else if (passo === 'atual') abre('criar'); else libera();
  }
  function digita(n) {
    if (ocupado) return;
    digitos += n; $('#tv-e').textContent = ''; pinta();
    if (digitos.length === 4) { ocupado = true; setTimeout(decide, 150); } // dá tempo de ver a quarta bolinha
  }
  const apaga = () => { if (!ocupado) { digitos = digitos.slice(0, -1); pinta(); } };

  function monta() {
    tela = document.createElement('dialog'); tela.id = 'trava'; tela.setAttribute('aria-labelledby', 'tv-t');
    const tecla = n => `<button type="button" data-n="${n}">${n}</button>`;
    tela.innerHTML = `<div class="tv"><h2 id="tv-t" tabindex="-1" autofocus>Fala, Quebra-Galho</h2><p id="tv-p"></p>
      <div class="pts" aria-hidden="true"><i></i><i></i><i></i><i></i></div><p id="tv-e" role="alert"></p>
      <div class="tcl">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(tecla).join('')}<span></span>${tecla(0)}<button type="button" id="tv-ap" aria-label="Apagar"><svg class="ic" viewBox="0 0 24 24"><path d="M9 5h12v14H9l-7-7zM12 9l6 6M18 9l-6 6"/></svg></button></div>
      <button type="button" class="tv-l" id="tv-esq">Esqueci a senha</button><button type="button" class="tv-l" id="tv-sair">Cancelar</button></div>`;
    const cam = document.getElementById('cam')?.cloneNode(true);
    if (cam) { cam.removeAttribute('id'); cam.removeAttribute('style'); cam.setAttribute('class', 'tv-cam'); cam.setAttribute('aria-hidden', 'true'); $('.tv').prepend(cam); }
    document.body.append(tela);

    tela.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.n) digita(b.dataset.n);
      else if (b.id === 'tv-ap') apaga();
      else if (b.id === 'tv-esq') $('#tv-e').textContent = 'Peça ajuda a quem cuida do aplicativo. Os lançamentos continuam salvos.';
      else if (b.id === 'tv-sair') { depois = null; tela.close(); }
    });
    tela.addEventListener('keydown', e => { if (/^\d$/.test(e.key)) digita(e.key); else if (e.key === 'Backspace') apaga(); });
    tela.addEventListener('cancel', e => { if (!liberado) e.preventDefault(); });
    tela.addEventListener('close', () => { if (!liberado && !tela.open) tela.showModal(); });

    const t = $('#tv-t'), solta = () => clearTimeout(espera);
    t.addEventListener('pointerdown', () => { solta(); if (passo === 'entrar') espera = setTimeout(() => abre('criar', 'Os lançamentos continuam salvos.'), SEGURA); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) t.addEventListener(ev, solta);
    t.addEventListener('contextmenu', e => e.preventDefault());
  }

  function inicia() {
    try { guarda(SESSAO + '-teste', 1); guarda(SESSAO + '-teste', null); } catch { return; } // sem onde guardar, não tranca
    monta();
    // Um formulário que abra com a tela trancada (ex.: volta do seletor de arquivos) não pode passar na frente.
    const dlg = document.getElementById('dlg');
    new MutationObserver(() => { if (!liberado && dlg.open && tela.open) { tela.close(); tela.showModal(); } }).observe(dlg, { attributeFilter: ['open'] });
    for (const ev of ['pointerdown', 'keydown', 'input']) addEventListener(ev, toque, true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) confere(); });
    addEventListener('pageshow', confere); setInterval(confere, 5000);
    if (!le(SENHA)) return abre('criar');
    const t = Number(le(SESSAO)), d = Date.now() - t;
    if (t && d < PRAZO && d > -PRAZO) { liberado = true; visto = Date.now(); guarda(SESSAO, visto); } else abre('entrar');
  }

  g.Trava = { inicia, agora: trava, troca: f => { depois = f; abre('atual'); } };
})(window);
