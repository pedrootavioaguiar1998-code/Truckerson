{
const C = window.Calc, { rs, nd, n0, num } = C;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, hoje = () => iso(new Date());
const novoId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ic = p => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>`;
const IC = {
  viagem: 'M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.500 7 12 7 12zM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  comb: 'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 7h4v4H7zM14 12h2a2 2 0 0 1 2 2v3a1.500 1.500 0 0 0 3 0V9l-3-3',
  desp: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  frete: 'M3 6h18v12H3zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.500 9v0M17.500 15v0',
  resumo: 'M4 4h16v16H4zM4 9h16M9 9v11', x: 'M6 6l12 12M18 6L6 18', manda: 'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2'
};
const PAG = { av: 'À vista', ct: 'Cartão', fat: 'FAT/DVD' }; // fat: só em lançamento antigo
const TIT = { viagem: 'Viagem', comb: 'Combustível', desp: 'Despesa', frete: 'Frete', resumo: 'Totais da quinzena', conta: 'Conta a pagar', pagar: 'Pagar conta', manut: 'Aviso de manutenção', feito: 'Manutenção feita' };
const COL = { conta: 'conta', manut: 'manut' }, colDe = t => COL[t] || 'lanc';

// ---------- dados ----------
const S = { lanc: new Map(), quinz: new Map(), conta: new Map(), manut: new Map(), cfg: {}, pronto: false, erro: '' };
const U = { aba: 'lancar', q: C.qDe(hoje()), ano: +hoje().slice(0, 4), form: null };
let loja, downloads = null;
const CHAVE = 'relatorio-de-viagem';

function lojaLocal() {
  const grava = () => localStorage.setItem(CHAVE, JSON.stringify({ lanc: [...S.lanc.values()], quinz: Object.fromEntries(S.quinz), conta: [...S.conta.values()], manut: [...S.manut.values()], cfg: S.cfg }));
  return {
    local: true,
    async abre() {
      const d = JSON.parse(localStorage.getItem(CHAVE) || '{}');
      for (const c of ['lanc', 'conta', 'manut']) for (const x of d[c] || []) S[c].set(x.id, x);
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
        if (!s.metadata.fromCache) { ok.add(nome); if (ok.size === 5) { clearTimeout(t); rede(''); } }
        if (!s.metadata.fromCache || s.docs.length) { if (nome === 'lanc') S.pronto = true; }
        desenha();
      }, () => { clearTimeout(t); S.erro = 'Não foi possível abrir os dados salvos. Feche e abra o aplicativo de novo.'; desenha(); });
      for (const c of ['lanc', 'conta', 'manut']) ouve(c, d => { S[c] = new Map(d.map(x => [x.id, { ...x.data(), id: x.id }])); });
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
  if (m) v ? m.set(id, col === 'quinz' ? v : { ...v, id }) : m.delete(id); else S.cfg = v;
  desenha();
  pend++; clearTimeout(tPend); tPend = setTimeout(() => pend && rede('Ainda não salvou: internet fraca. Não feche o aplicativo.'), 5000);
  try { v ? await loja.poe(col, id, v) : await loja.tira(col, id); return true; }
  catch {
    if (m) antes ? m.set(id, antes) : m.delete(id); else S.cfg = antes;
    desenha(); toast('Não salvou.', 'Tentar de novo', async () => { if (await grava(col, id, v)) esquece(); }); return false;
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
// Viagem lançada na saída: fica em S.cfg.saida, fora das contas, até a chegada. Na chegada vira um lançamento com o mesmo id,
// e é ele existir que encerra a viagem: uma gravação só, sem sobrar pela metade se o celular desligar.
// Com q, só da quinzena em que saiu até a de hoje.
const emViagem = q => { const s = S.cfg.saida, at = C.qDe(hoje()); return s && !S.lanc.has(s.id) && (!q || q === at || q < at && q >= C.qDe(iso(new Date(s.em))) && !fechada(q)) ? s : null; };
const kmAgora = () => Math.max(ultimoKm('9999') || 0, emViagem()?.ini || 0) || null;
const ddmm = d => d.slice(8, 10) + '/' + d.slice(5, 7);
const comAno = (t, d) => t + (d.slice(0, 4) === hoje().slice(0, 4) ? '' : '/' + d.slice(0, 4)); // só diz o ano quando não é o de hoje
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
  const nA = S.pronto ? avisos().length : 0, bd = $('#bd'); bd.hidden = !nA; bd.textContent = nA; bd.setAttribute('aria-label', nA + ' para ver');
  const k = kmAgora(), o = $('#odo'); o.hidden = !k;
  if (k) { o.innerHTML = `<i role="img" aria-label="Último km ${n0(k)}">${String(Math.round(k)).split('').map(d => `<u>${d}</u>`).join('')}</i>km`; }
}
const contaHtml = o => `<div class="conta"><div><small>Frete</small><b>${rs(o.frete)}</b></div><div><small>Despesas</small><b>${rs(o.total)}</b></div>
  <div class="r"><small>${!o.temFrete && emViagem(U.q)?.frete ? 'O frete entra na chegada' : !o.temFrete && o.n ? 'Falta lançar o frete' : fechada(U.q) ? 'Resultado' : 'Resultado até agora'}</small><b class="${o.resultado < 0 ? 'neg' : ''}">${rs(o.resultado)}</b></div></div>`;

function linha(x) {
  let b, s, e = '', v = '';
  if (x.t === 'viagem') { b = x.destino || 'Viagem'; s = x.ini && x.fim ? `${n0(x.ini)} a ${n0(x.fim)} · ${n0(x.fim - x.ini)} km` : 'sem km'; x.frete > 0 ? e = '+ ' + rs(x.frete) : (e = 'sem frete', v = 'vaz'); if (x.rec === false) s += ' · a receber'; }
  if (x.t === 'comb') { b = 'Diesel' + (x.local ? ' · ' + x.local : ''); s = `${nd(x.litros, 2)} L a R$ ${nd(x.valor / x.litros, 3)} · ${PAG[x.pag]}`; e = '− ' + rs(x.valor); }
  if (x.t === 'desp') { b = x.obs || x.cat; s = [x.obs && x.cat, PAG[x.pag]].filter(Boolean).join(' · '); e = '− ' + rs(x.valor); }
  if (x.t === 'frete') { b = 'Frete' + (x.obs ? ' · ' + x.obs : ''); s = x.rec === false ? 'A receber' : 'Recebido'; e = '+ ' + rs(x.valor); }
  if (x.t === 'resumo') { const o = C.calc([x]); b = x.destino || 'Totais da quinzena'; s = `Quinzena inteira · ${n0(o.km)} km · ${nd(o.litros, 0)} L`; e = rs(o.resultado); }
  return `<button class="lan" id="b-${esc(x.id)}" data-edita="${esc(x.id)}">${ic(IC[x.t])}<span><b>${esc(b)}</b><small>${esc(s)}</small></span><em class="${v}">${esc(e)}</em></button>`;
}

function telaLancar() {
  const l = daQ(U.q), o = C.calc(l), fe = fechada(U.q), at = C.qDe(hoje());
  const ant = C.qAnda(at, -1), lembra = U.q === at && !fechada(ant) && daQ(ant).length;
  l.sort((a, b) => a.data === b.data ? (b.em || 0) - (a.em || 0) : a.data < b.data ? 1 : -1);
  let dia = '';
  const itens = l.map(x => { const d = x.t === 'resumo' ? 'Digitada pelos totais' : `${ddmm(x.data)}, ${semana(x.data)}`, c = d !== dia ? `<p class="dia">${d}</p>` : ''; dia = d; return c + linha(x); }).join('');
  const avs = U.q === at ? avisos() : [], v = emViagem(U.q);
  return `<div class="lado"><div>
    ${U.q !== at ? `<button class="aviso am tira" id="b-hoje" data-aba="lancar"><b>Você está na quinzena de ${comAno(C.qInfo(U.q).periodo, U.q)}</b><span>Ir para hoje</span></button>` : noNavegador() ? `<button class="aviso am tira" id="b-inst" data-ac="instala"><b>${NO_IPHONE ? 'Instale para não perder os lançamentos' : 'Instale o aplicativo neste celular'}</b><span>Instalar</span></button>` : ''}
    ${v ? `<div class="aviso am emv"><button id="b-saida" data-ac="saida"><b>Em viagem: ${esc(v.destino)}</b><small>Saiu com ${n0(v.ini)} km${v.frete ? `, frete ${rs(v.frete)}` : ''}. <u>Corrigir</u></small></button><button class="bt" id="b-chegou" data-ac="chegou">Cheguei</button></div>` : ''}
    ${avs.length ? `<button class="aviso am tira" id="b-avs" data-aba="avisos"><b>${esc(avs[0])}</b><span>${avs.length > 1 ? `e mais ${avs.length - 1}` : 'Ver'}</span></button>` : ''}
    ${lembra ? `<div class="aviso am"><p><b>A quinzena de ${C.qInfo(ant).periodo} ainda não foi fechada.</b></p><button class="bt" id="b-lembra" data-ir="${ant}">Conferir e fechar</button></div>` : ''}
    ${fe ? `<div class="aviso"><p><b>Esta quinzena está fechada.</b> Para mexer nos lançamentos, reabra.</p><button class="bt" id="b-reabre" data-ac="reabre">Reabrir quinzena</button></div>` : `<div class="quad">${['viagem', 'comb', 'desp', 'frete'].map(t => `<button id="n-${t}" data-novo="${t}">${ic(IC[t])}${TIT[t]}</button>`).join('')}</div>`}
    ${contaHtml(o)}</div>
    <div><h2>Lançamentos</h2>${itens || `<p class="vazio">Nada lançado de ${C.qInfo(U.q).periodo}. Toque em Viagem, Combustível, Despesa ou Frete para começar.</p>`}</div></div>`;
}

const dl = a => `<dl>${a.filter(Boolean).map(([t, v, c]) => `<div class="${c || ''}"><dt>${esc(t)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
function telaFechamento() {
  const l = daQ(U.q), o = C.calc(l), i = C.qInfo(U.q), fe = S.quinz.get(U.q), v = emViagem(U.q);
  if (!o.n) return `<h2>Sem lançamentos</h2><p>Nada foi lançado de ${i.periodo}/${i.ano}.${v ? ` A viagem para ${esc(v.destino)} entra na conta quando tocar em Cheguei.` : ''}</p><div class="bts"><button class="bt p" id="b-lan" data-lan>Lançar agora</button><button class="bt l" id="b-tot" data-novo="resumo">Digitar só os totais da quinzena</button></div>`;
  const av = pontos(U.q), [ra, rc, rf] = o.rot || ['à vista', 'cartão', 'FAT/DVD'];
  const mx = Math.max(1, ...o.cats.map(c => c[1])), ver = t => `<button class="bt" id="b-ver" data-lan>${t}</button>`;
  return `<div class="res"><p>${o.temFrete ? (o.resultado < 0 ? 'Prejuízo da quinzena' : 'Resultado da quinzena') : v?.frete ? 'O frete entra na chegada' : 'Falta lançar o frete'}</p><strong class="${o.resultado < 0 ? 'neg' : ''}">${rs(o.resultado)}</strong>
    ${o.km && o.temFrete ? `<p>${n0(o.km)} km rodados: ganhou ${rs(o.frete / o.km)} e gastou ${rs(o.total / o.km)} por km</p>` : ''}</div>
    ${av.length ? `<div class="aviso"><p><b>${fe?.fechada ? 'Pontos para conferir' : 'Confira antes de fechar'}</b></p><ul>${av.map(a => `<li>${esc(a)}</li>`).join('')}</ul>${fe?.fechada ? '' : ver('Arrumar nos lançamentos')}</div>` : ''}
    <div class="blocos">
      <section class="bl"><h2>Quilometragem</h2>${dl([['Destinos', o.destinos.join(', ') || '—'], ['Km inicial', o.kmIni ? n0(o.kmIni) : '—'], ['Km final', o.kmFim ? n0(o.kmFim) : '—'], ['Total', n0(o.km) + ' km', 't']])}</section>
      <section class="bl"><h2>Abastecimento</h2>${dl([['Litros', nd(o.litros, 2)], ['Valor do litro', o.preco ? 'R$ ' + nd(o.preco, 3) : '—'], ['Média', o.media ? nd(o.media, 2) + ' km/l' : '—'], ['Diesel ' + ra, rs(o.cAv)], ['Diesel ' + rc, rs(o.cCt)], ['Total', rs(o.combPago), 't']])}</section>
      <section class="bl"><h2>Despesas</h2>${dl([['À vista', rs(o.dAv)], ['Cartão', rs(o.dCt)], o.dFat ? [rf, rs(o.dFat)] : null, ['Total', rs(o.desp), 't']])}
        ${o.cats.map(([c, v]) => `<div class="cat"><p><span>${esc(c)}</span><b>${rs(v)}</b></p><div class="tr" style="width:${Math.max(1, v / mx * 100).toFixed(1)}%"></div></div>`).join('')}</section>
      <section class="bl"><h2>Fechamento</h2>${dl([['Frete', o.temFrete ? rs(o.frete) : v?.frete ? 'na chegada' : 'falta lançar'], ['Diesel', rs(-o.combPago)], ['Despesas', rs(-o.desp)], ['Resultado', rs(o.resultado), 't'], o.receber ? ['Frete ainda a receber', rs(o.receber)] : null])}</section>
    </div>
    <div class="bts h">
      ${fe?.fechada ? `<button class="bt" id="b-reabre" data-ac="reabre">Reabrir quinzena</button>` : `<button class="bt p" id="b-fecha" data-ac="fecha">Fechar quinzena</button>`}
      ${av.length && !fe?.fechada ? '' : ver('Ver os lançamentos')}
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
    ${qs.length ? destinosHtml(lista().filter(x => x.data.startsWith(U.ano + '-'))) : ''}
    <h2>Planilha e cópia de segurança</h2>
    <p>${loja?.local ? 'Os dados ficam só neste celular. ' + (S.cfg.copia ? `Última cópia: ${new Date(S.cfg.copia).toLocaleDateString('pt-BR')}.` : 'Nenhuma cópia foi salva ainda.') : 'Os dados ficam guardados na conta. A cópia serve para levar tudo para outro celular.'}</p>
    <div class="bts h">
      ${podeBaixar() ? `<button class="bt p" id="b-xls" data-ac="excel" data-ano="${U.ano}" ${qs.length ? '' : 'disabled'}>Planilha Excel de ${U.ano}</button><button class="bt" id="b-bkp" data-ac="copiaSeg">Salvar cópia de segurança</button>` : ''}
      <button class="bt" id="b-rest" data-ac="restaura">Trazer cópia de segurança</button>
    </div>
    <claude-share hidden><button class="bt" style="margin-top:10px">Compartilhar este aplicativo</button></claude-share>`;
}

// ---------- avisos ----------
const contas = () => C.aPagar([...S.conta.values()], lista(), hoje());
const revisoes = () => { const km = kmAgora(); return [...S.manut.values()].map(m => ({ m, ...C.manut(m, km) })).sort((a, b) => a.falta - b.falta); };
const quando = p => p.dias < -1 ? `venceu há ${-p.dias} dias` : p.dias === -1 ? 'venceu ontem' : p.dias === 0 ? 'vence hoje' : p.dias === 1 ? 'vence amanhã' : p.dias <= 35 ? `vence em ${p.dias} dias` : `vence em ${ddmm(p.venc)}/${p.venc.slice(0, 4)}`;
const nomeParc = p => p.c.desc + (p.n > 1 ? ` (${p.k} de ${p.n})` : '');
function semCopia() { // dias sem cópia; só importa quando os dados estão presos no celular
  if (!loja?.local || !S.lanc.size) return 0;
  const base = S.cfg.copia || Math.min(...lista().map(x => x.em || Date.now()));
  const d = Math.floor((Date.now() - base) / 864e5); return d > 20 ? d : 0;
}
const txtCopia = d => S.cfg.copia ? `Faz ${d} dias que não salva a cópia de segurança` : 'Nenhuma cópia de segurança foi salva ainda';
function avisos() {
  const l = contas().filter(p => p.dias <= 3).map(p => `${nomeParc(p)}: ${quando(p)}, ${rs(p.c.valor)}`);
  for (const r of revisoes()) if (r.nivel) l.push(`${r.m.nome}: ${r.nivel === 2 ? (r.falta === 0 ? 'chegou a hora' : `passou ${n0(-r.falta)} km`) : `faltam ${n0(r.falta)} km`}`);
  const c = semCopia(); if (c) l.push(txtCopia(c));
  return l;
}
function pontos(q) { // o que conferir antes de fechar, com as contas que vencem dentro da quinzena
  const i = C.qInfo(q);
  return [...C.confere(C.calc(daQ(q)), kmAntes(q), mediaFora(q), fechada(q) ? null : emViagem(q)), ...C.parcelas([...S.conta.values()], lista()).filter(p => !p.paga && p.venc >= i.ini && p.venc <= i.fim).map(p => `${nomeParc(p)}, de ${rs(p.c.valor)}, vence em ${ddmm(p.venc)} e não está paga.`)];
}
function telaAvisos() {
  const p = contas(), r = C.aReceber(lista()), m = revisoes(), h = hoje(), sc = semCopia(), km = kmAgora();
  const tot = p.filter(x => x.dias <= 30).reduce((s, x) => s + x.c.valor, 0), rec = r.reduce((s, x) => s + C.valFrete(x), 0);
  const ha = x => { const d = C.dias(x.data, h); return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`; };
  return `${sc ? `<div class="aviso am"><p><b>${txtCopia(sc)}.</b> Se o celular quebrar, os lançamentos se perdem.</p><button class="bt" id="b-bkp2" data-ac="copiaSeg">Salvar cópia agora</button></div>` : ''}
    <div class="lado"><div>
    <div class="sec"><h2>A pagar</h2><button id="n-conta" data-novo="conta">Nova conta</button></div>
    ${p.map(x => `<div class="pen"><button id="c-${esc(x.c.id)}-${x.k}" data-conta="${esc(x.c.id)}"><b>${esc(nomeParc(x))}</b><small>${rs(x.c.valor)}</small><small class="${x.dias < 0 ? 'neg' : ''}">${quando(x)}${x.dias <= 35 ? ', ' + ddmm(x.venc) : ''}</small></button><button id="p-${esc(x.c.id)}-${x.k}" data-paga="${esc(x.c.id)}" data-k="${x.k}">Paguei</button></div>`).join('') || '<p class="vazio">Nenhuma conta em aberto. Cadastre parcelas, faturas e prestações para ser avisado antes de vencer.</p>'}
    ${tot ? `<p class="nota">Até daqui a 30 dias: <b>${rs(tot)}</b>. A conta entra nas despesas quando você toca em Paguei.</p>` : ''}
    <div class="sec"><h2>A receber</h2></div>
    ${r.map(x => `<div class="pen"><button id="r-${esc(x.id)}" data-edita="${esc(x.id)}"><b>${esc(x.destino || x.obs || 'Frete')}</b><small>${rs(C.valFrete(x))}</small><small>${ddmm(x.data)}, ${ha(x)}</small></button><button id="k-${esc(x.id)}" data-recebe="${esc(x.id)}">Recebi</button></div>`).join('') || '<p class="vazio">Nenhum frete pendente. Ao lançar um frete, marque "Ainda não" se o dinheiro não caiu.</p>'}
    ${r.length > 1 ? `<p class="nota">Total a receber: <b>${rs(rec)}</b></p>` : ''}
    </div><div>
    <div class="sec"><h2>Manutenção</h2><button id="n-manut" data-novo="manut">Novo aviso</button></div>
    ${m.map(x => `<div class="pen"><button id="m-${esc(x.m.id)}" data-manut="${esc(x.m.id)}"><b>${esc(x.m.nome)}</b><small class="${x.nivel === 2 ? 'neg' : ''}">${x.falta < 0 ? `Passou ${n0(-x.falta)} km` : x.falta === 0 ? 'Chegou a hora' : `Faltam ${n0(x.falta)} km`}</small><small>a cada ${n0(x.m.cada)} km, última em ${n0(x.m.ultimo)}</small><div class="uso"><i class="${x.nivel === 2 ? 'n' : ''}" style="width:${(x.uso * 100).toFixed(0)}%"></i></div></button><button id="f-${esc(x.m.id)}" data-feito="${esc(x.m.id)}">Fiz</button></div>`).join('') || '<p class="vazio">Cadastre a troca de óleo, os filtros e os pneus. O aplicativo avisa quando o km estiver chegando.</p>'}
    ${m.length && km ? `<p class="nota">Conta pelo último km lançado: ${n0(km)}.</p>` : ''}
    </div></div>`;
}
function destinosHtml(l) {
  const d = C.porDestino(l), mx = Math.max(.01, ...d.l.map(x => Math.abs(x.porKm))), fora = [];
  if (d.semFrete) fora.push(`${d.semFrete} ${d.semFrete === 1 ? 'viagem sem frete ficou' : 'viagens sem frete ficaram'} de fora.`);
  if (d.semGasto) fora.push(`${d.semGasto} ${d.semGasto === 1 ? 'viagem ficou' : 'viagens ficaram'} de fora porque a quinzena não tem despesa lançada.`);
  return `<h2>Lucro por destino</h2>${d.l.map(x => `<div class="ds"><p><b>${esc(x.nome)}</b><em class="${x.porKm < 0 ? 'neg' : ''}">${rs(x.porKm)} por km</em></p><small>${x.n} ${x.n === 1 ? 'viagem' : 'viagens'}, ${n0(x.km)} km. Frete ${rs(x.frete)}, sobrou ${rs(x.lucro)}</small><div class="tr ${x.porKm < 0 ? 'n' : ''}" style="width:${Math.max(1, Math.abs(x.porKm) / mx * 100).toFixed(1)}%"></div></div>`).join('') || '<p>Aparece aqui quando houver viagens lançadas uma a uma, com km e frete.</p>'}
    ${d.l.length ? `<p class="nota">É uma estimativa: o diesel e as despesas da quinzena são divididos pelos km de cada viagem. ${fora.join(' ')}</p>` : fora.length ? `<p class="nota">${fora.join(' ')}</p>` : ''}`;
}

function desenha() {
  document.body.dataset.tela = U.aba; topo();
  $$('nav button').forEach(b => b.dataset.aba === U.aba ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const t = $('#tela'), foco = t.contains(document.activeElement) ? document.activeElement.id : '';
  if (S.erro) { t.innerHTML = `<h2>Dados indisponíveis</h2><p>${esc(S.erro)}</p>`; return; }
  if (!S.pronto) return;
  t.innerHTML = { lancar: telaLancar, fechamento: telaFechamento, avisos: telaAvisos, ano: telaAno }[U.aba]();
  if (foco) document.getElementById(foco)?.focus({ preventScroll: true });
}
const vai = (aba, q) => { U.aba = aba; if (q) { U.q = q; U.ano = +q.slice(0, 4); } desenha(); $('#rol').scrollTop = 0; };

// ---------- formulários ----------
const cp = (id, rot, o = {}) => `<div class="cp"><label for="f-${id}">${rot}</label>${o.data ? '<div class="cxd">' : ''}<input id="f-${id}" name="${id}" autocomplete="off" ${o.data ? 'type="date"' : `type="text" inputmode="${o.txt ? 'text' : 'decimal'}"`} ${o.txt ? 'autocapitalize="sentences"' : ''} ${o.ph ? `placeholder="${o.ph}"` : ''} ${o.list ? `list="${o.list}"` : ''}>${o.data ? '</div>' : ''}${o.dica ? `<small id="d-${id}">${o.dica}</small>` : ''}</div>`;
const seg = (nome, rot, ops) => `<div class="cp"><label id="l-${nome}">${rot}</label><div class="${ops.length > 4 ? 'chips' : 'seg'}" role="group" aria-labelledby="l-${nome}">${ops.map(([v, t]) => `<button type="button" data-op="${nome}" data-v="${esc(v)}">${esc(t)}</button>`).join('')}</div></div>`;
// Tipo da despesa: a lista só aparece enquanto o aplicativo não reconheceu o gasto (ou ao tocar em "trocar").
const tipos = () => `<button type="button" class="tp" id="b-tipos" data-ac="tipos" hidden><span>Tipo: <b></b></span><u>trocar</u></button><div id="g-tipos">${seg('cat', 'Tipo', C.CATS.map(c => [c, c]))}</div>`;
const AVCT = [['av', 'À vista'], ['ct', 'Cartão']], REC = `<div id="g-rec">${seg('rec', 'Já recebeu este frete?', [['s', 'Já recebi'], ['n', 'Ainda não']])}</div>`;
const REVISOES = ['Troca de óleo', 'Filtro de diesel', 'Filtro de ar', 'Pneus', 'Freios', 'Engraxar', 'Revisão'];
const FORM = {
  conta: () => cp('desc', 'O que é?', { txt: 1, ph: 'Ex.: pneus, prestação, seguro' }) + `<div class="duo">${cp('valor', 'Valor da parcela', { ph: 'R$' })}${cp('n', 'Quantas parcelas?', { ph: '1' })}</div>` + cp('venc', 'Primeiro vencimento', { data: 1, dica: 'As outras vencem no mesmo dia dos meses seguintes.' }) + tipos(),
  pagar: () => `<p style="margin-top:8px"><b>${esc(nomeParc(U.form.parcela))}</b>, ${quando(U.form.parcela)}.</p>` + cp('valor', 'Quanto pagou?', { ph: 'R$' }) + seg('pag', 'Como pagou?', AVCT) + cp('data', 'Data', { data: 1, dica: 'Entra nas despesas da quinzena desta data.' }),
  manut: () => cp('nome', 'O que precisa fazer?', { txt: 1, ph: 'Ex.: troca de óleo' }) + (U.form.id ? '' : `<div class="chips">${REVISOES.map(d => `<button type="button" data-campo="nome" data-dest="${d}">${d}</button>`).join('')}</div>`) + `<div class="duo">${cp('cada', 'A cada quantos km?')}${cp('ultimo', 'Km da última vez')}</div><div class="cp"><small>O manual do caminhão diz de quantos em quantos km fazer.</small></div>`,
  feito: () => `<p style="margin-top:8px"><b>${esc(U.form.aviso.nome)}</b>, a cada ${n0(U.form.aviso.cada)} km.</p>` + cp('km', 'Km em que fez') + cp('valor', 'Quanto gastou? (se quiser)', { ph: 'R$', dica: 'Com valor, já entra nas despesas como Manutenção.' }) + `<div id="g-pag">${seg('pag', 'Como pagou?', AVCT)}</div>` + cp('data', 'Data', { data: 1 }),
  viagem: () => {
    const usa = new Map(); lista().filter(x => x.t === 'viagem' && x.destino).sort((a, b) => a.data < b.data ? 1 : -1).forEach(x => usa.set(x.destino.toLowerCase(), usa.get(x.destino.toLowerCase()) || x.destino));
    const r = [...usa.values()].slice(0, 6);
    return `<div class="cp" id="g-modo"><div class="seg" role="group" aria-label="Está saindo ou já chegou?"><button type="button" data-op="modo" data-v="sai">Estou saindo</button><button type="button" data-op="modo" data-v="fim">Já cheguei</button></div><small></small></div>
      <button type="button" class="tp" id="b-tudo" data-ac="tudo"><span><b></b><small></small></span><u>corrigir</u></button>`
      + `<div id="g-dest">${cp('destino', 'Para onde foi?', { txt: 1, ph: 'Cidade' })}${r.length ? `<div class="chips">${r.map(d => `<button type="button" data-dest="${esc(d)}">${esc(d)}</button>`).join('')}</div>` : ''}</div>`
      + `<div class="duo" id="g-km">${cp('ini', 'Km inicial')}${cp('fim', 'Km final')}</div>` + cp('frete', 'Frete desta viagem', { ph: 'R$', dica: 'Se ainda não sabe, deixe em branco e coloque depois.' }) + REC + cp('data', 'Data', { data: 1 });
  },
  comb: () => `<div class="duo">${cp('litros', 'Litros')}${cp('preco', 'Preço do litro', { ph: 'R$' })}</div>` + cp('valor', 'Valor total', { ph: 'R$', dica: 'Preencha dois dos três: o aplicativo calcula o outro.' }) + seg('pag', 'Como pagou?', [['av', 'À vista'], ['ct', 'Cartão']]) + cp('local', 'Posto ou cidade (se quiser)', { txt: 1 }) + cp('data', 'Data', { data: 1 }),
  desp: () => cp('valor', 'Quanto gastou?', { ph: 'R$' }) + cp('obs', 'Com o quê?', { txt: 1, ph: 'Ex.: almoço, troca de óleo' }) + seg('pag', 'Como pagou?', U.form?.velho?.pag === 'fat' ? [...AVCT, ['fat', 'FAT/DVD']] : AVCT) + tipos() + cp('data', 'Data', { data: 1 }),
  frete: () => cp('valor', 'Valor do frete', { ph: 'R$', dica: 'Use quando o frete vem somado da quinzena. Se já colocou o frete na viagem, não repita aqui.' }) + REC + cp('obs', 'De quem ou de qual carga (se quiser)', { txt: 1 }) + cp('data', 'Data', { data: 1 }),
  resumo: () => {
    const [ra, rc, rf] = U.form?.velho?.rot || ['à vista', 'cartão', 'FAT/DVD'];
    return `<p style="margin-top:8px">Uma linha da planilha: os totais de ${C.qInfo(U.form.q).periodo}.</p>` + cp('destino', 'Destinos', { txt: 1 }) + `<div class="duo">${cp('ini', 'Km inicial')}${cp('fim', 'Km final')}${cp('litros', 'Litros')}${cp('preco', 'Preço médio do litro')}${cp('cAv', 'Diesel ' + ra)}${cp('cCt', 'Diesel ' + rc)}${cp('dAv', 'Despesas à vista')}${cp('dCt', 'Despesas cartão')}${U.form?.velho?.dFat ? cp('dFat', 'Despesas ' + rf) : ''}${cp('frete', 'Frete')}</div>`;
  },
  cfg: () => cp('nome', 'Nome do motorista', { txt: 1 }) + cp('placa', 'Placa ou nome do caminhão', { txt: 1, dica: 'Aparecem no fechamento e na planilha.' })
};
const KM = ['ini', 'fim'], DIN = ['valor', 'frete', 'cAv', 'cCt', 'dAv', 'dCt', 'dFat'];
const INT = [...KM, 'cada', 'ultimo', 'km', 'n'];
const poeNum = (id, v) => v == null || v === '' ? '' : INT.includes(id) ? n0(v) : id === 'preco' ? nd(v, 3) : id === 'litros' ? Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 }) : nd(v, 2);
const el = id => document.getElementById('f-' + id), val = id => num(el(id)?.value, id === 'preco');

