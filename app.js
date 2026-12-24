{
const C = window.Calc, { rs, nd, n0, num } = C;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const novoId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ic = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const IC = {
  viagem: 'M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  comb: 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 7h4v4H7zM14 12h2a2 2 0 0 1 2 2v3a1.500 1.500 0 0 0 3 0V9l-3-3',
  desp: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  frete: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.500 9v0M17.500 15v0',
  resumo: 'M4 4h16v16H4zM4 9h16M9 9v11', x: 'M6 6l12 12M18 6L6 18'
};
const PAG = { av: 'À vista', ct: 'Cartão', fat: 'FAT/DVD' };
const TIT = { viagem: 'Viagem', comb: 'Combustível', desp: 'Despesa', frete: 'Frete', resumo: 'Totais da quinzena' };

// ---------- dados ----------
const S = { lanc: new Map(), quinz: new Map(), cfg: {}, pronto: false, erro: '' };
const U = { aba: 'lancar', q: C.qDe(hoje()), ano: +hoje().slice(0, 4), form: null };
let loja, downloads = null;
const CHAVE = 'relatorio-de-viagem';

function lojaLocal() {
  const grava = () => localStorage.setItem(CHAVE, JSON.stringify({ lanc: [...S.lanc.values()], quinz: Object.fromEntries(S.quinz), cfg: S.cfg }));
  return {
    local: true,
    async abre() {
      const d = JSON.parse(localStorage.getItem(CHAVE) || '{}');
      for (const x of d.lanc || []) S.lanc.set(x.id, x);
      for (const [k, v] of Object.entries(d.quinz || {})) S.quinz.set(k, v);
      S.cfg = d.cfg || {}; S.pronto = true; navigator.storage?.persist?.();
      addEventListener('storage', e => { if (e.key === CHAVE) location.reload(); });
    },
    async poe() { grava(); }, async tira() { grava(); }
  };
}
function lojaClaude(db) {
  const fila = new Map(); // uma gravação por vez em cada documento
  const uma = (p, f) => { const r = (fila.get(p) || Promise.resolve()).catch(() => {}).then(f); fila.set(p, r); return r; };
  return {
    abre() {
      const ok = new Set(), t = setTimeout(() => { rede('Sem conexão com os dados salvos. Confira a internet.'); }, 10000);
      const ouve = (nome, usa) => db.collection(nome).onSnapshot(s => {
        usa(s.docs);
        if (!s.metadata.fromCache) { ok.add(nome); if (ok.size === 3) { clearTimeout(t); rede(''); } }
        if (!s.metadata.fromCache || s.docs.length) { if (nome === 'lanc') S.pronto = true; }
        desenha();
      }, () => { clearTimeout(t); S.erro = 'Não foi possível abrir os dados salvos. Feche e abra o aplicativo de novo.'; desenha(); });
      ouve('lanc', d => { S.lanc = new Map(d.map(x => [x.id, { ...x.data(), id: x.id }])); });
      ouve('quinz', d => { S.quinz = new Map(d.map(x => [x.id, x.data()])); });
      ouve('cfg', d => { S.cfg = d.find(x => x.id === 'geral')?.data() || {}; });
    },
    poe: (col, id, v) => uma(col + id, () => db.doc(`${col}/${id}`).set(v)),
    tira: (col, id) => uma(col + id, () => db.doc(`${col}/${id}`).delete())
  };
}
const rede = t => { $('#rede').hidden = !t; $('#rede').textContent = t; };
let pend = 0, tPend;
async function grava(col, id, v) {
  const m = col === 'cfg' ? null : S[col], antes = m ? m.get(id) : S.cfg;
  if (m) v ? m.set(id, col === 'lanc' ? { ...v, id } : v) : m.delete(id); else S.cfg = v;
  desenha();
  pend++; clearTimeout(tPend); tPend = setTimeout(() => pend && rede('Ainda não salvou: internet fraca. Não feche o aplicativo.'), 5000);
  try { v ? await loja.poe(col, id, v) : await loja.tira(col, id); return true; }
  catch {
    if (m) antes ? m.set(id, antes) : m.delete(id); else S.cfg = antes;
    desenha(); toast('Não salvou.', 'Tentar de novo', () => grava(col, id, v)); return false;
  }
  finally { pend--; if (!pend) { clearTimeout(tPend); rede(''); } }
}

const lista = () => [...S.lanc.values()];
const daQ = q => lista().filter(x => C.qDe(x.data) === q);
const fechada = q => !!S.quinz.get(q)?.fechada;
function ultimoKm(ate, menos) { // maior km final lançado até a data
  let k = null; for (const x of S.lanc.values()) if (x.id !== menos && x.fim > 0 && x.data <= ate && x.fim > (k || 0)) k = x.fim; return k;
}
function kmAntes(q) { const i = C.qInfo(q); let k = null; for (const x of S.lanc.values()) if (x.fim > 0 && x.data < i.ini && x.fim > (k || 0)) k = x.fim; return k; }
function mediaFora(q) {
  const g = {}; for (const x of S.lanc.values()) (g[C.qDe(x.data)] ||= []).push(x);
  let km = 0, l = 0; for (const k in g) if (k !== q) { const o = C.calc(g[k]); if (o.km && o.litros) { km += o.km; l += o.litros; } }
  return l ? km / l : null;
}
const ddmm = d => d.slice(8, 10) + '/' + d.slice(5, 7);
const semana = d => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('pt-BR', { weekday: 'long' }); };

