// Gera o .xlsx do ano no mesmo desenho da planilha original, com as fórmulas. Sem biblioteca, funciona sem internet.
(function (g) {
  const C = g.Calc, esc = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const MOEDA = '_-"R$"\\ * #,##0.00_-;[Red]\\-"R$"\\ * #,##0.00_-;_-"R$"\\ * "-"??_-;_-@_-';
  const FMT = { g: 0, km: 3, d2: 4, moeda: 164, d3: 165, data: 166 };

  function estilos() {
    const xfs = [], idx = {};
    return {
      s(fonte, fundo, borda, fmt, alin) {
        const k = [fonte, fundo, borda, fmt, alin].join();
        if (!(k in idx)) { idx[k] = xfs.length; xfs.push(`<xf numFmtId="${FMT[fmt]}" fontId="${fonte}" fillId="${fundo}" borderId="${borda}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${alin}" vertical="center"/></xf>`); }
        return idx[k];
      },
      xml: () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="3"><numFmt numFmtId="164" formatCode="${esc(MOEDA)}"/><numFmt numFmtId="165" formatCode="#,##0.000"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy"/></numFmts><fonts count="4"><font><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="12"/><name val="Calibri"/></font><font><b/><sz val="24"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFC400"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F0EC"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`
    };
  }
  const cel = (ref, s, v, f) => {
    if (f) return typeof v === 'string' ? `<c r="${ref}" s="${s}" t="str"><f>${esc(f)}</f><v>${esc(v)}</v></c>` : `<c r="${ref}" s="${s}"><f>${esc(f)}</f><v>${v ?? 0}</v></c>`;
    if (v === null || v === undefined || v === '') return `<c r="${ref}" s="${s}"/>`;
    return typeof v === 'number' ? `<c r="${ref}" s="${s}"><v>${v}</v></c>` : `<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
  };
  const folha = (linhas, cols, extra) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${extra.congela}" topLeftCell="A${extra.congela + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"${extra.esconde === i + 1 ? ' hidden="1"' : ''}/>`).join('')}</cols><sheetData>${linhas.map(([r, cs, h]) => `<row r="${r}"${h ? ` ht="${h}" customHeight="1"` : ''}>${cs.join('')}</row>`).join('')}</sheetData>${extra.junta ? `<mergeCells count="${extra.junta.length}">${extra.junta.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="${extra.alt ?? 1}"/></worksheet>`;

  // A coluna Q (FAT/DVD) saiu do aplicativo. Fica escondida, e só aparece no ano que tem valor antigo nela.
  function semestre(ano, meio, porQ, st, cfg, rot) {
    const temFat = Object.entries(porQ).some(([q, l]) => q.startsWith(ano + '-') && C.calc(l).dFat > 0);
    const L = [], tit = st.s(2, 0, 0, 'g', 'center'), grp = st.s(3, 2, 1, 'g', 'center'), cab = st.s(1, 3, 1, 'g', 'center');
    const tx = st.s(0, 0, 1, 'g', 'left'), ce = st.s(0, 0, 1, 'g', 'center');
    const S = { km: st.s(0, 0, 1, 'km', 'right'), KM: st.s(1, 0, 1, 'km', 'right'), d2: st.s(0, 0, 1, 'd2', 'right'), D2: st.s(1, 0, 1, 'd2', 'right'), d3: st.s(0, 0, 1, 'd3', 'right'), m: st.s(0, 0, 1, 'moeda', 'right'), M: st.s(1, 0, 1, 'moeda', 'right') };
    L.push([1, [cel('B1', tit, `RELATORIO DE VIAGEM - ${ano}`)], 24]);
    const quem = [cfg?.nome, cfg?.placa].filter(Boolean).join(' - ');
    if (quem) L.push([3, [cel('B3', st.s(1, 0, 0, 'g', 'left'), quem)]]);
    const faixa = (a, b, t) => { const o = []; for (let c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) o.push(cel(String.fromCharCode(c) + 4, grp, c === a.charCodeAt(0) ? t : null)); return o; };
    L.push([4, [...faixa('B', 'F', 'QUILOMETRAGEM'), ...faixa('H', 'M', 'ABASTECIMENTO'), ...faixa('O', 'S', 'DESPESAS'), ...faixa('U', 'V', 'FECHAMENTO')], 20]);
    const H = { B: 'DESTINO', C: 'DATA', D: 'INICIAL', E: 'FINAL', F: 'TOTAL', H: 'LITROS', I: 'VLR LITRO', J: 'VALOR', K: 'MEDIA', L: rot[0], M: rot[1], O: 'A VISTA', P: 'CARTAO', Q: rot[2], R: 'TOTAL', S: 'DESPESA TOTAL', U: 'FRETE', V: 'RESULTADO' };
    L.push([5, Object.entries(H).map(([c, t]) => cel(c + 5, cab, t)), 18]);
    let r = 6;
    for (let m = meio === 1 ? 1 : 7; m <= (meio === 1 ? 6 : 12); m++) {
      for (const n of [1, 2]) {
        const q = `${ano}-${String(m).padStart(2, '0')}-${n}`, o = C.calc(porQ[q] || []), z = v => v || null;
        L.push([r, [
          cel('B' + r, tx, o.destinos.join(' / ')), cel('C' + r, ce, C.qInfo(q).planilha), cel('D' + r, S.km, o.kmIni), cel('E' + r, S.km, o.kmFim), cel('F' + r, S.KM, o.km, `E${r}-D${r}`),
          cel('H' + r, S.d2, z(o.litros)), cel('I' + r, S.d3, z(o.preco)), cel('J' + r, S.M, o.litros * (o.preco || 0), `H${r}*I${r}`), cel('K' + r, S.D2, o.litros ? o.km / o.litros : '', `IFERROR(F${r}/H${r},"")`), cel('L' + r, S.d2, z(o.cAv)), cel('M' + r, S.d2, z(o.cCt)),
          cel('O' + r, S.d2, z(o.dAv)), cel('P' + r, S.d2, z(o.dCt)), cel('Q' + r, S.d2, z(o.dFat)), cel('R' + r, S.D2, o.desp, `O${r}+P${r}+Q${r}`), cel('S' + r, S.M, o.total, `R${r}+M${r}+L${r}`),
          cel('U' + r, S.m, z(o.frete)), cel('V' + r, S.M, o.resultado, `U${r}-S${r}`)], 18]);
        r++;
      }
      r++;
    }
    const fim = r - 2, tot = C.calc(Object.entries(porQ).filter(([q]) => { const i = C.qInfo(q); return i.ano === ano && (i.mes <= 6) === (meio === 1); }).flatMap(x => x[1]));
    const kmT = Object.entries(porQ).filter(([q]) => { const i = C.qInfo(q); return i.ano === ano && (i.mes <= 6) === (meio === 1); }).reduce((s, [, l]) => s + C.calc(l).km, 0);
    const T = { F: ['KM', kmT], H: ['D2', tot.litros], J: ['M', tot.litros * (tot.preco || 0)], L: ['D2', tot.cAv], M: ['D2', tot.cCt], O: ['D2', tot.dAv], P: ['D2', tot.dCt], Q: ['D2', tot.dFat], R: ['D2', tot.desp], S: ['M', tot.total], U: ['M', tot.frete], V: ['M', tot.resultado] };
    const linha = [cel('B' + r, cab, 'TOTAL')];
    for (const c of 'CDEFHIJKLMOPQRSUV') linha.push(c === 'K' ? cel('K' + r, S.D2, tot.litros ? kmT / tot.litros : '', `IFERROR(F${r}/H${r},"")`) : T[c] ? cel(c + r, S[T[c][0]], T[c][1], `SUM(${c}6:${c}${fim})`) : cel(c + r, cab, null));
    L.push([r, linha, 20]);
    return folha(L, [1.3, 24, 14.5, 11, 11, 10, 1, 11.5, 11, 17, 9.5, 12.5, 12.5, 1, 12.5, 12.5, 12.5, 12.5, 18, 1, 18, 18], { congela: 5, esconde: temFat ? 0 : 17, junta: ['B1:V2', 'B4:F4', 'H4:M4', 'O4:S4', 'U4:V4'] });
  }

  function lancamentos(ano, l, st) {
    const cab = st.s(1, 2, 1, 'g', 'center'), tx = st.s(0, 0, 1, 'g', 'left'), dt = st.s(0, 0, 1, 'data', 'center'), km = st.s(0, 0, 1, 'km', 'right'), d2 = st.s(0, 0, 1, 'd2', 'right'), d3 = st.s(0, 0, 1, 'd3', 'right'), mo = st.s(0, 0, 1, 'moeda', 'right');
    const serial = d => { const [y, m, x] = d.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, x) / 864e5) + 25569; };
    const PG = { av: 'À vista', ct: 'Cartão', fat: 'FAT/DVD' }, TP = { viagem: 'Viagem', comb: 'Combustível', desp: 'Despesa', frete: 'Frete', resumo: 'Totais da quinzena' };
    const L = [[1, ['DATA', 'TIPO', 'DESCRIÇÃO', 'CATEGORIA', 'KM INICIAL', 'KM FINAL', 'LITROS', 'VLR LITRO', 'PAGAMENTO', 'GASTO', 'FRETE'].map((t, i) => cel(String.fromCharCode(65 + i) + 1, cab, t)), 20]];
    l.filter(x => x.data.startsWith(ano + '-')).sort((a, b) => a.data < b.data ? -1 : a.data > b.data ? 1 : 0).forEach((x, i) => {
      const r = i + 2, gasto = x.t === 'resumo' ? C.calc([x]).total : x.t === 'comb' || x.t === 'desp' ? x.valor : null;
      L.push([r, [cel('A' + r, dt, serial(x.data)), cel('B' + r, tx, TP[x.t]), cel('C' + r, tx, x.destino || x.obs || x.local), cel('D' + r, tx, x.cat), cel('E' + r, km, x.ini), cel('F' + r, km, x.fim), cel('G' + r, d2, x.litros), cel('H' + r, d3, x.preco || (x.t === 'comb' && x.litros ? x.valor / x.litros : null)), cel('I' + r, tx, PG[x.pag]), cel('J' + r, mo, gasto), cel('K' + r, mo, x.t === 'frete' ? x.valor : x.frete)]]);
    });
    return folha(L, [13, 20, 32, 22, 13, 13, 11, 11, 13, 17, 17], { congela: 1, alt: 0 });
  }

  const tab = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = tab[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(arqs) {
    const enc = new TextEncoder(), partes = [], dir = []; let pos = 0;
    const cab = (sig, tam) => { const d = new DataView(new ArrayBuffer(tam)); d.setUint32(0, sig, true); return d; };
    for (const [nome, txt] of arqs) {
      const n = enc.encode(nome), b = enc.encode(txt), k = crc(b);
      const h = cab(0x04034b50, 30); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x5C21, true); h.setUint32(14, k, true); h.setUint32(18, b.length, true); h.setUint32(22, b.length, true); h.setUint16(26, n.length, true);
      const c = cab(0x02014b50, 46); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x800, true); c.setUint16(14, 0x5C21, true); c.setUint32(16, k, true); c.setUint32(20, b.length, true); c.setUint32(24, b.length, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
      partes.push(new Uint8Array(h.buffer), n, b); dir.push(new Uint8Array(c.buffer), n); pos += 30 + n.length + b.length;
    }
    const tam = dir.reduce((s, x) => s + x.length, 0), f = cab(0x06054b50, 22);
    f.setUint16(8, arqs.length, true); f.setUint16(10, arqs.length, true); f.setUint32(12, tam, true); f.setUint32(16, pos, true);
    const tudo = [...partes, ...dir, new Uint8Array(f.buffer)], out = new Uint8Array(pos + tam + 22); let o = 0;
    for (const p of tudo) { out.set(p, o); o += p.length; }
    return out;
  }

  function planilha(ano, lanc, cfg) {
    const st = estilos(); st.s(0, 0, 0, 'g', 'left');
    const porQ = {}; for (const x of lanc) (porQ[C.qDe(x.data)] ||= []).push(x);
    const rot = (lanc.find(x => x.rot && x.data.startsWith(ano + '-'))?.rot || ['DIES/AV', 'CARTÃO', 'FAT/DVD']).map(s => s.toUpperCase());
    const nomes = [`${ano} JAN-JUN`, `${ano} JUL-DEZ`, 'LANCAMENTOS'];
    const fs = [semestre(ano, 1, porQ, st, cfg, rot), semestre(ano, 2, porQ, st, cfg, rot), lancamentos(ano, lanc, st)];
    const T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', RL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    return zip([
      ['[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/>${fs.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${X}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${RL}"><sheets>${nomes.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${fs.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId9" Type="${RL}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', st.xml()],
      ...fs.map((f, i) => [`xl/worksheets/sheet${i + 1}.xml`, f])
    ]);
  }
  g.Planilha = { planilha };
})(typeof window === 'undefined' ? globalThis : window);
