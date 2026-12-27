// Regras de cálculo: as mesmas fórmulas da planilha "RELATORIO DE VIAGEM".
(function (g) {
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MESL = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const p2 = n => String(n).padStart(2, '0');
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const soma = (l, f) => l.reduce((s, x) => s + (Number(f(x)) || 0), 0);

  // Quinzena: 1 = dia 01 a 15, 2 = dia 16 ao fim do mês. Id "2026-12-2".
  const qDe = data => data.slice(0, 7) + (Number(data.slice(8, 10)) <= 15 ? '-1' : '-2');
  function qInfo(id) {
    const [y, m, n] = id.split('-').map(Number);
    const ult = new Date(y, m, 0).getDate(), a = n === 1 ? 1 : 16, b = n === 1 ? 15 : ult;
    return {
      id, ano: y, mes: m, n, dias: b - a + 1, dIni: a, dFim: b,
      ini: `${y}-${p2(m)}-${p2(a)}`, fim: `${y}-${p2(m)}-${p2(b)}`,
      periodo: `${p2(a)}/${p2(m)} a ${p2(b)}/${p2(m)}`,
      planilha: `${p2(a)}/${p2(m)}-${p2(b)}/${p2(m)}`,
      nome: `${n}ª quinzena de ${MESL[m - 1]}`, curto: `${n}ª ${MES[m - 1]}`
    };
  }
  function qAnda(id, k) {
    const [y, m, n] = id.split('-').map(Number);
    const i = y * 24 + (m - 1) * 2 + (n - 1) + k, mm = Math.floor((i % 24) / 2);
    return `${Math.floor(i / 24)}-${p2(mm + 1)}-${(i % 2) + 1}`;
  }

  // "1.234,56", "1500", "5.79", "1.500" -> número. solto: ponto sozinho é sempre decimal (preço do litro).
  function num(s, solto) {
    if (typeof s === 'number') return s;
    s = String(s ?? '').replace(/[^\d,.-]/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (!solto && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  // ---------- contas, fretes a receber, manutenção e lucro por destino ----------
  const valFrete = x => x.t === 'frete' ? x.valor : x.frete;
  const utc = d => { const [y, m, x] = d.split('-').map(Number); return Date.UTC(y, m - 1, x); };
  const dias = (de, ate) => Math.round((utc(ate) - utc(de)) / 864e5);
  function maisMeses(data, k) { // 31/01 + 1 mês = 28/02
    const [y, m, d] = data.split('-').map(Number), i = y * 12 + m - 1 + k, yy = Math.floor(i / 12), mm = i % 12 + 1;
    return `${yy}-${p2(mm)}-${p2(Math.min(d, new Date(yy, mm, 0).getDate()))}`;
  }
  // Uma parcela está paga quando existe uma despesa ligada a ela: apagou a despesa, a conta volta a ficar em aberto.
  function parcelas(contas, lanc) {
    const pagas = new Set(lanc.filter(x => x.conta).map(x => x.conta + '#' + (x.parc || 1)));
    return contas.flatMap(c => Array.from({ length: c.n || 1 }, (_, i) => ({ c, k: i + 1, n: c.n || 1, venc: maisMeses(c.venc, i), paga: pagas.has(c.id + '#' + (i + 1)) })));
  }
  // O que mostrar: vencidas, as dos próximos 35 dias e, para cada conta sem nenhuma dessas, a próxima.
  function aPagar(contas, lanc, hoje) {
    const p = parcelas(contas, lanc).filter(x => !x.paga).map(x => ({ ...x, dias: dias(hoje, x.venc) })), tem = new Set(), sai = [];
    for (const x of p.sort((a, b) => a.dias - b.dias)) if (x.dias <= 35 || !tem.has(x.c.id)) { tem.add(x.c.id); sai.push(x); }
    return sai;
  }
  const aReceber = lanc => lanc.filter(x => x.rec === false && valFrete(x) > 0).sort((a, b) => a.data < b.data ? -1 : 1);
  function manut(m, km) { // nivel: 0 em dia, 1 chegando, 2 passou
    const falta = m.ultimo + m.cada - Math.max(km || 0, m.ultimo), avisa = Math.min(2000, Math.max(300, m.cada * .1));
    return { falta, nivel: falta <= 0 ? 2 : falta <= avisa ? 1 : 0, uso: Math.min(1, (m.cada - falta) / m.cada) };
  }
  // Lucro estimado: frete menos a parte da viagem no gasto da quinzena, dividido pelos km.
  function porDestino(lanc) {
    const g = {}, d = new Map(), fora = { semFrete: 0, semGasto: 0 };
    for (const x of lanc) (g[qDe(x.data)] ||= []).push(x);
    for (const l of Object.values(g)) {
      const o = calc(l), custoKm = o.km ? o.total / o.km : 0;
      for (const x of l) {
        if (x.t !== 'viagem' || !(x.fim > x.ini)) continue;
        if (!(x.frete > 0)) { fora.semFrete++; continue; }
        if (!o.total) { fora.semGasto++; continue; }
        const k = liso(x.destino).trim(), a = d.get(k) || { nome: x.destino.trim(), n: 0, km: 0, frete: 0, custo: 0 }, km = x.fim - x.ini;
        a.n++; a.km += km; a.frete += x.frete; a.custo += km * custoKm; d.set(k, a);
      }
    }
    const l = [...d.values()].map(a => ({ ...a, lucro: r2(a.frete - a.custo), porKm: (a.frete - a.custo) / a.km })).sort((a, b) => b.porKm - a.porKm);
    return { l, ...fora };
  }

  // Soma os lançamentos de uma quinzena. "resumo" é a quinzena digitada pelos totais, como na planilha.
  function calc(l) {
    const de = t => l.filter(x => x.t === t), V = de('viagem'), C = de('comb'), D = de('desp'), F = de('frete'), R = de('resumo');
    const comKm = [...V, ...R].filter(x => x.ini > 0 && x.fim > 0);
    const kmIni = comKm.length ? Math.min(...comKm.map(x => x.ini)) : null;
    const kmFim = comKm.length ? Math.max(...comKm.map(x => x.fim)) : null;
    const pg = (lst, p) => soma(lst.filter(x => x.pag === p), x => x.valor);
    const o = {
      n: l.length, kmIni, kmFim, km: comKm.length ? kmFim - kmIni : 0,
      litros: r2(soma([...C, ...R], x => x.litros)),
      comb: soma(C, x => x.valor) + soma(R, x => (x.litros || 0) * (x.preco || 0)),
      cAv: r2(pg(C, 'av') + soma(R, x => x.cAv)), cCt: r2(pg(C, 'ct') + soma(R, x => x.cCt)),
      dAv: r2(pg(D, 'av') + soma(R, x => x.dAv)), dCt: r2(pg(D, 'ct') + soma(R, x => x.dCt)), dFat: r2(pg(D, 'fat') + soma(R, x => x.dFat)),
      frete: r2(soma([...V, ...R], x => x.frete) + soma(F, x => x.valor)),
      temFrete: [...V, ...R].some(x => x.frete > 0) || F.some(x => x.valor > 0),
      semFrete: V.filter(x => !(x.frete > 0)).length, freteAvulso: F.length > 0,
      rot: R.map(x => x.rot).find(Boolean) || null, temResumo: R.length > 0
    };
    o.receber = r2(soma(l.filter(x => x.rec === false), valFrete));
    const vistos = new Set();
    o.destinos = [...V, ...R].map(x => (x.destino || '').trim()).filter(d => d && !vistos.has(d.toLowerCase()) && vistos.add(d.toLowerCase()));
    o.preco = o.litros ? o.comb / o.litros : null;
    o.comb = r2(o.comb);
    o.media = o.litros && o.km ? o.km / o.litros : null;
    o.combPago = r2(o.cAv + o.cCt);
    o.desp = r2(o.dAv + o.dCt + o.dFat);
    o.total = r2(o.desp + o.combPago);
    o.resultado = r2(o.frete - o.total);
    const cat = {};
    for (const x of D) cat[x.cat || 'Outros'] = r2((cat[x.cat || 'Outros'] || 0) + x.valor);
    o.cats = Object.entries(cat).sort((a, b) => b[1] - a[1]);
    return o;
  }

  const n0 = n => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const nd = (n, d) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const rs = n => (n < 0 ? '−' : '') + 'R$\u00a0' + nd(Math.abs(n), 2);

  // Número que quase nunca é verdade: devolve as perguntas a fazer antes de salvar, cada uma com o campo a corrigir.
  // velho = como estava antes de editar: o que não mudou não pergunta de novo. kmUlt = último km lançado.
  // saindo = a tela oferece "Estou saindo". t 'saida' = viagem que ainda não chegou.
  // Os limites são folgados de propósito: pergunta demais ensina a apertar "está certo" sem ler.
  function duvidas(x, { velho, lanc = [], kmUlt, saindo } = {}) {
    const l = [], p = (campo, t) => l.push({ campo, t }), dm = d => d.slice(8, 10) + '/' + d.slice(5, 7);
    const mudou = (...k) => !velho || k.some(c => velho[c] !== x[c]), outros = lanc.filter(y => y.id !== velho?.id);
    const daQ = x.data ? outros.filter(y => qDe(y.data) === qDe(x.data)) : [], km = x.fim > x.ini ? x.fim - x.ini : 0, mKm = km && mudou('ini', 'fim');
    if (x.t === 'viagem' && mKm) {
      const r = outros.find(y => y.t === 'viagem' && y.ini === x.ini && y.fim === x.fim);
      if (r) p('fim', `Já tem uma viagem com esse mesmo km: ${r.destino}, dia ${dm(r.data)}. Esta é outra?`);
      else if (km > 4000) p('fim', `Rodou ${n0(km)} km nesta viagem? Confira o km.`);
    }
    if (x.t === 'viagem' && !x.fim && !velho) p('fim', 'Sem o km final, esta viagem fica sem os km rodados. ' + (saindo ? 'Se ainda não chegou, escolha "Estou saindo".' : 'Salvar assim?'));
    if (x.t === 'saida' && kmUlt && mudou('ini') && (x.ini < kmUlt || x.ini > kmUlt + 5000)) p('ini', `O último km lançado é ${n0(kmUlt)}. Saiu com ${n0(x.ini)}?`);
    if (x.t === 'resumo') {
      if (mKm && km > 12000) p('fim', `Rodou ${n0(km)} km na quinzena? Confira o km.`);
      if (!velho && daQ.length) p('ini', `Esta quinzena já tem ${daQ.length} ${daQ.length === 1 ? 'lançamento' : 'lançamentos'}, e os totais vão somar junto. É isso mesmo?`);
    }
    const f = ['viagem', 'saida', 'frete'].includes(x.t) ? valFrete(x) || 0 : 0, cf = x.t === 'frete' ? 'valor' : 'frete', novo = !velho || valFrete(velho) !== f;
    if (f && novo && (f < 100 || f > 60000)) p(cf, `O frete é de ${rs(f)} mesmo?`);
    else if (f && km >= 100 && (novo || mKm) && (f / km > 25 || f / km < .5)) p(cf, `O frete deu ${rs(f / km)} por km. Confira o valor e o km.`);
    if (f && x.data && (novo || qDe(velho.data) !== qDe(x.data))) { // o mesmo dinheiro na viagem e separado conta em dobro
      const V = daQ.filter(y => y.t === 'viagem' && y.frete > 0), s = daQ.find(y => y.t === 'frete' && y.valor === f), v = V.find(y => y.frete === f);
      if (x.t === 'viagem') { if (s) p(cf, `Já tem um frete de ${rs(f)} lançado separado, dia ${dm(s.data)}. Este é outro?`); }
      else if (v) p(cf, `A viagem de ${v.destino}, dia ${dm(v.data)}, já tem um frete de ${rs(f)}. Este é outro?`);
      else if (V.length > 1 && r2(soma(V, y => y.frete)) === f) p(cf, `As viagens desta quinzena já somam ${rs(f)} de frete. Este é outro?`);
    }
    if (x.t === 'comb' && mudou('litros', 'valor')) {
      const pl = x.valor / x.litros;
      if (pl < 3 || pl > 12) p('litros', `O litro saiu a ${rs(pl)}. Confira os litros e o valor.`);
      else if (x.litros > 1500) p('litros', `Foram ${n0(x.litros)} litros mesmo?`);
      if (outros.some(y => y.t === 'comb' && y.data === x.data && y.litros === x.litros && y.valor === x.valor)) p('litros', `Já tem um diesel igual a este no dia ${dm(x.data)}. Este é outro?`);
    }
    if (x.t === 'desp' && x.valor > 15000 && mudou('valor')) p('valor', `A despesa é de ${rs(x.valor)} mesmo?`);
    if (x.t === 'conta' && x.valor > 30000 && mudou('valor')) p('valor', `A parcela é de ${rs(x.valor)} mesmo?`);
    if (x.t === 'pagar' && (x.valor > x.parcela * 1.5 || x.valor < x.parcela * .5)) p('valor', `A parcela é de ${rs(x.parcela)}. Pagou ${rs(x.valor)} mesmo?`);
    if (x.t === 'manut' && mudou('cada', 'ultimo')) {
      if (x.cada < 500 || x.cada > 300000) p('cada', `É a cada ${n0(x.cada)} km mesmo?`);
      if (kmUlt && x.ultimo > kmUlt + 5000) p('ultimo', `O último km lançado é ${n0(kmUlt)}. A última vez foi com ${n0(x.ultimo)}?`);
    }
    if (x.t === 'feito' && kmUlt && Math.abs(x.km - kmUlt) > 10000) p('km', `O último km lançado é ${n0(kmUlt)}. Fez com ${n0(x.km)} km mesmo?`);
    return l;
  }

  // O que vale conferir antes de fechar. mediaHist = km/l das outras quinzenas. v = viagem em andamento: explica sozinha o frete, o km e a média que faltam.
  function confere(o, kmAntes, mediaHist, v) {
    const a = [];
    if (!o.n) return a;
    if (v) a.push(`A viagem para ${v.destino} ainda está em andamento. Ela entra na conta quando tocar em Cheguei.`);
    if (!o.temFrete && !v?.frete) a.push('Falta lançar o frete desta quinzena.');
    if (o.temFrete && o.semFrete && !o.freteAvulso) a.push(o.semFrete === 1 ? 'Tem 1 viagem sem frete.' : `Tem ${o.semFrete} viagens sem frete.`);
    if (o.km && !o.litros) a.push('Tem quilômetro rodado, mas nenhum abastecimento.');
    if (o.litros && !o.km && !v) a.push('Tem abastecimento, mas nenhum quilômetro rodado.');
    if (kmAntes && o.kmIni && kmAntes !== o.kmIni) a.push(`O km inicial (${n0(o.kmIni)}) é diferente do último km da quinzena anterior (${n0(kmAntes)}).`);
    if (o.media && mediaHist && !v && Math.abs(o.media / mediaHist - 1) > .15) a.push(`A média deu ${nd(o.media, 2)} km/l e o normal é ${nd(mediaHist, 2)}. Confira os litros e o km.`);
    if (o.temResumo && o.comb && Math.abs(o.comb - o.combPago) > 5) a.push(`O diesel dá ${rs(o.comb)} (litros × preço), mas o que foi pago soma ${rs(o.combPago)}: diferença de ${rs(Math.abs(o.combPago - o.comb))}.`);
    if (o.temFrete && o.total > 0 && Math.abs(o.frete - o.total) < .01) a.push('O frete está exatamente igual à despesa total. Confira se esse é o valor recebido.');
    return a;
  }

  function texto(q, o, cfg) {
    const i = qInfo(q), L = [`*Fechamento ${i.periodo}/${i.ano}*`];
    if (cfg?.nome || cfg?.placa) L.push([cfg.nome, cfg.placa].filter(Boolean).join(' · '));
    if (o.destinos.length) L.push('Destinos: ' + o.destinos.join(', '));
    L.push('');
    if (o.km) L.push(`Km: ${n0(o.kmIni)} a ${n0(o.kmFim)} = ${n0(o.km)} km`);
    if (o.litros) L.push(`Diesel: ${nd(o.litros, 2)} L × R$ ${nd(o.preco, 3)}${o.media ? ` (média ${nd(o.media, 2)} km/l)` : ''}`);
    const [ra, rc, rf] = o.rot || ['à vista', 'cartão', 'FAT/DVD'];
    L.push(`Diesel ${ra}: ${rs(o.cAv)}`, `Diesel ${rc}: ${rs(o.cCt)}`, `Despesas à vista: ${rs(o.dAv)}`, `Despesas cartão: ${rs(o.dCt)}`);
    if (o.dFat) L.push(`Despesas ${rf}: ${rs(o.dFat)}`); // só nas quinzenas antigas
    L.push('');
    L.push(`Despesa total: ${rs(o.total)}`, o.temFrete ? `Frete: ${rs(o.frete)}` : 'Frete: falta lançar');
    if (o.temFrete) L.push(`*Resultado: ${rs(o.resultado)}*`);
    if (o.receber) L.push(`Frete ainda a receber: ${rs(o.receber)}`);
    return L.join('\n');
  }

  // Classifica a despesa pelo que ele escreveu.
  const CATS = {
    'Pedágio': 'pedagio|sem parar|veloe|conectcar|move mais',
    'Alimentação': 'almoco|janta|lanche|cafe|marmita|comida|restaurante|agua|mercado|padaria|churrasc',
    'Manutenção': 'oficina|mecanic|peca|freio|oleo|filtro|embreagem|motor|mola|revisao|eletric|bateria|solda|farol|lampada|correia|manutencao|conserto|retifica',
    'Pneu': 'pneu|borrach|recap|camara|alinhamento|balanceamento',
    'Arla': 'arla',
    'Carga e descarga': 'chapa|descarga|carga|lona|corda|balanca|saca|ajudante',
    'Hotel e pátio': 'hotel|pousada|banho|pernoite|estacionamento|patio',
    'Lavagem': 'lavag|lavar|lava jato|lavou|engrax|lubrific',
    'Prestação e seguro': 'prestacao|parcela|financ|seguro|consorcio|rastread',
    'Documento e imposto': 'ipva|licenc|multa|imposto|contador|antt|sindicato|cartorio|documento|cnh',
    'Outros': ''
  };
  const liso = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function classifica(txt) {
    const t = liso(txt);
    for (const [c, k] of Object.entries(CATS)) if (k && new RegExp(`(^|[^a-z])(${k})`).test(t)) return c;
    return null;
  }

  g.Calc = { dias, maisMeses, parcelas, aPagar, aReceber, valFrete, manut, porDestino, duvidas, qDe, qInfo, qAnda, num, calc, confere, texto, classifica, CATS: Object.keys(CATS), n0, nd, rs, r2, MES, MESL };
})(typeof window === 'undefined' ? globalThis : window);