// ---------- telas ----------
function topo() {
  const i = C.qInfo(U.q), h = hoje(), at = C.qDe(h);
  $('#q-per').textContent = i.periodo; $('#q-nome').textContent = `${i.nome} de ${i.ano}`;
  $('#p-ini').textContent = 'dia ' + i.dIni; $('#p-fim').textContent = 'dia ' + i.dFim;
  const dia = +h.slice(8, 10), falta = i.dFim - dia;
  const p = U.q === at ? (dia - i.dIni) / (i.dias - 1) : U.q < at ? 1 : 0;
  $('#cam').style.left = `calc((100% - ${innerWidth >= 800 ? 170 : 136}px) * ${p.toFixed(3)})`;
  $('#p-meio').textContent = fechada(U.q) ? 'Quinzena fechada' : U.q === at ? (falta === 0 ? 'Fecha hoje' : falta === 1 ? 'Falta 1 dia' : `Faltam ${falta} dias`) : U.q < at ? 'Falta fechar' : 'Ainda não começou';
  const k = ultimoKm('9999'), o = $('#odo'); o.hidden = !k;
  if (k) { o.innerHTML = `<i role="img" aria-label="Último km ${n0(k)}">${String(Math.round(k)).split('').map(d => `<u>${d}</u>`).join('')}</i>km`; }
}
const contaHtml = o => `<div class="conta"><div><small>Frete</small><b>${rs(o.frete)}</b></div><div><small>Despesas</small><b>${rs(o.total)}</b></div>
  <div class="r"><small>${!o.temFrete && o.n ? 'Falta lançar o frete' : fechada(U.q) ? 'Resultado' : 'Resultado até agora'}</small><b class="${o.resultado < 0 ? 'neg' : ''}">${rs(o.resultado)}</b></div></div>`;

function linha(x) {
  let b, s, e = '', v = '';
  if (x.t === 'viagem') { b = x.destino || 'Viagem'; s = x.ini && x.fim ? `${n0(x.ini)} a ${n0(x.fim)} · ${n0(x.fim - x.ini)} km` : 'sem km'; x.frete > 0 ? e = '+ ' + rs(x.frete) : (e = 'sem frete', v = 'vaz'); }
  if (x.t === 'comb') { b = 'Diesel' + (x.local ? ' · ' + x.local : ''); s = `${nd(x.litros, 2)} L a R$ ${nd(x.valor / x.litros, 3)} · ${PAG[x.pag]}`; e = '− ' + rs(x.valor); }
  if (x.t === 'desp') { b = x.obs || x.cat; s = [x.obs && x.cat, PAG[x.pag]].filter(Boolean).join(' · '); e = '− ' + rs(x.valor); }
  if (x.t === 'frete') { b = 'Frete' + (x.obs ? ' · ' + x.obs : ''); s = 'Recebimento'; e = '+ ' + rs(x.valor); }
  if (x.t === 'resumo') { const o = C.calc([x]); b = x.destino || 'Totais da quinzena'; s = `Quinzena inteira · ${n0(o.km)} km · ${nd(o.litros, 0)} L`; e = rs(o.resultado); }
  return `<button class="lan" id="b-${esc(x.id)}" data-edita="${esc(x.id)}">${ic(IC[x.t])}<span><b>${esc(b)}</b><small>${esc(s)}</small></span><em class="${v}">${esc(e)}</em></button>`;
}

function telaLancar() {
  const l = daQ(U.q), o = C.calc(l), fe = fechada(U.q), at = C.qDe(hoje());
  const ant = C.qAnda(at, -1), lembra = U.q === at && !fechada(ant) && daQ(ant).length;
  l.sort((a, b) => a.data === b.data ? (b.em || 0) - (a.em || 0) : a.data < b.data ? 1 : -1);
  let dia = '';
  const itens = l.map(x => { const d = x.t === 'resumo' ? 'Digitada pelos totais' : `${ddmm(x.data)}, ${semana(x.data)}`, c = d !== dia ? `<p class="dia">${d}</p>` : ''; dia = d; return c + linha(x); }).join('');
  return `<div class="lado"><div>
    ${lembra ? `<div class="aviso am"><p><b>A quinzena de ${C.qInfo(ant).periodo} ainda não foi fechada.</b></p><button class="bt" id="b-lembra" data-ir="${ant}">Conferir e fechar</button></div>` : ''}
    ${fe ? `<div class="aviso"><p><b>Esta quinzena está fechada.</b> Para mexer nos lançamentos, reabra.</p><button class="bt" id="b-reabre" data-ac="reabre">Reabrir quinzena</button></div>` : `<div class="quad">${['viagem', 'comb', 'desp', 'frete'].map(t => `<button id="n-${t}" data-novo="${t}">${ic(IC[t])}${TIT[t]}</button>`).join('')}</div>`}
    ${contaHtml(o)}</div>
    <div><h2>Lançamentos</h2>${itens || `<p class="vazio">Nada lançado de ${C.qInfo(U.q).periodo}. Toque em Viagem, Combustível, Despesa ou Frete para começar.</p>`}</div></div>`;
}