function abreForm(tipo, x, guardado, ref) {
  const f = U.form = { tipo, id: x?.id || null, nid: novoId(), q: x?.data ? C.qDe(x.data) : U.q, velho: x || null, ref: ref || null, op: {}, auto: {}, certos: [], dataMexida: !!x };
  const h = hoje(), at = C.qDe(h), i = C.qInfo(f.q);
  const v = x ? { ...x } : { data: f.q === at ? h : f.q < at ? i.fim : i.ini };
  if (!x) {
    if (tipo === 'viagem') { // ref.modo: 'fim' = chegada, 'sai' = corrigir a saída
      const s = ref && emViagem(); if (ref && (!s || guardado && guardado.nid !== s.id)) { U.form = null; return; }
      if (s) { Object.assign(v, { destino: s.destino, ini: s.ini, frete: s.frete }); f.nid = s.id; f.op.modo = ref.modo; f.temFrete = s.frete > 0; if (ref.modo === 'sai') f.velho = s; }
      else { v.ini = ultimoKm(v.data); f.iniAuto = true; f.op.modo = f.q === at && !emViagem() && S.cfg.modo || 'fim'; } // abre na opção que ele usou da última vez
    }
    if (tipo === 'resumo') v.ini = kmAntes(f.q);
    if (tipo === 'cfg') Object.assign(v, S.cfg);
    if (tipo === 'viagem' || tipo === 'frete') f.op.rec = 's';
    if (tipo === 'pagar') { f.parcela = C.aPagar([...S.conta.values()], lista(), h).find(p => p.c.id === ref.id && p.k === ref.k); if (!f.parcela) { U.form = null; return; } v.valor = f.parcela.c.valor; v.data = h; f.q = at; }
    if (tipo === 'feito') { f.aviso = S.manut.get(ref.id); if (!f.aviso) { U.form = null; return; } v.km = kmAgora(); v.data = h; f.q = at; }
  }
  if (x && (tipo === 'viagem' || tipo === 'frete')) f.op.rec = x.rec === false ? 'n' : 's';
  if (tipo === 'conta') { f.op.cat = x?.cat; f.catMao = !!x; }
  if (tipo === 'comb') { f.op.pag = x?.pag; if (x) { v.preco = x.preco || x.valor / x.litros; f.auto.valor = true; } }
  if (tipo === 'desp') { f.op.pag = x?.pag; f.op.cat = x?.cat; f.catMao = !!x; }
  const d = $('#dlg'); d.classList.add('fm');
  d.innerHTML = `<form novalidate><div class="dt"><h2 id="dlg-t" tabindex="-1" autofocus>${tipo === 'cfg' ? 'Nome e placa' : ref?.modo === 'fim' ? 'Chegada' : (x || ref?.modo ? 'Editar: ' : '') + TIT[tipo]}</h2><button type="button" data-ac="sai" aria-label="Fechar sem salvar">${ic(IC.x)}</button></div>
    ${guardado?.em ? '<p class="volta">Você não terminou de salvar. Continue de onde parou.</p>' : ''}${FORM[tipo]()}
    ${x && tipo !== 'cfg' ? `<button type="button" class="bt l neg" data-ac="apaga">${tipo === 'conta' ? 'Apagar esta conta' : tipo === 'manut' ? 'Apagar este aviso' : 'Apagar este lançamento'}</button>` : ref?.modo ? `<button type="button" class="bt l${ref.modo === 'sai' ? ' neg" data-ac="apagaSaida">Apagar esta viagem' : '" data-ac="outra">Lançar outra viagem'}</button>` : ''}
    <i class="vao"></i><div class="pe"><p class="viva" id="viva" aria-live="polite"></p><p class="erro" id="erro" role="alert" hidden></p><button class="bt p" id="f-salva">Salvar</button>
      <div class="duv" id="duv" role="alert" hidden><p></p><div class="duo"><button type="button" class="bt" data-ac="corrige">Corrigir</button><button type="button" class="bt" data-ac="certo">Está certo, salvar</button></div></div></div></form>`;
  for (const c of d.querySelectorAll('input')) c.value = c.type === 'date' ? v[c.name] || '' : c.inputMode === 'text' ? v[c.name] || '' : poeNum(c.name, v[c.name]);
  rasc = guardado || null;
  if (guardado) {
    Object.assign(f, guardado.f, guardado.nid && { nid: guardado.nid }); for (const [k, y] of guardado.v) if (el(k)) el(k).value = y;
    if (guardado.em && iso(new Date(guardado.em)) !== h) f.dataMexida = true; // começou em outro dia: vale a data daquele dia
  }
  if (tipo === 'viagem') { f.op.modo ||= 'fim'; f.opc = !x && !ref && !emViagem() && (f.q === at || f.op.modo === 'sai'); }
  marca(); viva();
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  // No celular não abre o teclado sozinho: a tela pularia antes de ele ver o formulário.
  if (!x && !guardado && !matchMedia('(pointer:coarse)').matches) el({ viagem: ref?.modo === 'fim' ? 'fim' : 'destino', resumo: 'destino', cfg: 'nome', manut: 'nome', conta: 'desc', comb: 'litros', feito: 'km', pagar: '' }[tipo] ?? 'valor')?.focus();
}
function marca() {
  const f = U.form, g = $('#g-tipos'); $$('#dlg [data-op]').forEach(b => b.setAttribute('aria-pressed', f.op[b.dataset.op] === b.dataset.v));
  if (g) { const abre = !f.op.cat || !!f.lista; g.hidden = !abre; $('#b-tipos').hidden = abre; $('#b-tipos b').textContent = f.op.cat || ''; }
  if (f.tipo === 'viagem') { // na saída some o que só se sabe na chegada; na chegada some o que já foi dito na saída
    const sai = f.op.modo === 'sai', so = !!f.ref && !sai && !f.tudo, some = (id, s) => { el(id).closest('.cp').hidden = s; };
    $('#g-modo').hidden = !f.opc; $('#g-modo small').textContent = sai ? 'Na chegada, é só colocar o km final.' : 'Lança a viagem inteira de uma vez.';
    $('#b-tudo').hidden = !so; $('#b-tudo b').textContent = el('destino').value; $('#b-tudo small').textContent = `Saiu com ${n0(val('ini') || 0)} km${f.temFrete ? `, frete ${rs(val('frete') || 0)}` : ''}`;
    $('#g-dest').hidden = so; some('ini', so); some('fim', sai); some('frete', so && f.temFrete); some('data', sai); $('#g-km').classList.toggle('um', so || sai);
    $('#dlg label[for=f-destino]').textContent = sai ? 'Para onde vai?' : 'Para onde foi?';
  }
}
function aVista() { // o campo tocado não pode ficar atrás do Salvar, que cresce quando mostra um aviso
  const d = $('#dlg'), c = document.activeElement; if (!d.contains(c) || !c.matches('input')) return;
  const a = c.getBoundingClientRect(), b = d.getBoundingClientRect(), pe = d.querySelector('.pe');
  const fim = b.bottom - 14 - (pe && getComputedStyle(pe).position === 'sticky' ? pe.offsetHeight : 0);
  if (a.top < b.top + 44) d.scrollTop -= b.top + 44 - a.top; else if (a.bottom > fim + 2) d.scrollTop += a.bottom - fim;
}
function mostra(campo) { const c = el(campo); if (c && !c.offsetParent) AC.tudo(); if (c) { c.focus(); aVista(); } else $(`#dlg [data-op="${campo}"]`)?.closest('.cp').scrollIntoView({ block: 'center' }); }
function erro(t, campo) {
  const e = $('#erro'); e.hidden = !t; e.textContent = t || ''; U.form.duv = null; $('#duv').hidden = true; $('#f-salva').hidden = false; $('#viva').hidden = !!t;
  if (t && campo) mostra(campo);
}
// Número fora do normal: pergunta uma vez, no lugar do botão Salvar.
function estranho(x) {
  const f = U.form, d = C.duvidas(x, { velho: f.velho, lanc: lista(), kmUlt: x.t === 'saida' ? ultimoKm('9999') : kmAgora(), saindo: f.opc }).find(d => !f.certos.includes(d.t));
  if (!d) return false;
  erro(''); f.duv = { ...d, em: Date.now() }; $('#duv p').textContent = d.t; $('#duv').hidden = false; $('#f-salva').hidden = $('#viva').hidden = true; return true;
}
// A data que vai valer: sem mexer nela, o lançamento da quinzena de hoje sai com a data de hoje.
const dataForm = () => { const f = U.form, h = hoje(); return !f.id && !f.dataMexida && (f.q === C.qDe(h) || f.ref && f.tipo !== 'viagem') ? h : el('data')?.value; };

// ---------- rascunho ----------
// O que está sendo digitado fica guardado a cada toque: se o celular fechar o aplicativo no meio, volta igual.
const RASC = 'truckerson-rascunho';
let rasc = null;
function anota() { if (!U.form) return; rasc = { ...foto().form, em: Date.now() }; if (loja.local) try { localStorage.setItem(RASC, JSON.stringify(rasc)); } catch { /* sem espaço: segue sem rascunho */ } }
function esquece() { rasc = null; if (loja.local) try { localStorage.removeItem(RASC); } catch { /* idem */ } }
function leRasc() { try { const r = JSON.parse(localStorage.getItem(RASC)); return FORM[r?.tipo] && Array.isArray(r.v) && Date.now() - r.em < 3 * 864e5 ? r : null; } catch { return null; } }
function continua(r) {
  if (!r || U.form || S.erro) return; if (!S.pronto) return setTimeout(continua, 200, r);
  const x = r.id ? S[colDe(r.tipo)].get(r.id) : null;
  if (r.id ? !x : ['lanc', 'conta', 'manut'].some(c => S[c].has(r.nid)) || !r.ref && S.cfg.saida?.id === r.nid) return esquece(); // foi apagado, ou já tinha salvado
  const q = U.q; U.q = r.q; try { abreForm(r.tipo, x, r, r.ref); } catch { U.form = null; } U.q = q;
  if (!U.form) return esquece(); if (r.em) anota();
}

function viva() {
  const f = U.form, t = $('#viva'); if (!f || !t) return; let s = '';
  const dt = !f.id && dataForm(); $('#f-salva').textContent = f.op.modo === 'sai' ? 'Salvar saída' : dt && dt !== hoje() ? `Salvar em ${comAno(ddmm(dt), dt)}` : 'Salvar';
  const gr = $('#g-rec'), gp = $('#g-pag');
  if (gr) gr.hidden = f.op.modo === 'sai' || !(val(f.tipo === 'frete' ? 'valor' : 'frete') > 0);
  if (gp) gp.hidden = !(val('valor') > 0);
  if (f.tipo === 'conta') { const v = val('valor'), n = val('n') || 1, d = el('venc').value; if (v && n > 1 && n <= 120) s = `${n} × ${rs(v)} = ${rs(v * n)}.` + (d ? ` A última vence em ${C.maisMeses(d, n - 1).split('-').reverse().join('/')}.` : ''); }
  if (f.tipo === 'manut') { const c = val('cada'), u = val('ultimo'); if (c && u != null) { const r = C.manut({ cada: c, ultimo: u }, kmAgora()); s = `A próxima é com ${n0(u + c)} km` + (r.falta > 0 ? `: faltam ${n0(r.falta)} km.` : ': já passou.'); } }
  if (f.tipo === 'viagem' || f.tipo === 'resumo') {
    const a = val('ini'), b = f.op.modo === 'sai' ? null : val('fim');
    if (a && b) s = b > a ? `${n0(b - a)} km rodados.` : 'O km final está menor que o inicial.';
    if (f.tipo === 'resumo') { const x = lerResumo(), o = C.calc([x]); if (o.litros && o.km) s += ` Média ${nd(o.media, 2)} km/l.`; if (o.total || o.frete) s += ` Despesa total ${rs(o.total)}. Resultado ${rs(o.resultado)}.`; }
  }
  if (f.tipo === 'comb') { const l = val('litros'), v = val('valor'); if (l && v) s = `${nd(l, 2)} litros = ${rs(v)}.`; }
  t.textContent = s; aVista();
}
const lerResumo = () => { const o = { t: 'resumo', data: C.qInfo(U.form.q).ini, destino: el('destino').value.trim() }; for (const k of [...KM, 'litros', 'preco', ...DIN.slice(1)]) { const n = val(k); if (n != null) o[k] = n; } if (U.form.velho?.rot) o.rot = U.form.velho.rot; return o; };

$('#dlg').addEventListener('input', e => {
  const f = U.form, k = e.target.name; if (!f) return; erro('');
  if (INT.includes(k)) { const dg = e.target.value.replace(/\D/g, ''); e.target.value = dg ? n0(dg) : ''; if (k === 'ini') f.iniAuto = false; }
  if (k === 'data') { f.dataMexida = true; if (f.tipo === 'viagem' && f.iniAuto && e.target.value) el('ini').value = poeNum('ini', ultimoKm(e.target.value, f.id)); }
  if (f.tipo === 'comb' && ['litros', 'preco', 'valor'].includes(k)) {
    const l = val('litros'), p = val('preco'), v = val('valor'); f.auto[k] = false;
    const fazV = () => { el('valor').value = poeNum('valor', l * p); f.auto.valor = true; }, fazP = () => { el('preco').value = poeNum('preco', v / l); f.auto.preco = true; };
    if (k === 'valor') { if (l && v) fazP(); else if (p && v && !l) { el('litros').value = poeNum('litros', C.r2(v / p)); } }
    else if (k === 'preco') { if (l && p) fazV(); }
    else if (l) { if (p && !f.auto.preco) fazV(); else if (v) fazP(); }
  }
  if ((k === 'obs' && f.tipo === 'desp' || k === 'desc') && !f.catMao) { f.op.cat = C.classifica(e.target.value) || undefined; marca(); }
  viva(); anota();
});
$('#dlg').addEventListener('change', e => { const k = e.target.name, n = INT.includes(k) || e.target.inputMode === 'text' || e.target.type === 'date' ? null : val(k); if (n != null) e.target.value = poeNum(k, n); if (rasc) anota(); });
$('#dlg').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); const c = $$('#dlg input').filter(i => i.offsetParent), p = c[c.indexOf(e.target) + 1]; p && p.type !== 'date' ? p.focus() : e.target.blur(); } });
$('#dlg').addEventListener('close', () => {
  const f = U.form, r = rasc; U.form = null; if (!f || f.ok) return;
  esquece(); if (r) toast('Fechou sem salvar.', 'Voltar', () => continua(r));
});
$('#dlg').addEventListener('submit', e => { e.preventDefault(); salva(); });
async function salva() {
  const f = U.form; if (!f || f.ok) return;
  const fecha = () => { f.ok = true; $('#dlg').close(); }, id = f.id || f.nid;
  const poe = async (col, i, v) => { const ok = await grava(col, i, v); if (ok) esquece(); return ok; };
  if (f.tipo === 'cfg') { const c = { ...S.cfg, nome: el('nome').value.trim(), placa: el('placa').value.trim() }; fecha(); poe('cfg', 'geral', c); return; }
  if (f.tipo === 'conta') {
    const desc = el('desc').value.trim(), v = val('valor'), n = val('n') || 1, venc = el('venc').value;
    if (!desc) return erro('Escreva o que é a conta.', 'desc'); if (!(v > 0)) return erro('Coloque o valor.', 'valor');
    if (n > 120) return erro('São parcelas demais: o máximo é 120.', 'n'); if (!/^20\d\d-\d\d-\d\d$/.test(venc)) return erro('Escolha o vencimento.', 'venc');
    const c = { desc, valor: C.r2(v), n, venc, cat: f.op.cat || 'Outros', em: f.velho?.em || Date.now() }; if (estranho({ t: 'conta', ...c })) return;
    fecha(); if (await poe('conta', id, c)) toast('Conta salva.'); return;
  }
  if (f.tipo === 'manut') {
    const nome = el('nome').value.trim(), cada = val('cada'), ultimo = val('ultimo');
    if (!nome) return erro('Escreva o que precisa fazer.', 'nome'); if (!(cada > 0)) return erro('Coloque de quantos em quantos km.', 'cada'); if (ultimo == null) return erro('Coloque o km da última vez.', 'ultimo');
    const m = { nome, cada, ultimo, em: f.velho?.em || Date.now() }; if (estranho({ t: 'manut', ...m })) return;
    fecha(); if (await poe('manut', id, m)) toast('Aviso salvo.'); return;
  }
  if (f.tipo === 'pagar' || f.tipo === 'feito') {
    const paga = f.tipo === 'pagar', v = val('valor'), km = paga ? 0 : val('km'), data = dataForm();
    if (!paga && !(km > 0)) return erro('Coloque o km.', 'km'); if (paga && !(v > 0)) return erro('Coloque o valor.', 'valor');
    if (!/^20\d\d-\d\d-\d\d$/.test(data)) return erro('Escolha a data.', 'data');
    if (v > 0 && !f.op.pag) return erro('Escolha como pagou.', 'pag');
    if (v > 0 && fechada(C.qDe(data))) return erro(`A quinzena de ${C.qInfo(C.qDe(data)).periodo} está fechada. Reabra na tela Fechamento ou mude a data.`);
    const { aviso, parcela } = f; if (estranho(paga ? { t: 'pagar', valor: v, parcela: parcela.c.valor } : { t: 'feito', km })) return;
    fecha();
    if (v > 0) {
      const d = { t: 'desp', data, valor: C.r2(v), pag: f.op.pag, em: Date.now(), ...(paga ? { cat: parcela.c.cat, obs: nomeParc(parcela), conta: parcela.c.id, parc: parcela.k } : { cat: 'Manutenção', obs: aviso.nome }) };
      if (!await poe('lanc', id, d)) return;
      if (paga) return toast('Pago. Entrou nas despesas.', 'Desfazer', () => grava('lanc', id, null));
    }
    const { id: idm, ...m } = aviso; if (await poe('manut', idm, { ...m, ultimo: km })) toast(`Anotado. A próxima é com ${n0(km + m.cada)} km.`);
    return;
  }
  if (f.op.modo === 'sai') { // só a saída: guarda e espera a chegada
    const destino = el('destino').value.trim(), ini = val('ini'), fr = val('frete'), v = emViagem();
    if (!destino) return erro('Escreva o destino.', 'destino'); if (!(ini > 0)) return erro('Coloque o km inicial.', 'ini');
    if (v && v.id !== id) return erro(`Já tem uma viagem em andamento, para ${v.destino}. Feche aqui e toque em Cheguei.`);
    const s = { id, destino, ini, em: f.velho?.em || Date.now(), ...(fr > 0 ? { frete: C.r2(fr) } : {}) }; if (estranho({ t: 'saida', ...s })) return;
    fecha(); if (await poe('cfg', 'geral', { ...S.cfg, saida: s, modo: 'sai' })) toast(f.ref ? 'Salvo.' : 'Boa viagem! Quando chegar, toque em Cheguei.'); return;
  }
  let x;
  if (f.tipo === 'resumo') {
    x = lerResumo();
    if (x.ini && x.fim && x.fim <= x.ini) return erro('O km final precisa ser maior que o inicial.', 'fim');
    if (!C.calc([x]).km && !C.calc([x]).total && !x.frete) return erro('Preencha pelo menos o km, uma despesa ou o frete.', 'ini');
  } else {
    const data = dataForm();
    if (!/^20\d\d-\d\d-\d\d$/.test(data)) return erro('Escolha a data.', 'data');
    x = { t: f.tipo, data }; const n = k => { const v = val(k); return v > 0 ? v : null; };
    if (f.tipo === 'viagem') {
      x.destino = el('destino').value.trim(); if (!x.destino) return erro('Escreva o destino.', 'destino');
      const a = n('ini'), b = n('fim');
      if (b && !a) return erro('Falta o km inicial.', 'ini');
      if (b && b <= a) return erro('O km final precisa ser maior que o inicial.', 'fim');
      if (!b && (f.ref || !n('frete'))) return erro('Coloque o km final.' + (f.opc ? ' Se ainda não chegou, escolha "Estou saindo".' : ''), 'fim');
      if (a && b) { x.ini = a; x.fim = b; } if (n('frete')) x.frete = C.r2(n('frete'));
    }
    if (f.tipo === 'comb') {
      if (!n('litros')) return erro('Coloque os litros.', 'litros'); if (!n('valor')) return erro('Coloque o preço do litro ou o valor total.', 'valor');
      if (!f.op.pag) return erro('Escolha como pagou.', 'pag');
      Object.assign(x, { litros: n('litros'), valor: C.r2(n('valor')), pag: f.op.pag }); if (!f.auto.preco && n('preco')) x.preco = n('preco'); if (el('local').value.trim()) x.local = el('local').value.trim();
    }
    if (f.tipo === 'desp') {
      if (!n('valor')) return erro('Coloque o valor.', 'valor'); if (!f.op.pag) return erro('Escolha como pagou.', 'pag');
      Object.assign(x, { valor: C.r2(n('valor')), cat: f.op.cat || 'Outros', pag: f.op.pag }); if (el('obs').value.trim()) x.obs = el('obs').value.trim();
    }
    if (f.tipo === 'frete') { if (!n('valor')) return erro('Coloque o valor.', 'valor'); x.valor = C.r2(n('valor')); if (el('obs').value.trim()) x.obs = el('obs').value.trim(); }
  }
  const q = C.qDe(x.data);
  if (fechada(q)) return erro(`A quinzena de ${C.qInfo(q).periodo} está fechada. Reabra na tela Fechamento para lançar nela.`);
  if (C.valFrete(x) > 0) { if (f.op.rec === 'n') x.rec = false; else if (typeof f.velho?.rec === 'string') x.rec = f.velho.rec; else if (f.velho?.rec === false) x.rec = hoje(); }
  if (f.velho?.conta) { x.conta = f.velho.conta; x.parc = f.velho.parc; }
  if (estranho(x)) return;
  x.em = f.velho?.em || Date.now(); fecha();
  // A tela não muda de quinzena sozinha: o próximo lançamento iria para a errada.
  const longe = q !== U.q && q !== (f.velho && C.qDe(f.velho.data)), onde = `Salvo na quinzena de ${comAno(C.qInfo(q).periodo, q)}.`;
  if (!await poe('lanc', id, x)) return; longe ? toast(onde, 'Ver', () => vai('lancar', q)) : toast(f.velho || q === C.qDe(hoje()) ? 'Salvo.' : onde);
  if (f.opc && S.cfg.modo) { const { modo, ...c } = S.cfg; grava('cfg', 'geral', c); } // a próxima viagem abre em "Já cheguei"
}

