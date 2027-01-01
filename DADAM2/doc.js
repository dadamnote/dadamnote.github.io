// 문서 변환: 모든 처리는 이 브라우저 안에서만 한다 (파일을 보내지 않음).
// 읽기·한글 쓰기: kordoc(MIT), 워드 쓰기: docx(MIT), 표 읽기: marked(MIT), 압축: JSZip(MIT)
'use strict';
(() => {
const $ = id => document.getElementById(id);
const IN_DOC = ['hwp','hwpx','hml','docx','xlsx','xls','pdf','txt','md','csv'], IN_IMG = ['png','jpg','jpeg','webp','bmp','gif'];
const OUT_DOC = {hwpx:'한글 (hwpx)', docx:'워드 (docx)', xlsx:'엑셀 (xlsx) · 표만', pdf:'PDF (인쇄 창)', txt:'텍스트 (txt)', md:'마크다운 (md)'};
const OUT_IMG = {jpg:'JPG', png:'PNG', webp:'WEBP'};
const MAX = 50 * 1048576;
const ext = n => n.split('.').pop().toLowerCase(), base = n => n.replace(/\.[^.]+$/, '');
const size = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

const css = document.createElement('style');
css.textContent = `.nav button[data-mode="doc"]::before{content:"文";font-size:11px}#docPane .grid{grid-template-columns:minmax(0,1fr) minmax(0,1.6fr)}#docList{display:grid;gap:5px;margin-top:9px}.docrow{display:flex;align-items:center;gap:7px;border:1px solid #e8ecee;border-radius:5px;padding:5px 7px;font-size:11.5px;min-width:0}.docrow b{flex:1;min-width:0;font-weight:600;overflow-wrap:anywhere}.docrow small{display:block;font-weight:400;color:#65727b}.docrow small.bad{color:#a53b29}.docrow button{padding:3px 8px;min-height:25px;font-size:11px}@media(max-width:580px){#docPane .grid{grid-template-columns:1fr}}`;
document.head.append(css);

const nav = document.querySelector('nav.nav'), media = document.querySelector('main > .grid');
const btn = document.createElement('button'); btn.dataset.mode = 'doc'; btn.textContent = '문서 변환'; nav.append(btn);
const pane = document.createElement('div'); pane.id = 'docPane'; pane.hidden = true;
pane.innerHTML = `<div class="grid"><section class="card"><h2>문서 파일</h2><div id="docDrop" class="drop" tabindex="0" role="button" aria-label="문서 파일 선택"><strong>＋ 파일 선택</strong><span class="muted">여러 개를 끌어 놓아도 됩니다</span></div><input id="docFile" type="file" multiple hidden accept="${[...IN_DOC, ...IN_IMG].map(x => '.' + x).join()}"><label class="field">바꿀 형식<select id="docFmt"></select></label><div class="row"><button id="docRun" class="primary" disabled>변환</button><button id="docZip" disabled>모두 받기</button><button id="docClear" disabled>비우기</button></div><p class="hint">한글·워드·엑셀·PDF의 글과 표를 옮깁니다. 글꼴, 그림, 쪽 배치는 옮겨지지 않습니다. 스캔한 PDF는 글자가 없어 그림으로만 바꿀 수 있습니다.</p></section><section class="card"><h2>결과</h2><p id="docStatus" class="muted" role="status">파일을 선택하세요. 파일은 이 기기 밖으로 나가지 않습니다.</p><div id="docList"></div></section></div>`;
media.after(pane);
nav.querySelectorAll('button').forEach(b => { const old = b.onclick; b.onclick = () => {
  const doc = b === btn; if (!doc && old) old();
  pane.hidden = !doc; media.hidden = doc;
  nav.querySelectorAll('button').forEach(x => x.classList.toggle('active', x === b));
}; });

let items = [], busy = false, lib = null, pdfjs = null;
const say = t => { $('docStatus').textContent = t; };
const load = async () => { if (!lib) { say('변환 도구를 불러오는 중입니다. 처음 한 번만 조금 걸립니다.'); globalThis.DC_CMAP = new URL('../pdfjs/cmaps/', location.href).href; lib = await import('./docconv.mjs?v=1'); } return lib; };
const loadPdf = async () => { if (!pdfjs) { pdfjs = await import('../pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('../pdfjs/pdf.worker.min.mjs', location.href).href; } return pdfjs; };

function formats() {
  const img = items.length && items.every(i => IN_IMG.includes(ext(i.f.name))), pdf = items.length && items.every(i => ext(i.f.name) === 'pdf');
  const o = img ? {...OUT_IMG, pdf: 'PDF (인쇄 창)'} : pdf ? {...OUT_DOC, png: '그림 (png) · 쪽마다 1장'} : OUT_DOC;
  const keep = $('docFmt').value; $('docFmt').replaceChildren(...Object.entries(o).map(([v, t]) => new Option(t, v))); if (o[keep]) $('docFmt').value = keep;
}
function draw() {
  $('docRun').disabled = busy || !items.length; $('docClear').disabled = busy || !items.length; $('docFmt').disabled = busy;
  $('docZip').disabled = busy || items.reduce((n, i) => n + i.out.length, 0) < 2;
  $('docList').replaceChildren(...items.map(i => {
    const r = document.createElement('div'); r.className = 'docrow';
    const b = document.createElement('b'), s = document.createElement('small'); b.textContent = i.f.name; s.textContent = i.msg || size(i.f.size); if (i.bad) s.className = 'bad'; b.append(s); r.append(b);
    if (i.out.length) { const d = document.createElement('button'); d.textContent = i.out.length > 1 ? i.out.length + '장 받기' : '받기'; d.onclick = () => i.out.length > 1 ? zip(i.out, base(i.f.name)) : save(i.out[0].blob, i.out[0].name); r.append(d); }
    if (i.print) { const d = document.createElement('button'); d.textContent = '인쇄 창 열기'; d.onclick = () => print(i); r.append(d); }
    return r;
  }));
}
function add(files) {
  if (busy) return; let skip = 0;
  for (const f of files) { if (![...IN_DOC, ...IN_IMG].includes(ext(f.name)) || f.size > MAX) { skip++; continue; } items.push({f, out: [], msg: ''}); }
  const im = items.filter(i => IN_IMG.includes(ext(i.f.name))).length;
  say(skip ? skip + '개는 지원하지 않는 형식이거나 50MB를 넘어 뺐습니다.' : im && im < items.length ? '그림과 문서는 따로 변환해 주세요.' : items.length + '개를 골랐습니다.');
  formats(); draw();
}
function save(blob, name) { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 30000); }
async function zip(list, name) { const {JSZip} = await load(), z = new JSZip(), used = {}; for (const o of list) { let n = o.name; used[n] = (used[n] || 0) + 1; if (used[n] > 1) n = base(n) + ' (' + used[n] + ').' + ext(n); z.file(n, o.blob); } save(await z.generateAsync({type: 'blob', compression: 'DEFLATE'}), name + '.zip'); }

const textOf = buf => { const b = new Uint8Array(buf); if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(buf); try { return new TextDecoder('utf-8', {fatal: true}).decode(buf); } catch { return new TextDecoder('euc-kr').decode(buf); } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
function csvHtml(t) {
  const rows = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const h = t[i]; if (q) { if (h === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += h; } else if (h === '"') q = true; else if (h === ',') { r.push(c); c = ''; } else if (h === '\n') { r.push(c.replace(/\r$/, '')); rows.push(r); r = []; c = ''; } else c += h; }
  if (c || r.length) { r.push(c.replace(/\r$/, '')); rows.push(r); }
  return '<table>' + rows.map(x => '<tr>' + x.map(y => '<td>' + esc(y) + '</td>').join('') + '</tr>').join('') + '</table>';
}
// 결과 HTML 은 화면에 바로 넣지 않고 DOMParser 로만 다룬다 (스크립트가 실행되지 않음)
const dom = html => { const d = new DOMParser().parseFromString(html, 'text/html'); d.querySelectorAll('script,style,iframe,object,embed,link,meta,img,svg,form').forEach(e => e.remove()); d.querySelectorAll('*').forEach(e => [...e.attributes].forEach(a => { if (!/^(colspan|rowspan|align|start)$/.test(a.name)) e.removeAttribute(a.name); })); return d.body; };
async function read(f) {
  const e = ext(f.name), buf = await f.arrayBuffer(), L = await load();
  if (e === 'txt') { const t = textOf(buf).replace(/^\uFEFF/, ''); return {md: t, body: dom(t.split(/\r?\n/).map(x => '<p>' + esc(x) + '</p>').join('')), plain: t}; }
  if (e === 'csv') { const h = csvHtml(textOf(buf).replace(/^\uFEFF/, '')); return {md: h, body: dom(h)}; }
  if (e === 'md') { const t = textOf(buf).replace(/^\uFEFF/, ''); return {md: t, body: dom(L.marked.parse(t))}; }
  const r = await L.parse(buf.slice(0));
  if (!r.success) throw new Error(/encrypt|password|암호|DRM/i.test((r.code || '') + r.error) ? '암호가 걸린 문서라 열 수 없습니다.' : '읽지 못했습니다: ' + (r.error || '알 수 없는 오류'));
  const md = (r.markdown || '').trim();
  if (!md.replace(/!\[[^\]]*\]\([^)]*\)|[\s#|\-]/g, '')) throw new Error(e === 'pdf' ? '글자가 없는 PDF(스캔본)입니다. 형식을 그림(png)으로 골라 주세요.' : '글이나 표가 없습니다.');
  return {md, body: dom(L.marked.parse(md))};
}
const cellText = c => { const k = c.cloneNode(true); k.querySelectorAll('br').forEach(b => b.replaceWith('\n')); return k.textContent.trim(); };
// 병합을 풀어 행·열 위치를 계산
function gridOf(t) { const g = [], out = []; [...t.rows].forEach((tr, r) => { g[r] = g[r] || []; let c = 0; for (const td of tr.cells) { while (g[r][c]) c++; const rs = Math.max(1, Math.min(td.rowSpan || 1, t.rows.length - r)), cs = Math.max(1, td.colSpan || 1); for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) { g[r + i] = g[r + i] || []; g[r + i][c + j] = 1; } out.push({r, c, rs, cs, td, head: td.tagName === 'TH'}); c += cs; } }); return {cells: out, cols: Math.max(1, ...g.map(x => x.length))}; }
function num(s) { const t = s.replace(/\s/g, ''); if (!/^[△▲\-−(]?\d{1,3}(,\d{3})+(\.\d+)?\)?$|^[△▲\-−(]?\d{1,15}(\.\d+)?\)?$/.test(t) || /^0\d/.test(t) || (t[0] === '(') !== t.endsWith(')')) return null; const digits = t.replace(/[^\d.]/g, ''); if (digits.replace('.', '').length > 15) return null; const plainSmallParen = t[0] === '(' && !t.includes(',') && digits.length < 3; if (plainSmallParen) return null; const v = Number(digits); return /^[△▲\-−(]/.test(t) ? -v : v; }
const colName = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
const xesc = s => esc(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
async function toXlsx(body) {
  const {JSZip} = await load(), tables = [...body.querySelectorAll('table')].filter(t => !t.parentElement.closest('table'));
  if (!tables.length) throw new Error('표가 없어 엑셀로 바꿀 것이 없습니다.');
  const z = new JSZip(), H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const names = [], used = new Set();
  tables.forEach((t, k) => { let p = t.previousElementSibling, n = p && /^H[1-6]$/.test(p.tagName) ? p.textContent : ''; n = n.replace(/[\\/?*\[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 25) || '표' + (k + 1); let m = n, i = 2; while (used.has(m.toLowerCase())) m = n + ' ' + i++; used.add(m.toLowerCase()); names.push(m);
    const {cells, cols} = gridOf(t), rows = {}, wid = Array(cols).fill(8), merges = [];
    for (const c of cells) { const s = cellText(c.td), v = c.head && !s.includes(',') ? null : num(s), ref = colName(c.c) + (c.r + 1), st = v !== null ? (Number.isInteger(v) ? 3 : 4) : c.head ? 1 : 2; (rows[c.r] = rows[c.r] || []).push([c.c, v === null ? `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${xesc(s)}</t></is></c>` : `<c r="${ref}" s="${st}"><v>${v}</v></c>`]); if (c.rs > 1 || c.cs > 1) { merges.push(ref + ':' + colName(c.c + c.cs - 1) + (c.r + c.rs)); for (let i = 0; i < c.rs; i++) for (let j = 0; j < c.cs; j++) if (i || j) (rows[c.r + i] = rows[c.r + i] || []).push([c.c + j, `<c r="${colName(c.c + j)}${c.r + i + 1}" s="2"/>`]); } if (c.cs === 1) wid[c.c] = Math.min(50, Math.max(wid[c.c], ...s.split('\n').map(x => [...x].reduce((a, h) => a + (h.charCodeAt(0) > 255 ? 2 : 1), 2)))); }
    z.file(`xl/worksheets/sheet${k + 1}.xml`, H + `<worksheet ${NS}><cols>${wid.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${Object.keys(rows).map(Number).sort((a, b) => a - b).map(r => `<row r="${r + 1}">${rows[r].sort((a, b) => a[0] - b[0]).map(x => x[1]).join('')}</row>`).join('')}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}</worksheet>`);
  });
  z.file('[Content_Types].xml', H + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels', H + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  z.file('xl/workbook.xml', H + `<workbook ${NS} xmlns:r="${R}"><sheets>${names.map((n, i) => `<sheet name="${xesc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels', H + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${names.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`);
  const al = '<alignment vertical="center" wrapText="1"/>';
  z.file('xl/styles.xml', H + `<styleSheet ${NS}><numFmts count="2"><numFmt numFmtId="170" formatCode="#,##0;\\(#,##0\\)"/><numFmt numFmtId="171" formatCode="#,##0.##########;\\(#,##0.##########\\)"/></numFmts><fonts count="2"><font><sz val="10"/><name val="맑은 고딕"/></font><font><b/><sz val="10"/><name val="맑은 고딕"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2F2F2"/></patternFill></fill></fills><borders count="2"><border/><border>${['left', 'right', 'top', 'bottom'].map(s => `<${s} style="thin"><color rgb="FFBFBFBF"/></${s}>`).join('')}</border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf xfId="0" borderId="1" applyBorder="1" applyAlignment="1">${al}</xf><xf xfId="0" numFmtId="170" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1">${al}</xf><xf xfId="0" numFmtId="171" borderId="1" applyNumberFormat="1" applyBorder="1" applyAlignment="1">${al}</xf></cellXfs></styleSheet>`);
  return z.generateAsync({type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE'});
}
const BLOCK = /^(P|DIV|H[1-6]|UL|OL|LI|TABLE|BLOCKQUOTE|PRE|HR|SECTION|ARTICLE|DL|DT|DD)$/;
async function toDocx(body) {
  const {docx: D} = await load(), font = '맑은 고딕';
  const runs = (n, st = {}) => [...n.childNodes].flatMap(c => { if (c.nodeType === 3) return c.data ? [new D.TextRun({text: c.data.replace(/\s*\n\s*/g, ' '), ...st})] : []; if (c.nodeType !== 1) return []; if (c.tagName === 'BR') return [new D.TextRun({break: 1})]; const t = c.tagName; return runs(c, {...st, ...(/^(B|STRONG)$/.test(t) && {bold: true}), ...(/^(I|EM)$/.test(t) && {italics: true}), ...(t === 'U' && {underline: {}}), ...(/^(DEL|S)$/.test(t) && {strike: true}), ...(t === 'SUP' && {superScript: true}), ...(t === 'SUB' && {subScript: true})}); });
  const frag = nodes => { const d = body.ownerDocument.createElement('div'); nodes.forEach(n => d.append(n.cloneNode(true))); return d; };
  const blocks = (n, lv = 0, st = {}) => { const out = []; let inl = []; const flush = () => { if (inl.some(x => x.nodeType === 1 || x.data.trim())) out.push(new D.Paragraph({children: runs(frag(inl), st), indent: lv ? {left: lv * 400} : undefined})); inl = []; };
    for (const c of n.childNodes) { if (c.nodeType !== 1 || !BLOCK.test(c.tagName)) { if (c.nodeType === 1 || c.nodeType === 3) inl.push(c); continue; } flush(); const t = c.tagName;
      if (/^H/.test(t) && t !== 'HR') out.push(new D.Paragraph({children: runs(c, {bold: true, size: [0, 32, 28, 25, 23, 22, 22][t[1]], color: '222222'}), heading: 'Heading' + t[1], spacing: {before: 200, after: 80}}));
      else if (t === 'TABLE') out.push(table(c), new D.Paragraph({}));
      else if (t === 'UL' || t === 'OL') [...c.children].forEach((li, i) => { const sub = [...li.children].filter(x => BLOCK.test(x.tagName) && x.tagName !== 'P'), k = li.cloneNode(true); [...k.children].forEach(x => { if (BLOCK.test(x.tagName) && x.tagName !== 'P') x.remove(); }); out.push(new D.Paragraph({children: [new D.TextRun(t === 'OL' ? (Number(c.getAttribute('start') || 1) + i) + '. ' : '• '), ...runs(k.querySelector('p') ? frag([...k.querySelectorAll('p')].flatMap(p => [...p.childNodes])) : k)], indent: {left: 300 + lv * 400, hanging: 250}})); sub.forEach(s => out.push(...blocks(frag([s]), lv + 1))); });
      else if (t === 'P') out.push(new D.Paragraph({children: runs(c, st), spacing: {after: 80}, indent: lv ? {left: lv * 400} : undefined}));
      else if (t === 'PRE') c.textContent.split('\n').forEach(x => out.push(new D.Paragraph({children: [new D.TextRun(x)]})));
      else if (t !== 'HR') out.push(...blocks(c, t === 'BLOCKQUOTE' ? lv + 1 : lv, st)); }
    flush(); return out; };
  const table = t => { const {cells, cols} = gridOf(t), w = Math.floor(9638 / cols), b = {style: 'single', size: 4, color: '999999'}; return new D.Table({width: {size: w * cols, type: 'dxa'}, columnWidths: Array(cols).fill(w), rows: [...t.rows].map((_, r) => new D.TableRow({children: cells.filter(c => c.r === r).map(c => { const k = blocks(c.td, 0, c.head ? {bold: true} : {}); if (k.at(-1) instanceof D.Table || !k.length) k.push(new D.Paragraph({})); return new D.TableCell({children: k, rowSpan: c.rs, columnSpan: c.cs, width: {size: w * c.cs, type: 'dxa'}, verticalAlign: 'center', margins: {top: 40, bottom: 40, left: 80, right: 80}, borders: {top: b, bottom: b, left: b, right: b}, shading: c.head ? {fill: 'F2F2F2', type: 'clear', color: 'auto'} : undefined}); })}))}); };
  const doc = new D.Document({creator: '다담노트', styles: {default: {document: {run: {font: {ascii: font, hAnsi: font, eastAsia: font, cs: font}, size: 20}}}}, sections: [{properties: {page: {size: {width: 11906, height: 16838}, margin: {top: 1134, bottom: 1134, left: 1134, right: 1134}}}, children: blocks(body)}]});
  return D.Packer.toBlob(doc);
}
function toText(body) { const k = body.cloneNode(true); k.querySelectorAll('br').forEach(b => b.replaceWith('\n')); [...k.querySelectorAll('table')].reverse().forEach(t => t.replaceWith('\n' + [...t.rows].map(r => [...r.cells].map(c => c.textContent.trim().replace(/\s*\n\s*/g, ' ')).join('\t')).join('\n') + '\n\n')); k.querySelectorAll('li').forEach(l => l.prepend('- ')); k.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,pre').forEach(e => e.append('\n')); return k.textContent.replace(/\n{3,}/g, '\n\n').trim() + '\n'; }
async function toHwpx(r) { const L = await load(); const out = await L.markdownToHwpx(r.plain !== undefined ? r.plain.replace(/\r?\n/g, '\n\n') : r.md); const v = L.validateHwpx ? await L.validateHwpx(out) : null; if (v && v.ok === false) throw new Error('한글 파일을 만들다가 구조 오류가 났습니다.'); return new Blob([out], {type: 'application/hwp+zip'}); }
async function picture(f, fmt) { const b = await createImageBitmap(f), c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const x = c.getContext('2d'); if (fmt === 'jpg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(b, 0, 0); b.close(); const r = await new Promise(k => c.toBlob(k, {jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp'}[fmt], .92)); if (!r) throw new Error('그림이 너무 커서 바꾸지 못했습니다.'); if (fmt === 'webp' && r.type !== 'image/webp') throw new Error('이 브라우저는 WEBP 저장을 지원하지 않습니다.'); return r; }
async function pdfPages(f, step) { const P = await loadPdf(), d = await P.getDocument({data: await f.arrayBuffer(), cMapUrl: '../pdfjs/cmaps/', cMapPacked: true}).promise, out = [], w = String(d.numPages).length; for (let i = 1; i <= d.numPages; i++) { step(i, d.numPages); const p = await d.getPage(i), v0 = p.getViewport({scale: 1}), v = p.getViewport({scale: Math.min(2, 4000 / Math.max(v0.width, v0.height))}), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await p.render({canvasContext: c.getContext('2d'), viewport: v}).promise; out.push({name: base(f.name) + '_' + String(i).padStart(w, '0') + '.png', blob: await new Promise(k => c.toBlob(k, 'image/png'))}); c.width = c.height = 0; } d.destroy(); return out; }
function print(i) {
  document.querySelectorAll('iframe.docprint').forEach(x => x.remove());
  const fr = document.createElement('iframe'); fr.className = 'docprint'; fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.append(fr);
  const d = fr.contentDocument; d.title = base(i.f.name);
  const s = d.createElement('style'); s.textContent = '@page{size:A4;margin:18mm}body{font:10.5pt/1.6 "Malgun Gothic","Apple SD Gothic Neo",sans-serif;color:#111;margin:0}table{border-collapse:collapse;width:100%;margin:8px 0}td,th{border:1px solid #888;padding:3px 6px;font-size:9.5pt;overflow-wrap:anywhere}th{background:#f2f2f2}tr{break-inside:avoid}h1{font-size:16pt}h2{font-size:13.5pt}h3{font-size:12pt}p{margin:4px 0}img{max-width:100%;max-height:255mm;display:block;margin:auto}'; d.head.append(s);
  const go = () => { const t = document.title; document.title = base(i.f.name); fr.contentWindow.focus(); fr.contentWindow.print(); document.title = t; };
  if (i.print.img) { const m = d.createElement('img'), u = URL.createObjectURL(i.f); m.onload = go; m.src = u; d.body.append(m); setTimeout(() => URL.revokeObjectURL(u), 60000); } else { d.body.append(...[...i.print.body.cloneNode(true).childNodes].map(n => d.importNode(n, true))); setTimeout(go, 50); }
}
async function run() {
  if (busy || !items.length) return; busy = true; const fmt = $('docFmt').value; let ok = 0;
  items.forEach(i => { i.out = []; i.msg = '기다리는 중'; i.bad = false; i.print = null; }); draw();
  for (const i of items) {
    i.msg = '변환 중'; draw(); say((items.indexOf(i) + 1) + ' / ' + items.length + ' 변환 중');
    try {
      const e = ext(i.f.name), name = base(i.f.name) + '.' + fmt, img = IN_IMG.includes(e);
      if (img && fmt === 'pdf') i.print = {img: 1};
      else if (img) { if (!OUT_IMG[fmt]) throw new Error('그림 파일은 이 형식으로 바꿀 수 없습니다.'); i.out = [{name, blob: await picture(i.f, fmt)}]; }
      else if (fmt === 'png') i.out = await pdfPages(i.f, (a, b) => say(i.f.name + ' ' + a + ' / ' + b + '쪽'));
      else { const r = await read(i.f);
        if (fmt === 'pdf') i.print = {body: r.body};
        else { const blob = fmt === 'hwpx' ? await toHwpx(r) : fmt === 'docx' ? await toDocx(r.body) : fmt === 'xlsx' ? await toXlsx(r.body) : new Blob(['\uFEFF' + (fmt === 'md' ? r.md : r.plain ?? toText(r.body))], {type: 'text/plain;charset=utf-8'}); i.out = [{name, blob}]; } }
      i.msg = i.print ? "인쇄 창에서 'PDF로 저장'을 고르세요" : '완료 · ' + size(i.out.reduce((a, o) => a + o.blob.size, 0)); ok++;
    } catch (x) { console.error(x); i.bad = true; i.msg = x && x.message || '변환하지 못했습니다.'; }
    draw(); await new Promise(k => setTimeout(k));
  }
  busy = false; say(ok + '개 완료' + (ok < items.length ? ', ' + (items.length - ok) + '개 실패' : '') + '. 숫자와 표는 원본과 비교해 확인하세요.'); draw();
}
const drop = $('docDrop'), pick = $('docFile');
drop.onclick = () => pick.click(); drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick.click(); } };
pick.onchange = () => { add(pick.files); pick.value = ''; };
pane.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; pane.ondragleave = () => drop.classList.remove('over'); pane.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); add(e.dataTransfer.files); };
$('docRun').onclick = run; $('docClear').onclick = () => { items = []; formats(); draw(); say('파일을 선택하세요. 파일은 이 기기 밖으로 나가지 않습니다.'); }; $('docZip').onclick = () => zip(items.flatMap(i => i.out), '변환 결과');
formats(); draw(); if (location.hash === '#doc') btn.click();
})();