const dl = a => `<dl>${a.filter(Boolean).map(([t, v, c]) => `<div class="${c || ''}"><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
function telaFechamento() {
  const l = daQ(U.q), o = C.calc(l), i = C.qInfo(U.q), fe = S.quinz.get(U.q);
  if (!o.n) return `<h2>Sem lançamentos</h2><p>Nada foi lançado de ${i.periodo}/${i.ano}.</p><div class="bts"><button class="bt p" id="b-lan" data-aba="lancar">Lançar agora</button><button class="bt l" id="b-tot" data-novo="resumo">Digitar só os totais da quinzena</button></div>`;
  const av = C.confere(o, kmAntes(U.q), mediaFora(U.q)), [ra, rc, rf] = o.rot || ['à vista', 'cartão', 'FAT/DVD'];
  const mx = Math.max(1, ...o.cats.map(c => c[1]));
  return `<div class="res"><p>${o.temFrete ? (o.resultado < 0 ? 'Prejuízo da quinzena' : 'Resultado da quinzena') : 'Falta lançar o frete'}</p><strong class="${o.resultado < 0 ? 'neg' : ''}">${rs(o.resultado)}</strong>
    ${o.km && o.temFrete ? `<p>${n0(o.km)} km rodados: ganhou ${rs(o.frete / o.km)} e gastou ${rs(o.total / o.km)} por km</p>` : ''}</div>
    ${av.length ? `<div class="aviso"><p><b>${fe?.fechada ? 'Pontos para conferir' : 'Confira antes de fechar'}</b></p><ul>${av.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>` : ''}
    <div class="blocos">
      <section class="bl"><h2>Quilometragem</h2>${dl([['Destinos', o.destinos.join(', ') || '—'], ['Km inicial', o.kmIni ? n0(o.kmIni) : '—'], ['Km final', o.kmFim ? n0(o.kmFim) : '—'], ['Total', n0(o.km) + ' km', 't']])}</section>
      <section class="bl"><h2>Abastecimento</h2>${dl([['Litros', nd(o.litros, 2)], ['Valor do litro', o.preco ? 'R$ ' + nd(o.preco, 3) : '—'], ['Média', o.media ? nd(o.media, 2) + ' km/l' : '—'], ['Diesel ' + ra, rs(o.cAv)], ['Diesel ' + rc, rs(o.cCt)], ['Total', rs(o.combPago), 't']])}</section>
      <section class="bl"><h2>Despesas</h2>${dl([['À vista', rs(o.dAv)], ['Cartão', rs(o.dCt)], [rf, rs(o.dFat)], ['Total', rs(o.desp), 't']])}
        ${o.cats.map(([c, v]) => `<div class="cat"><p><span>${esc(c)}</span><b>${rs(v)}</b></p><div class="tr" style="width:${Math.max(1, v / mx * 100).toFixed(1)}%"></div></div>`).join('')}</section>
      <section class="bl"><h2>Fechamento</h2>${dl([['Frete', o.temFrete ? rs(o.frete) : 'falta lançar'], ['Diesel', rs(-o.combPago)], ['Despesas', rs(-o.desp)], ['Resultado', rs(o.resultado), 't']])}</section>
    </div>
    <div class="bts h">
      ${fe?.fechada ? `<button class="bt" id="b-reabre" data-ac="reabre">Reabrir quinzena</button>` : `<button class="bt p" id="b-fecha" data-ac="fecha">Fechar quinzena</button>`}
      <a class="bt" id="b-zap" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(C.texto(U.q, o, S.cfg))}">Enviar pelo WhatsApp</a>
      <button class="bt" id="b-copia" data-ac="copia">Copiar o fechamento</button>
      ${podeBaixar() ? `<button class="bt" id="b-xls" data-ac="excel" data-ano="${i.ano}">Planilha Excel de ${i.ano}</button>` : ''}
      ${fe?.fechada || o.temResumo ? '' : `<button class="bt l" id="b-tot" data-novo="resumo">Digitar só os totais da quinzena</button>`}
    </div>`;
}

function telaAno() {
  const g = {}; for (const x of S.lanc.values()) (g[C.qDe(x.data)] ||= []).push(x);
  const anos = [...new Set([+hoje().slice(0, 4), ...Object.keys(g).map(q => +q.slice(0, 4))])].sort();
  if (!anos.includes(U.ano)) U.ano = anos.at(-1);
  const qs = Object.keys(g).filter(q => q.startsWith(U.ano + '-')).sort().map(q => [q, C.calc(g[q])]);
  const s = f => qs.reduce((a, [, o]) => a + f(o), 0), km = s(o => o.km), lt = s(o => o.litros), res = C.r2(s(o => o.resultado)), falta = qs.filter(([, o]) => !o.temFrete);
  const mx = Math.max(1, ...qs.map(([, o]) => Math.abs(o.resultado)));
  return `${anos.length > 1 ? `<div class="anos">${anos.map(a => `<button id="ano-${a}" data-ano-ver="${a}" aria-pressed="${a === U.ano}">${a}</button>`).join('')}</div>` : ''}
    ${qs.length ? `<div class="res"><p>Resultado de ${U.ano}, ${qs.length} ${qs.length === 1 ? 'quinzena' : 'quinzenas'}</p><strong class="${res < 0 ? 'neg' : ''}">${rs(res)}</strong>${falta.length ? `<p>Conta com a despesa, mas ainda sem o frete, de ${falta.map(([q]) => C.qInfo(q).periodo).join(' e ')}.</p>` : ''}</div>
    <div class="lado"><div>${dl([['Frete', rs(s(o => o.frete))], ['Diesel', rs(s(o => o.combPago))], ['Outras despesas', rs(s(o => o.desp))], ['Km rodados', n0(km) + ' km'], ['Diesel usado', nd(lt, 0) + ' litros'], ['Média do ano', lt && km ? nd(km / lt, 2) + ' km/l' : '—']])}</div>
    <div>${qs.map(([q, o]) => `<button class="qz" id="z-${q}" data-ir="${q}"><b>${C.qInfo(q).curto}${fechada(q) ? '<small>fechada</small>' : ''}</b><span class="bar"><i class="${o.resultado < 0 ? 'n' : ''}" style="width:${(o.temFrete ? Math.abs(o.resultado) / mx * 100 : 0).toFixed(1)}%"></i></span><em class="${o.resultado < 0 && o.temFrete ? 'neg' : ''}">${o.temFrete ? rs(o.resultado) : 'falta o frete'}</em></button>`).join('')}</div></div>`
    : `<h2>Nada lançado em ${U.ano}</h2><p>Quando houver lançamentos, cada quinzena aparece aqui com o resultado.</p>`}
    <h2>Planilha e cópia de segurança</h2>
    <p>${loja?.local ? 'Os dados ficam só neste celular. Salve uma cópia sempre que fechar a quinzena.' : 'Os dados ficam guardados na conta. A cópia serve para levar tudo para outro celular.'}</p>
    <div class="bts h">
      ${podeBaixar() ? `<button class="bt p" id="b-xls" data-ac="excel" data-ano="${U.ano}" ${qs.length ? '' : 'disabled'}>Planilha Excel de ${U.ano}</button><button class="bt" id="b-bkp" data-ac="copiaSeg">Salvar cópia de segurança</button>` : ''}
      <button class="bt" id="b-rest" data-ac="restaura">Trazer cópia de segurança</button>
      <button class="bt" id="b-cfg" data-ac="cfg">Nome e placa: ${esc([S.cfg.nome, S.cfg.placa].filter(Boolean).join(', ') || 'preencher')}</button>
    </div>
    <claude-share hidden><button class="bt" style="margin-top:10px">Compartilhar este aplicativo</button></claude-share>`;
}

function desenha() {
  topo();
  $$('nav button').forEach(b => b.dataset.aba === U.aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const t = $('#tela'), foco = t.contains(document.activeElement) ? document.activeElement.id : '';
  if (S.erro) { t.innerHTML = `<h2>Dados indisponíveis</h2><p>${esc(S.erro)}</p>`; return; }
  if (!S.pronto) return;
  t.innerHTML = { lancar: telaLancar, fechamento: telaFechamento, ano: telaAno }[U.aba]();
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}
const vai = (aba, q) => { U.aba = aba; if (q) { U.q = q; U.ano = +q.slice(0, 4); } desenha(); scrollTo(0, 0); };

// ---------- formulários ----------
const cp = (id, rot, o = {}) => `<div class="cp"><label for="f-${id}">${rot}</label><input id="f-${id}" name="${id}" autocomplete="off" ${o.data ? 'type="date"' : `type="text" inputmode="${o.txt ? 'text' : 'decimal'}"`} ${o.txt ? 'autocapitalize="sentences"' : ''} ${o.ph ? `placeholder="${o.ph}"` : ''} ${o.list ? `list="${o.list}"` : ''}>${o.dica ? `<small id="d-${id}">${o.dica}</small>` : ''}</div>`;
const seg = (nome, rot, ops) => `<div class="cp"><label id="l-${nome}">${rot}</label><div class="${ops.length > 4 ? 'chips' : 'seg'}" role="group" aria-labelledby="l-${nome}">${ops.map(([v, t]) => `<button type="button" data-op="${nome}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div></div>`;
const FORM = {
  viagem: () => {
    const usa = new Map(); lista().filter(x => x.t === 'viagem' && x.destino).sort((a, b) => a.data < b.data ? 1 : -1).forEach(x => usa.set(x.destino.toLowerCase(), usa.get(x.destino.toLowerCase()) || x.destino));
    const r = [...usa.values()].slice(0, 6);
    return cp('destino', 'Para onde foi?', { txt: 1, ph: 'Cidade' }) + (r.length ? `<div class="chips">${r.map(d => `<button type="button" data-dest="${esc(d)}">${esc(d)}</button>`).join('')}</div>` : '')
      + `<div class="duo">${cp('ini', 'Km inicial')}${cp('fim', 'Km final')}</div>` + cp('frete', 'Frete desta viagem', { ph: 'R$', dica: 'Se ainda não sabe, deixe em branco e coloque depois.' }) + cp('data', 'Data', { data: 1 });
  },
  comb: () => `<div class="duo">${cp('litros', 'Litros')}${cp('preco', 'Preço do litro', { ph: 'R$' })}</div>` + cp('valor', 'Valor total', { ph: 'R$', dica: 'Preencha dois dos três: o aplicativo calcula o outro.' }) + seg('pag', 'Como pagou?', [['av', 'À vista'], ['ct', 'Cartão']]) + cp('local', 'Posto ou cidade (se quiser)', { txt: 1 }) + cp('data', 'Data', { data: 1 }),
  desp: () => cp('valor', 'Quanto gastou?', { ph: 'R$' }) + cp('obs', 'Com o quê?', { txt: 1, ph: 'Ex.: almoço, troca de óleo' }) + seg('cat', 'Tipo', C.CATS.map(c => [c, c])) + seg('pag', 'Como pagou?', [['av', 'À vista'], ['ct', 'Cartão'], ['fat', 'FAT/DVD']]) + cp('data', 'Data', { data: 1 }),
  frete: () => cp('valor', 'Valor recebido', { ph: 'R$', dica: 'Use quando o frete vem somado da quinzena. Se já colocou o frete na viagem, não repita aqui.' }) + cp('obs', 'De quem ou de qual carga (se quiser)', { txt: 1 }) + cp('data', 'Data', { data: 1 }),
  resumo: () => {
    const [ra, rc, rf] = U.form?.velho?.rot || ['à vista', 'cartão', 'FAT/DVD'];
    return `<p style="margin-top:8px">Uma linha da planilha: os totais de ${C.qInfo(U.form.q).periodo}.</p>` + cp('destino', 'Destinos', { txt: 1 }) + `<div class="duo">${cp('ini', 'Km inicial')}${cp('fim', 'Km final')}${cp('litros', 'Litros')}${cp('preco', 'Preço médio do litro')}${cp('cAv', 'Diesel ' + ra)}${cp('cCt', 'Diesel ' + rc)}${cp('dAv', 'Despesas à vista')}${cp('dCt', 'Despesas cartão')}${cp('dFat', 'Despesas ' + rf)}${cp('frete', 'Frete')}</div>`;
  },
  cfg: () => cp('nome', 'Nome do motorista', { txt: 1 }) + cp('placa', 'Placa ou nome do caminhão', { txt: 1, dica: 'Aparecem no fechamento e na planilha.' })
};
const KM = ['ini', 'fim'], DIN = ['valor', 'frete', 'cAv', 'cCt', 'dAv', 'dCt', 'dFat'];
const poeNum = (id, v) => v == null || v === '' ? '' : KM.includes(id) ? n0(v) : id === 'preco' ? nd(v, 3) : id === 'litros' ? Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 }) : nd(v, 2);
const el = id => document.getElementById('f-' + id), val = id => num(el(id)?.value, id === 'preco');