// ---------- arquivos ----------
const podeBaixar = () => loja?.local || !!downloads;
async function entrega(nome, dados, tipo) {
  if (!loja.local) {
    try { await downloads.save({ filename: nome, data: new Blob([dados], { type: tipo }) }); toast('Arquivo salvo.'); }
    catch (e) { if (e?.code === 'declined') return false; toast(e?.code === 'host_unavailable' ? 'Este celular não deixa salvar por aqui. Abra pelo navegador.' : 'Não foi possível salvar o arquivo.'); return false; }
    return true;
  }
  const f = new File([dados], nome, { type: tipo });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch (e) { if (e.name === 'AbortError') return false; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); return true;
}
const TIPOS = ['viagem', 'comb', 'desp', 'frete', 'resumo'], NUMS = ['ini', 'fim', 'frete', 'litros', 'preco', 'valor', 'cAv', 'cCt', 'dAv', 'dCt', 'dFat', 'em'];
const DATA = /^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/, ID = /^[\w-]{1,60}$/;
const limpaConta = c => c && ID.test(c.id) && typeof c.desc === 'string' && c.valor > 0 && DATA.test(c.venc) ? [c.id, { desc: c.desc.slice(0, 200), valor: Number(c.valor), n: Math.min(120, Math.max(1, Math.round(c.n) || 1)), venc: c.venc, cat: C.CATS.includes(c.cat) ? c.cat : 'Outros', em: Number(c.em) || Date.now() }] : null;
const limpaManut = m => m && ID.test(m.id) && typeof m.nome === 'string' && m.cada > 0 && m.ultimo >= 0 ? [m.id, { nome: m.nome.slice(0, 200), cada: Number(m.cada), ultimo: Number(m.ultimo), em: Number(m.em) || Date.now() }] : null;
const limpaSaida = s => s && ID.test(s.id) && typeof s.destino === 'string' && s.ini > 0 ? { id: s.id, destino: s.destino.slice(0, 200), ini: Number(s.ini), em: Number(s.em) || Date.now(), ...(s.frete > 0 ? { frete: Number(s.frete) } : {}) } : null;
function limpa(x) { // aceita só o que o aplicativo conhece
  if (!x || !TIPOS.includes(x.t) || !/^20\d\d-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(x.data) || !/^[\w-]{1,60}$/.test(x.id)) return null;
  const o = { t: x.t, data: x.data }; for (const k of NUMS) if (Number.isFinite(x[k])) o[k] = x[k];
  for (const k of ['destino', 'obs', 'local', 'cat']) if (typeof x[k] === 'string') o[k] = x[k].slice(0, 200);
  if (x.rec === false || DATA.test(x.rec)) o.rec = x.rec; if (typeof x.conta === 'string' && /^[\w-]{1,60}$/.test(x.conta)) { o.conta = x.conta; o.parc = Number.isInteger(x.parc) ? x.parc : 1; }
  if (PAG[x.pag]) o.pag = x.pag; if (Array.isArray(x.rot) && x.rot.length === 3) o.rot = x.rot.map(String);
  if ((o.t === 'comb' && !(o.litros > 0 && o.valor > 0)) || (['desp', 'frete'].includes(o.t) && !(o.valor > 0))) return null;
  return [x.id, o];
}
let trazer = null;
$('#arq').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    const d = JSON.parse(await f.text()); if (d.app !== CHAVE) throw 0;
    trazer = { l: d.lanc.map(limpa).filter(Boolean), c: (d.conta || []).map(limpaConta).filter(Boolean), m: (d.manut || []).map(limpaManut).filter(Boolean), q: Object.entries(d.quinz || {}).filter(([k, v]) => /^20\d\d-\d\d-[12]$/.test(k) && v?.fechada), cfg: d.cfg, s: limpaSaida(d.cfg?.saida) };
    if (trazer.l.some(([id]) => id === trazer.s?.id)) trazer.s = null; // no arquivo ela já tinha chegado
    pergunta('Trazer cópia de segurança', `O arquivo tem ${trazer.l.length} lançamentos${trazer.c.length ? `, ${trazer.c.length} ${trazer.c.length === 1 ? 'conta' : 'contas'}` : ''}${trazer.m.length ? `, ${trazer.m.length} ${trazer.m.length === 1 ? 'aviso' : 'avisos'} de manutenção` : ''}${trazer.s ? ', 1 viagem em andamento' : ''}. Eles entram junto com os que já estão aqui; os repetidos são trocados pelos do arquivo.`, 'Trazer', 'trazJa');
  } catch { toast('Esse arquivo não é uma cópia do Truckerson.'); }
});
function folha(t, h, x = true) {
  U.form = null; const d = $('#dlg'); d.classList.remove('fm');
  d.innerHTML = `<div class="cx"><div class="dt"><h2 id="dlg-t" tabindex="-1" autofocus>${esc(t)}</h2>${x ? `<button type="button" data-ac="sai" aria-label="Fechar">${ic(IC.x)}</button>` : ''}</div>${h}</div>`;
  if (!d.open) d.showModal(); d.scrollTop = 0;
}
// Do arquivo, só entra o que falta neste celular.
const maisCfg = t => ({ ...(!S.cfg.nome && !S.cfg.placa && (t.cfg?.nome || t.cfg?.placa) ? { nome: String(t.cfg.nome || ''), placa: String(t.cfg.placa || '') } : {}), ...(t.s && !emViagem() && !S.lanc.has(t.s.id) ? { saida: t.s } : {}) });
const pergunta = (t, p, b, ac) => folha(t, `<p style="margin-top:12px">${esc(p)}</p><div class="bts"><button class="bt p" data-ac="${ac}">${esc(b)}</button><button class="bt" data-ac="sai">Cancelar</button></div>`, false);

