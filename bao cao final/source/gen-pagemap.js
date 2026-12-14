// Builds page-map.json from the generated PDF and toc-items.json.
// Run after build:docx + build:pdf; build_report.js does this automatically.
const fs = require('fs');
const path = require('path');
const pdfjs = require('pdfjs-dist/legacy/build/pdf.mjs');

const SRC = __dirname;
const ROOT = path.resolve(SRC, '..');
const PDF = path.join(ROOT, 'BaoCao_DATN_NguyenQuocTuan_2021601564.pdf');
const TOC = path.join(SRC, 'toc-items.json');
const OUT = path.join(SRC, 'page-map.json');

const normalize = (value) =>
  String(value)
    .replace(/^\d+\s+/, '')
    .replace(/\s+/g, '')
    .replace(/\u00a0/g, '')
    .trim();

(async () => {
  if (!fs.existsSync(PDF)) {
    throw new Error('Chưa có PDF. Hãy chạy npm run build:docx và npm run build:pdf trước.');
  }
  const toc = JSON.parse(fs.readFileSync(TOC, 'utf8'));
  const data = new Uint8Array(fs.readFileSync(PDF));
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;
  const pages = [];
  for (let index = 1; index <= doc.numPages; index += 1) {
    const page = await doc.getPage(index);
    const content = await page.getTextContent();
    const raw = content.items
      .map((item) => item.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    const printed = raw.match(/^(\d+)\s+/);
    pages.push({
      pdf: index,
      printed: printed ? Number(printed[1]) : null,
      text: normalize(raw),
    });
  }
  const body = pages.filter((page) => page.printed !== null);
  const map = {};
  const missing = [];
  function find(key, needle, label) {
    const target = normalize(needle);
    const page = body.find((item) => item.text.includes(target));
    if (page) {
      map[key] = page.printed;
      return;
    }
    missing.push(label || key);
  }
  for (const heading of toc.headings) {
    find(`H:${heading.level}:${heading.text}`, heading.text, `H ${heading.text}`);
  }
  for (const figure of toc.figures) {
    find(`F:${figure.number}`, `Hình${figure.number}:`, `F ${figure.number}`);
  }
  for (const table of toc.tables) {
    find(`T:${table.number}`, `Bảng${table.number}:`, `T ${table.number}`);
  }
  fs.writeFileSync(OUT, JSON.stringify(map, null, 2));
  console.log(
    `PAGEMAP: ${Object.keys(map).length} mục, ${body.length} trang body, ${missing.length} mục thiếu`,
  );
  if (missing.length) console.warn(missing.slice(0, 20).join('\n'));
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