function abreForm(tipo, x, guardado) {
  const f = U.form = { tipo, id: x?.id || null, q: x ? C.qDe(x.data || hoje()) : U.q, velho: x || null, op: {}, auto: {}, dataMexida: !!x };
  const h = hoje(), at = C.qDe(h), i = C.qInfo(f.q);
  const v = x ? { ...x } : { data: f.q === at ? h : f.q < at ? i.fim : i.ini };
  if (!x) {
    if (tipo === 'viagem') { v.ini = ultimoKm(v.data); f.iniAuto = true; }
    if (tipo === 'resumo') v.ini = kmAntes(f.q);
    if (tipo === 'cfg') Object.assign(v, S.cfg);
  }
  if (tipo === 'comb') { f.op.pag = x?.pag; if (x) { v.preco = x.preco || x.valor / x.litros; f.auto.valor = true; } }
  if (tipo === 'desp') { f.op.pag = x?.pag; f.op.cat = x?.cat; f.catMao = !!x; }
  const d = $('#dlg');
  d.innerHTML = `<form novalidate><div class="dt"><h2 id="dlg-t">${tipo === 'cfg' ? 'Nome e placa' : (x ? 'Editar: ' : '') + TIT[tipo]}</h2><button type="button" data-ac="sai" aria-label="Fechar sem salvar">${ic(IC.x)}</button></div>
    ${FORM[tipo]()}<p class="viva" id="viva" aria-live="polite"></p><p class="erro" id="erro" role="alert" hidden></p>
    <div class="bts"><button class="bt p" id="f-salva">Salvar</button>${x && tipo !== 'cfg' ? '<button type="button" class="bt l neg" data-ac="apaga">Apagar este lançamento</button>' : ''}</div></form>`;
  for (const c of d.querySelectorAll('input')) c.value = c.type === 'date' ? v.data : c.inputMode === 'text' ? v[c.name] || '' : poeNum(c.name, v[c.name]);
  if (guardado) { Object.assign(f, guardado.f); for (const [k, y] of guardado.v) if (el(k)) el(k).value = y; }
  marca(); viva();
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  if (!x && !guardado) (tipo === 'viagem' || tipo === 'cfg' || tipo === 'resumo' ? el(tipo === 'cfg' ? 'nome' : 'destino') : el(tipo === 'comb' ? 'litros' : 'valor'))?.focus();
}
const marca = () => $$('#dlg [data-op]').forEach(b => b.setAttribute('aria-pressed', U.form.op[b.dataset.op] === b.dataset.v));
function erro(t, campo) { const e = $('#erro'); e.hidden = !t; e.textContent = t || ''; if (t) { campo && el(campo)?.focus(); e.scrollIntoView({ block: 'nearest' }); } }