// ---------- instalar ----------
// Aberto pelo Safari, o iPhone pode apagar os dados depois de 7 dias sem uso. Instalado na tela de início, não.
const NO_IPHONE = /iP(hone|ad|od)/.test(navigator.userAgent) || 'standalone' in navigator;
const noNavegador = () => loja?.local && matchMedia('(pointer:coarse)').matches && !navigator.standalone && !matchMedia('(display-mode:standalone)').matches;
let convite = null; // o Chrome do Android deixa instalar direto pelo botão
addEventListener('beforeinstallprompt', e => { e.preventDefault(); convite = e; });
addEventListener('appinstalled', () => { convite = null; toast('Instalado. Agora abra pelo ícone novo.'); });

const AC = {
  sai() { $('#dlg').close(); },
  certo() { const f = U.form; if (!f?.duv || Date.now() - f.duv.em < 600) return; f.certos.push(f.duv.t); salva(); }, // toque duplo em Salvar não responde a pergunta
  corrige() { const d = U.form?.duv; if (!d || Date.now() - d.em < 600) return; erro(''); mostra(d.campo); },
  tipos() { U.form.lista = true; marca(); },
  chegou() { abreForm('viagem', null, null, { modo: 'fim' }); },
  saida() { abreForm('viagem', null, null, { modo: 'sai' }); },
  tudo() { U.form.tudo = true; marca(); },
  outra() { esquece(); abreForm('viagem'); },
  async apagaSaida() { const { saida, ...c } = S.cfg; U.form.ok = true; esquece(); $('#dlg').close(); if (await grava('cfg', 'geral', c)) toast('Apagado.', 'Desfazer', () => grava('cfg', 'geral', { ...S.cfg, saida })); },
  async apaga() { const { id, velho, tipo } = U.form, col = colDe(tipo); U.form.ok = true; esquece(); $('#dlg').close(); if (velho.data && fechada(C.qDe(velho.data))) return; const { id: _, ...v } = velho;
    if (S.cfg.saida?.id === id) { const { saida, ...c } = S.cfg; S.cfg = c; if (!loja.local) loja.poe('cfg', 'geral', c).catch(() => {}); } // senão a viagem apagada voltaria como "em viagem"
    if (await grava(col, id, null)) toast('Apagado.', 'Desfazer', () => grava(col, id, v)); },
  async recebe(b) { const x = S.lanc.get(b.dataset.recebe); if (!x) return; const { id, ...v } = x; if (await grava('lanc', id, { ...v, rec: hoje() })) toast('Frete recebido.', 'Desfazer', () => grava('lanc', id, v)); },
  fecha() {
    const av = pontos(U.q);
    pergunta('Fechar quinzena', (av.length ? 'Ainda tem ponto para conferir: ' + av[0] + ' ' : '') + `Os lançamentos de ${C.qInfo(U.q).periodo} ficam travados. Dá para reabrir depois.`, av.length ? 'Fechar mesmo assim' : 'Fechar', 'fechaJa');
  },
  async fechaJa() {
    const q = U.q; $('#dlg').close(); if (!await grava('quinz', q, { fechada: true, em: Date.now() })) return;
    if (!podeBaixar()) return toast('Quinzena fechada.');
    const o = C.calc(daQ(q));
    folha('Quinzena fechada', `<div class="res" style="padding-top:12px"><p>${C.qInfo(q).periodo}</p><strong class="${o.resultado < 0 ? 'neg' : ''}">${rs(o.resultado)}</strong></div>
      <p style="margin-top:14px">${loja.local ? '<b>Agora guarde uma cópia.</b> Mande o arquivo para alguém da família pelo WhatsApp. Se o celular quebrar, é com ele que tudo volta.' : 'Se quiser, guarde também uma cópia em arquivo.'}</p>
      <div class="bts"><button class="bt p" data-ac="copiaSeg">Guardar cópia de segurança</button><a class="bt" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(C.texto(q, o, S.cfg))}">Enviar fechamento pelo WhatsApp</a><button class="bt l" data-ac="sai">Agora não</button></div>`);
  },
  async reabre(b, q = U.q) { if (await grava('quinz', q, null)) toast('Quinzena reaberta.'); },
  async copia() { try { await navigator.clipboard.writeText(C.texto(U.q, C.calc(daQ(U.q)), S.cfg)); toast('Copiado. É só colar na conversa.'); } catch { toast('Este celular não deixou copiar.'); } },
  excel(b) { const a = +b.dataset.ano; entrega(`Relatorio de viagem ${a}.xlsx`, Planilha.planilha(a, lista(), S.cfg), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); },
  // Vai como .txt porque o celular deixa mandar texto direto para o WhatsApp; .json ele bloqueia.
  async copiaSeg() {
    const { copia, ...cfg } = S.cfg;
    if (!await entrega(`Copia Truckerson ${hoje()}.txt`, JSON.stringify({ app: CHAVE, v: 2, lanc: lista(), quinz: Object.fromEntries(S.quinz), conta: [...S.conta.values()], manut: [...S.manut.values()], cfg }), 'text/plain')) return;
    if (loja.local) await grava('cfg', 'geral', { ...S.cfg, copia: Date.now() });
    if ($('#dlg').open && !U.form && !$('#dlg .passos')) $('#dlg').close(); toast('Cópia salva.');
  },
  restaura() { $('#arq').click(); },
  async trazJa() {
    const t = trazer; $('#dlg').close(); if (!t) return; trazer = null; let n = 0;
    if (loja.local) { // no celular grava tudo de uma vez; um por um, a tela congelava
      const cols = ['lanc', 'conta', 'manut', 'quinz'], antes = cols.map(c => new Map(S[c])), cfg = S.cfg;
      const volta = () => { cols.forEach((c, i) => { S[c] = antes[i]; }); S.cfg = cfg; };
      for (const [id, x] of t.l) S.lanc.set(id, { ...x, id }); for (const [id, c] of t.c) S.conta.set(id, { ...c, id }); for (const [id, m] of t.m) S.manut.set(id, { ...m, id });
      for (const [q, v] of t.q) S.quinz.set(q, { fechada: true, em: Number(v.em) || Date.now() });
      S.cfg = { ...cfg, ...maisCfg(t), copia: Date.now() };
      try { await loja.poe(); } catch { volta(); desenha(); return toast('Não deu para trazer: o celular está sem espaço. Nada mudou.'); }
      desenha(); return toast(`${t.l.length} lançamentos trazidos.`, 'Desfazer', async () => { volta(); await loja.poe(); desenha(); toast('Desfeito.'); });
    }
    for (const [id, x] of t.l) { if (!await grava('lanc', id, x)) return toast(`Parou no meio: entraram ${n} de ${t.l.length}. Traga o arquivo de novo.`); toast(`Trazendo ${++n} de ${t.l.length}…`); }
    for (const [id, c] of t.c) await grava('conta', id, c);
    for (const [id, m] of t.m) await grava('manut', id, m);
    for (const [q, v] of t.q) await grava('quinz', q, { fechada: true, em: Number(v.em) || Date.now() });
    const m = maisCfg(t); if (Object.keys(m).length) await grava('cfg', 'geral', { ...S.cfg, ...m });
    toast(`${n} lançamentos trazidos.`);
  },
  cfg() { abreForm('cfg'); },
  ajustes() {
    if (!S.pronto) return; const quem = [S.cfg.nome, S.cfg.placa].filter(Boolean).join(', ');
    folha('Ajustes', `<div class="bts">
      ${loja.local ? '<button class="bt p" id="b-trava" data-ac="trava">Travar o aplicativo</button><button class="bt" id="b-senha" data-ac="senha">Trocar a senha</button>' : ''}
      <button class="bt" id="b-cfg" data-ac="cfg">Nome e placa: ${esc(quem || 'preencher')}</button></div>`);
  },
  instala() {
    if (convite) { const c = convite; convite = null; c.prompt(); return; }
    const n = NO_IPHONE ? S.lanc.size : 0; // no iPhone, o instalado não enxerga o que foi lançado no Safari
    const passos = NO_IPHONE ? [`Toque em ${ic(IC.manda)} <b>Compartilhar</b>. Se não aparecer, toque antes nos três pontinhos <b>•••</b>`, 'Desça a lista e toque em <b>Adicionar à Tela de Início</b>', 'Toque em <b>Adicionar</b> e abra pelo ícone novo', ...(n ? ['No aplicativo novo, toque em <b>Ano</b> e em <b>Trazer cópia de segurança</b>'] : [])]
      : ['Toque nos três pontinhos <b>⋮</b> do navegador', 'Toque em <b>Instalar aplicativo</b> ou em <b>Adicionar à tela inicial</b>', 'Abra pelo ícone novo. O que já foi lançado continua lá'];
    folha('Instalar no celular', `<p style="margin-top:12px">${NO_IPHONE ? 'Aberto pelo navegador, o iPhone pode apagar os lançamentos depois de 7 dias sem uso. Instalado, eles ficam.' : 'Instalado, ele abre direto pelo ícone e em tela cheia.'}</p>
      ${n ? `<div class="aviso"><p><b>Antes, guarde uma cópia.</b> O aplicativo instalado começa vazio e ${n === 1 ? 'o lançamento feito aqui não vai' : `os ${n0(n)} lançamentos feitos aqui não vão`} junto. Na lista que abrir, escolha <b>Salvar em Arquivos</b>.</p><button class="bt" data-ac="copiaSeg">Guardar cópia de segurança</button></div>` : ''}
      <ol class="passos">${passos.map(p => `<li><span>${p}.</span></li>`).join('')}</ol>`);
  },
  trava() { $('#dlg').close(); window.Trava?.agora(); },
  senha() { window.Trava?.troca(() => { $('#dlg').close(); toast('Senha trocada.'); }); }
};
let tToast, acToast;
function toast(t, b, f) { const e = $('#toast'), onde = $('#dlg').open ? $('#dlg') : document.body; onde.append(e); e.hidden = false; e.innerHTML = `<span>${esc(t)}</span>${b ? `<button data-toast>${esc(b)}</button>` : ''}`; acToast = f; clearTimeout(tToast); tToast = setTimeout(() => { e.hidden = true; }, b ? 9000 : 3200); }