function viva() {
  const f = U.form, t = $('#viva'); if (!f || !t) return; let s = '';
  if (f.tipo === 'viagem' || f.tipo === 'resumo') {
    const a = val('ini'), b = val('fim');
    if (a && b) s = b > a ? `${n0(b - a)} km rodados.` + (f.tipo === 'viagem' && b - a > 4000 ? ' É muito para uma viagem: confira o km.' : '') : 'O km final está menor que o inicial.';
    if (f.tipo === 'resumo') { const x = lerResumo(), o = C.calc([x]); if (o.litros && o.km) s += ` Média ${nd(o.media, 2)} km/l.`; if (o.total || o.frete) s += ` Despesa total ${rs(o.total)}. Resultado ${rs(o.resultado)}.`; }
  }
  if (f.tipo === 'comb') { const l = val('litros'), v = val('valor'), p = val('preco'); if (l && v) s = `${nd(l, 2)} litros = ${rs(v)}.` + (l > 1500 ? ' Confira os litros.' : '') + (p && (p < 3 || p > 12) ? ' Confira o preço do litro.' : ''); }
  if (f.tipo === 'desp' && f.op.cat && !f.catMao) s = `Classificado como ${f.op.cat}.`;
  t.textContent = s;
}
const lerResumo = () => { const o = { t: 'resumo', data: C.qInfo(U.form.q).ini, destino: el('destino').value.trim() }; for (const k of [...KM, 'litros', 'preco', ...DIN.slice(1)]) { const n = val(k); if (n != null) o[k] = n; } if (U.form.velho?.rot) o.rot = U.form.velho.rot; return o; };

$('#dlg').addEventListener('input', e => {
  const f = U.form, k = e.target.name; if (!f) return; erro('');
  if (KM.includes(k)) { const dg = e.target.value.replace(/\D/g, ''); e.target.value = dg ? n0(dg) : ''; if (k === 'ini') f.iniAuto = false; }
  if (k === 'data') { f.dataMexida = true; if (f.tipo === 'viagem' && f.iniAuto && e.target.value) el('ini').value = poeNum('ini', ultimoKm(e.target.value, f.id)); }
  if (f.tipo === 'comb' && ['litros', 'preco', 'valor'].includes(k)) {
    const l = val('litros'), p = val('preco'), v = val('valor'); f.auto[k] = false;
    const fazV = () => { el('valor').value = poeNum('valor', l * p); f.auto.valor = true; }, fazP = () => { el('preco').value = poeNum('preco', v / l); f.auto.preco = true; };
    if (k === 'valor') { if (l && v) fazP(); else if (p && v && !l) { el('litros').value = poeNum('litros', C.r2(v / p)); } }
    else if (k === 'preco') { if (l && p) fazV(); }
    else if (l) { if (p && !f.auto.preco) fazV(); else if (v) fazP(); }
  }
  if (f.tipo === 'desp' && k === 'obs' && !f.catMao) { f.op.cat = C.classifica(e.target.value) || undefined; marca(); }
  viva();
});
$('#dlg').addEventListener('change', e => { const k = e.target.name, n = KM.includes(k) || e.target.inputMode === 'text' || e.target.type === 'date' ? null : val(k); if (n != null) e.target.value = poeNum(k, n); });
$('#dlg').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); const c = $$('#dlg input'); const p = c[c.indexOf(e.target) + 1]; p && p.type !== 'date' ? p.focus() : e.target.blur(); } });
$('#dlg').addEventListener('close', () => { U.form = null; });
$('#dlg').addEventListener('submit', async e => {
  e.preventDefault(); const f = U.form; if (!f) return;
  if (f.tipo === 'cfg') { grava('cfg', 'geral', { ...S.cfg, nome: el('nome').value.trim(), placa: el('placa').value.trim() }); $('#dlg').close(); return; }
  let x;
  if (f.tipo === 'resumo') {
    x = lerResumo();
    if (x.ini && x.fim && x.fim <= x.ini) return erro('O km final precisa ser maior que o inicial.', 'fim');
    if (!C.calc([x]).km && !C.calc([x]).total && !x.frete) return erro('Preencha pelo menos o km, uma despesa ou o frete.', 'ini');
  } else {
    let data = el('data').value; const h = hoje();
    if (!f.id && !f.dataMexida && f.q === C.qDe(h)) data = h;
    if (!/^20\d\d-\d\d-\d\d$/.test(data)) return erro('Escolha a data.', 'data');
    x = { t: f.tipo, data }; const n = k => { const v = val(k); return v > 0 ? v : null; };
    if (f.tipo === 'viagem') {
      x.destino = el('destino').value.trim(); if (!x.destino) return erro('Escreva o destino.', 'destino');
      const a = n('ini'), b = n('fim');
      if (b && !a) return erro('Falta o km inicial.', 'ini');
      if (b && b <= a) return erro('O km final precisa ser maior que o inicial.', 'fim');
      if (!b && !n('frete')) return erro('Coloque o km final.', 'fim');
      if (a && b) { x.ini = a; x.fim = b; } if (n('frete')) x.frete = C.r2(n('frete'));
    }
    if (f.tipo === 'comb') {
      if (!n('litros')) return erro('Coloque os litros.', 'litros'); if (!n('valor')) return erro('Coloque o preço do litro ou o valor total.', 'valor');
      if (!f.op.pag) return erro('Escolha como pagou.');
      Object.assign(x, { litros: n('litros'), valor: C.r2(n('valor')), pag: f.op.pag }); if (!f.auto.preco && n('preco')) x.preco = n('preco'); if (el('local').value.trim()) x.local = el('local').value.trim();
    }
    if (f.tipo === 'desp') {
      if (!n('valor')) return erro('Coloque o valor.', 'valor'); if (!f.op.pag) return erro('Escolha como pagou.');
      Object.assign(x, { valor: C.r2(n('valor')), cat: f.op.cat || 'Outros', pag: f.op.pag }); if (el('obs').value.trim()) x.obs = el('obs').value.trim();
    }
    if (f.tipo === 'frete') { if (!n('valor')) return erro('Coloque o valor.', 'valor'); x.valor = C.r2(n('valor')); if (el('obs').value.trim()) x.obs = el('obs').value.trim(); }
  }
  const q = C.qDe(x.data);
  if (fechada(q)) return erro(`A quinzena de ${C.qInfo(q).periodo} está fechada. Reabra na tela Fechamento para lançar nela.`);
  x.em = f.velho?.em || Date.now();
  const id = f.id || novoId(), mudou = q !== U.q; $('#dlg').close();
  if (mudou) U.q = q;
  if (await grava('lanc', id, x)) toast(mudou ? `Salvo na quinzena de ${C.qInfo(q).periodo}.` : 'Salvo.');
});