document.addEventListener('click', e => {
  const b = e.target.closest('button,a'); if (!b) { if (e.target === $('#dlg') && !U.form) $('#dlg').close(); return; }
  const d = b.dataset;
  if (d.toast !== undefined) { $('#toast').hidden = true; acToast?.(); }
  else if (b.id === 'q-ant' || b.id === 'q-pro') { U.q = C.qAnda(U.q, b.id === 'q-ant' ? -1 : 1); U.ano = +U.q.slice(0, 4); desenha(); }
  else if (d.aba) vai(d.aba, d.aba === 'lancar' ? C.qDe(hoje()) : ''); // Lançar sempre abre na quinzena de hoje
  else if (d.lan !== undefined) vai('lancar', U.q);
  else if (d.ir) vai('fechamento', d.ir);
  else if (d.anoVer) { U.ano = +d.anoVer; desenha(); }
  else if (d.novo) { if (S.pronto) d.novo === 'viagem' && U.q === C.qDe(hoje()) && emViagem() ? AC.chegou() : abreForm(d.novo); }
  else if (d.edita) { const x = S.lanc.get(d.edita); if (x) fechada(C.qDe(x.data)) ? toast('Quinzena fechada. Reabra para mexer.', 'Reabrir', () => AC.reabre(null, C.qDe(x.data))) : abreForm(x.t, x); }
  else if (d.recebe) AC.recebe(b);
  else if (d.paga) abreForm('pagar', null, null, { id: d.paga, k: +d.k });
  else if (d.feito) abreForm('feito', null, null, { id: d.feito });
  else if (d.conta) { const x = S.conta.get(d.conta); if (x) abreForm('conta', x); }
  else if (d.manut) { const x = S.manut.get(d.manut); if (x) abreForm('manut', x); }
  else if (d.op) { U.form.op[d.op] = d.v; if (d.op === 'cat') { U.form.catMao = true; U.form.lista = false; } marca(); viva(); erro(''); if (d.op !== 'modo' || rasc) anota(); }
  else if (d.dest) { el(d.campo || 'destino').value = d.dest; el(d.campo ? 'cada' : U.form.op.modo === 'sai' ? (val('ini') ? 'frete' : 'ini') : val('fim') ? 'frete' : 'fim').focus(); erro(''); anota(); }
  else if (d.ac) AC[d.ac]?.(b);
});
addEventListener('resize', topo);