// ---------- arquivos ----------
const podeBaixar = () => loja?.local || !!downloads;
async function entrega(nome, dados, tipo) {
  if (!loja.local) {
    try { await downloads.save({ filename: nome, data: new Blob([dados], { type: tipo }) }); toast('Arquivo salvo.'); }
    catch (e) { if (e?.code !== 'declined') toast(e?.code === 'host_unavailable' ? 'Este celular não deixa salvar por aqui. Abra pelo navegador.' : 'Não foi possível salvar o arquivo.'); }
    return;
  }
  const f = new File([dados], nome, { type: tipo });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const TIPOS = ['viagem', 'comb', 'desp', 'frete', 'resumo'], NUMS = ['ini', 'fim', 'frete', 'litros', 'preco', 'valor', 'cAv', 'cCt', 'dAv', 'dCt', 'dFat', 'em'];
function limpa(x) { // aceita só o que o aplicativo conhece
  if (!x || !TIPOS.includes(x.t) || !/^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(x.data) || !/^[\w-]{1,60}$/.test(x.id)) return null;
  const o = { t: x.t, data: x.data }; for (const k of NUMS) if (Number.isFinite(x[k])) o[k] = x[k];
  for (const k of ['destino', 'obs', 'local', 'cat']) if (typeof x[k] === 'string') o[k] = x[k].slice(0, 200);
  if (PAG[x.pag]) o.pag = x.pag; if (Array.isArray(x.rot) && x.rot.length === 3) o.rot = x.rot.map(String);
  if ((o.t === 'comb' && !(o.litros > 0 && o.valor > 0)) || (['desp', 'frete'].includes(o.t) && !(o.valor > 0))) return null;
  return [x.id, o];
}
let trazer = null;
$('#arq').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (d.app !== CHAVE) throw 0;
    trazer = { l: d.lanc.map(limpa).filter(Boolean), q: Object.entries(d.quinz || {}).filter(([k, v]) => /^20\d\d-\d\d-[12]$/.test(k) && v?.fechada), cfg: d.cfg };
    pergunta('Trazer cópia de segurança', `O arquivo tem ${trazer.l.length} lançamentos. Eles entram junto com os que já estão aqui; os repetidos são trocados pelos do arquivo.`, 'Trazer', 'trazJa');
  } catch { toast('Esse arquivo não é uma cópia do Relatório de viagem.'); }
});
function pergunta(t, p, b, ac) { U.form = null; const d = $('#dlg'); d.innerHTML = `<div class="cx"><div class="dt"><h2 id="dlg-t">${esc(t)}</h2></div><p style="margin-top:12px">${esc(p)}</p><div class="bts"><button class="bt p" data-ac="${ac}">${esc(b)}</button><button class="bt" data-ac="sai">Cancelar</button></div></div>`; if (!d.open) d.showModal(); }