// ---------- tela travada ----------
// O Safari do iPhone ignora o "sem zoom" do viewport; estes eventos barram a pinça nele.
for (const g of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(g, e => e.preventDefault(), { passive: false });
// No iPhone o teclado cobre a página e empurra tudo. O formulário passa a ocupar só a parte visível.
const vv = window.visualViewport;
function teclado() {
  const d = $('#dlg'), aberto = innerHeight - vv.height > 120;
  d.classList.toggle('tec', aberto); d.classList.toggle('baixo', aberto && vv.height < 300);
  if (!aberto) { if (scrollY || scrollX) scrollTo(0, 0); return; }
  d.style.setProperty('--vt', vv.offsetTop + 'px'); d.style.setProperty('--vh', vv.height + 'px');
  aVista();
}
vv?.addEventListener('resize', teclado); vv?.addEventListener('scroll', teclado);
// Voltou em outro dia, ou depois de meia hora: Lançar recomeça na quinzena de hoje.
let diaAberto = hoje(), saiu = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { saiu = Date.now(); return; }
  if (hoje() === diaAberto && Date.now() - saiu < 30 * 60e3) return;
  if (!U.form && (U.aba === 'lancar' || U.q === C.qDe(diaAberto))) U.q = C.qDe(hoje());
  diaAberto = hoje(); desenha();
});

// ---------- início ----------
const foto = () => ({ aba: U.aba, q: U.q, ano: U.ano, form: U.form && { tipo: U.form.tipo, id: U.form.id, nid: U.form.nid, ref: U.form.ref, q: U.form.q, f: { op: U.form.op, auto: U.form.auto, catMao: U.form.catMao, iniAuto: U.form.iniAuto, dataMexida: U.form.dataMexida, tudo: U.form.tudo }, v: $$('#dlg input').map(i => [i.name, i.value]) } });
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
    window.Trava?.inicia(); // só no celular; no Claude o acesso já pede a conta
    try { await loja.abre(); } catch { S.erro = 'O navegador não deixou guardar dados. Saia da janela anônima e abra de novo.'; }
    desenha();
    const sw = navigator.serviceWorker;
    if (sw) { // versão nova entra já na primeira abertura; com formulário aberto, espera ele voltar ao aplicativo
      const tinha = !!sw.controller; let nova = false;
      const entra = () => { if (nova && !$('#dlg').open) { nova = false; location.reload(); } };
      sw.addEventListener('controllerchange', () => { nova = tinha; entra(); });
      document.addEventListener('visibilitychange', entra);
      sw.register('sw.js').then(r => tinha && r.update()).catch(() => {}); // procura versão nova na hora
    }
  }
  continua(loja.local ? leRasc() : d?.form);
}
window.claude?.hot?.snapshot?.(foto);
window.claude?.hot?.ready ? window.claude.hot.ready(inicia) : inicia(window.claude?.hot?.data ?? {});
}