const AC = {
  sai() { $('#dlg').close(); },
  async apaga() { const { id, velho } = U.form; $('#dlg').close(); if (fechada(C.qDe(velho.data))) return; const { id: _, ...v } = velho; if (await grava('lanc', id, null)) toast('Apagado.', 'Desfazer', () => grava('lanc', id, v)); },
  fecha() {
    const av = C.confere(C.calc(daQ(U.q)), kmAntes(U.q), mediaFora(U.q));
    pergunta('Fechar quinzena', (av.length ? 'Ainda tem ponto para conferir: ' + av[0] + ' ' : '') + `Os lançamentos de ${C.qInfo(U.q).periodo} ficam travados. Dá para reabrir depois.`, av.length ? 'Fechar mesmo assim' : 'Fechar', 'fechaJa');
  },
  async fechaJa() { $('#dlg').close(); if (await grava('quinz', U.q, { fechada: true, em: Date.now() })) toast('Quinzena fechada.'); },
  async reabre() { if (await grava('quinz', U.q, null)) toast('Quinzena reaberta.'); },
  async copia() { try { await navigator.clipboard.writeText(C.texto(U.q, C.calc(daQ(U.q)), S.cfg)); toast('Copiado. É só colar na conversa.'); } catch { toast('Este celular não deixou copiar.'); } },
  excel(b) { const a = +b.dataset.ano; entrega(`Relatorio de viagem ${a}.xlsx`, Planilha.planilha(a, lista(), S.cfg), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); },
  copiaSeg() { entrega(`Copia relatorio de viagem ${hoje()}.json`, JSON.stringify({ app: CHAVE, v: 1, lanc: lista(), quinz: Object.fromEntries(S.quinz), cfg: S.cfg }), 'application/json'); },
  restaura() { $('#arq').click(); },
  async trazJa() {
    const t = trazer; $('#dlg').close(); if (!t) return; trazer = null; let n = 0;
    for (const [id, x] of t.l) { if (!await grava('lanc', id, x)) return toast(`Parou no meio: entraram ${n} de ${t.l.length}. Traga o arquivo de novo.`); toast(`Trazendo ${++n} de ${t.l.length}…`); }
    for (const [q, v] of t.q) await grava('quinz', q, { fechada: true, em: Number(v.em) || Date.now() });
    if (t.cfg && !S.cfg.nome && !S.cfg.placa && (t.cfg.nome || t.cfg.placa)) await grava('cfg', 'geral', { nome: String(t.cfg.nome || ''), placa: String(t.cfg.placa || '') });
    toast(`${n} lançamentos trazidos.`);
  },
  cfg() { abreForm('cfg'); }
};
let tToast, acToast;
function toast(t, b, f) { const e = $('#toast'), onde = $('#dlg').open ? $('#dlg') : document.body; onde.append(e); e.hidden = false; e.innerHTML = `<span>${esc(t)}</span>${b ? `<button data-toast>${esc(b)}</button>` : ''}`; acToast = f; clearTimeout(tToast); tToast = setTimeout(() => { e.hidden = true; }, b ? 9000 : 3200); }

document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) { if (e.target === $('#dlg') && !U.form) $('#dlg').close(); return; }
  const d = b.dataset;
  if (d.toast !== undefined) { $('#toast').hidden = true; acToast?.(); }
  else if (b.id === 'q-ant' || b.id === 'q-pro') { U.q = C.qAnda(U.q, b.id === 'q-ant' ? -1 : 1); U.ano = +U.q.slice(0, 4); if (U.aba === 'ano') U.aba = 'fechamento'; desenha(); }
  else if (d.aba) vai(d.aba);
  else if (d.ir) vai('fechamento', d.ir);
  else if (d.anoVer) { U.ano = +d.anoVer; desenha(); }
  else if (d.novo) { if (S.pronto) abreForm(d.novo); }
  else if (d.edita) { const x = S.lanc.get(d.edita); if (x) fechada(C.qDe(x.data)) ? toast('Quinzena fechada. Reabra para mexer.', 'Reabrir', AC.reabre) : abreForm(x.t, x); }
  else if (d.op) { U.form.op[d.op] = d.v; if (d.op === 'cat') U.form.catMao = true; marca(); viva(); erro(''); }
  else if (d.dest) { el('destino').value = d.dest; (el('fim').value ? el('frete') : el('fim')).focus(); }
  else if (d.ac) AC[d.ac]?.(b);
});
addEventListener('resize', topo);
let diaAberto = hoje();
document.addEventListener('visibilitychange', () => { if (document.hidden || hoje() === diaAberto) return; if (U.q === C.qDe(diaAberto) && !U.form) U.q = C.qDe(hoje()); diaAberto = hoje(); desenha(); });

// ---------- início ----------
const foto = () => ({ aba: U.aba, q: U.q, ano: U.ano, form: U.form && { tipo: U.form.tipo, id: U.form.id, q: U.form.q, f: { op: U.form.op, auto: U.form.auto, catMao: U.form.catMao, iniAuto: U.form.iniAuto, dataMexida: U.form.dataMexida }, v: $$('#dlg input').map(i => [i.name, i.value]) } });
async function inicia(d) {
  if (d?.q) Object.assign(U, { aba: d.aba, q: d.q, ano: d.ano });
  desenha();
  const noClaude = !!window.claude?.use, emQuadro = self !== top;
  if (noClaude || emQuadro) {
    const db = noClaude ? await window.claude.use('db') : null;
    if (!db) { S.erro = 'Entre na sua conta Claude para abrir os lançamentos salvos.'; return desenha(); }
    loja = lojaClaude(db); loja.abre();
    window.claude.use('downloads').then(x => { downloads = x; desenha(); });
  } else {
    loja = lojaLocal();
    try { await loja.abre(); } catch { S.erro = 'O navegador não deixou guardar dados. Saia da janela anônima e abra de novo.'; }
    desenha();
    const m = document.createElement('link'); m.rel = 'manifest'; m.href = 'manifest.json'; document.head.append(m);
    navigator.serviceWorker?.register('sw.js').catch(() => {});
  }
  if (d?.form) { const volta = () => { if (!S.pronto) return setTimeout(volta, 200); if (U.form) return; const x = d.form.id ? S.lanc.get(d.form.id) : null; if (d.form.id && !x) return; const q = U.q; U.q = d.form.q; abreForm(d.form.tipo, x, d.form); U.q = q; }; volta(); }
}
window.claude?.hot?.snapshot?.(foto);
window.claude?.hot?.ready ? window.claude.hot.ready(inicia) : inicia(window.claude?.hot?.data ?? {});
}
