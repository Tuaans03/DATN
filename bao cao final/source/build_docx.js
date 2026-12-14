const fs = require('fs');
const path = require('path');
const { imageSize: sizeOf } = require('image-size');
const {
  Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell,
  WidthType, BorderStyle, ImageRun, Header, PageNumber, NumberFormat, SectionType,
  TabStopType, LeaderType, VerticalAlign, ShadingType, HeadingLevel,
} = require('docx');
const tables = require('./tables');

const ROOT = path.resolve(__dirname, '..');
const SCREENS = path.join(ROOT, 'assets', 'screens');
const DIAGRAMS = path.join(ROOT, 'assets', 'diagrams');
const OUT_DOCX = path.join(ROOT, 'BaoCao_DATN_NguyenQuocTuan_2021601564.docx');
const PAGE_MAP_FILE = path.join(__dirname, 'page-map.json');

const TEXT_WIDTH = 8788; // 15.5cm in twips
const FONT = 'Times New Roman';
const BODY_SIZE = 26; // 13pt
const tableCaptions = {
  abbreviations: 'Danh mục các từ viết tắt',
  requirements: 'Yêu cầu chức năng theo vai trò',
  nonfunctional: 'Yêu cầu phi chức năng và cách đáp ứng',
  api_groups: 'Nhóm API theo module nghiệp vụ',
  contract_functions: 'Các hàm chính của CertificateRegistry',
  threats: 'Mô hình mối đe dọa và biện pháp kiểm soát',
  environment: 'Môi trường phát triển và kiểm thử',
  rust_tests: 'Kết quả kiểm thử tích hợp Rust',
  solidity_tests: 'Kết quả kiểm thử hợp đồng Solidity',
  e2e_scenarios: 'Kịch bản kiểm thử chức năng mới',
  uiux_tests: 'Kết quả kiểm thử giao diện và khả năng tiếp cận',
  diverse_courses: 'Các khóa học bổ sung và mức độ đa dạng',
  role_tx_tests: 'Kết quả kiểm thử luồng giao dịch theo vai trò',
  sepolia_evidence: 'Bằng chứng giao dịch trên Sepolia',
  comparison: 'So sánh Web2 thông thường và Edu-Bchain',
  demo_accounts: 'Tài khoản demo',
  api_list: 'Danh sách API tiêu biểu',
  test_summary: 'Tổng hợp kết quả kiểm thử',
  sepolia_tx: 'Giao dịch Sepolia tiêu biểu',
};

const pageMap = fs.existsSync(PAGE_MAP_FILE)
  ? JSON.parse(fs.readFileSync(PAGE_MAP_FILE, 'utf8'))
  : {};

function normalize(text) {
  return String(text).replace(/\s+/g, ' ').trim();
}

function parseMarkdown(raw) {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let buffer = [];
  const flush = () => {
    if (!buffer.length) return;
    blocks.push({ type: 'p', text: normalize(buffer.join(' ')) });
    buffer = [];
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith('```')) {
      flush();
      const code = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) {
        code.push(lines[i]);
        i += 1;
      }
      blocks.push({ type: 'code', text: code.join('\n') });
      continue;
    }
    if (line.startsWith('### ')) {
      flush();
      blocks.push({ type: 'h', level: 3, text: normalize(line.slice(4)) });
      continue;
    }
    if (line.startsWith('## ')) {
      flush();
      blocks.push({ type: 'h', level: 2, text: normalize(line.slice(3)) });
      continue;
    }
    if (line.startsWith('# ')) {
      flush();
      blocks.push({ type: 'h', level: 1, text: normalize(line.slice(2)) });
      continue;
    }
    if (line.startsWith('- ')) {
      flush();
      blocks.push({ type: 'bullet', text: normalize(line.slice(2)) });
      continue;
    }
    const fig = line.match(/^\[FIG:([^|]+)\|(.+)\]$/);
    if (fig) {
      flush();
      blocks.push({ type: 'fig', file: fig[1].trim(), caption: normalize(fig[2]) });
      continue;
    }
    const table = line.match(/^\[TABLE:([^\]]+)\]$/);
    if (table) {
      flush();
      blocks.push({ type: 'table', key: table[1].trim() });
      continue;
    }
    if (line.trim() === '[PAGEBREAK]') {
      flush();
      blocks.push({ type: 'pagebreak' });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    buffer.push(line.trim());
  }
  flush();
  return blocks;
}

const raw = fs.readFileSync(path.join(__dirname, 'content.md'), 'utf8').replace(/^\uFEFF/, '');
const blocks = parseMarkdown(raw);
const bodyStart = blocks.findIndex(
  (b) => b.type === 'h' && b.level === 1 && b.text === 'MỞ ĐẦU',
);
const frontBlocks = blocks.slice(0, bodyStart);
const bodyBlocks = blocks.slice(bodyStart);

let currentChapter = '0';
let figureNo = 0;
let tableNo = 0;
const figures = [];
const tableList = [];
const headings = [];
function chapterOf(text) {
  const chapter = text.match(/^CHƯƠNG\s+(\d+)/i);
  if (chapter) return chapter[1];
  const appendix = text.match(/^PHỤ LỤC\s+([A-Z])/i);
  if (appendix) return appendix[1].toUpperCase();
  return '0';
}
for (const block of bodyBlocks) {
  if (block.type === 'h') {
    headings.push(block);
    if (block.level === 1) {
      currentChapter = chapterOf(block.text);
      figureNo = 0;
      tableNo = 0;
    }
  }
  if (block.type === 'fig') {
    figureNo += 1;
    block.number = `${currentChapter}.${figureNo}`;
    figures.push(block);
  }
  if (block.type === 'table') {
    if (block.key !== 'abbreviations') {
      tableNo += 1;
      block.number = `${currentChapter}.${tableNo}`;
      tableList.push(block);
    }
  }
}

function boldRuns(text, opts = {}) {
  const parts = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.filter(Boolean).map((part) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return new TextRun({ text: part.slice(2, -2), bold: true, ...opts });
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return new TextRun({ text: part.slice(1, -1), font: 'Courier New', size: 22, ...opts });
    }
    return new TextRun({ text: part, ...opts });
  });
}

function p(text, opts = {}) {
  return new Paragraph({
    children: boldRuns(text, opts.run || {}),
    style: opts.style,
    alignment: opts.alignment,
    indent: opts.indent,
    spacing: opts.spacing,
    pageBreakBefore: opts.pageBreakBefore,
    bullet: opts.bullet,
    keepNext: opts.keepNext,
    tabStops: opts.tabStops,
  });
}

function heading(block, pageBreak = false) {
  return new Paragraph({
    children: boldRuns(block.text),
    heading: block.level === 1 ? HeadingLevel.HEADING_1 : block.level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3,
    pageBreakBefore: pageBreak,
  });
}

function codeBlock(text) {
  const lines = text.split('\n');
  return lines.map(
    (line, index) =>
      new Paragraph({
        children: [new TextRun({ text: line || ' ', font: 'Courier New', size: 20 })],
        style: 'Code',
        spacing: { line: 240, after: index === lines.length - 1 ? 180 : 0 },
      }),
  );
}

function resolveImage(file) {
  const diagram = path.join(DIAGRAMS, file);
  if (fs.existsSync(diagram)) return diagram;
  return path.join(SCREENS, file);
}

function figureBlock(block) {
  const file = resolveImage(block.file);
  if (!fs.existsSync(file)) {
    return [p(`[Thiếu hình: ${block.file}]`, { alignment: AlignmentType.CENTER })];
  }
  const data = fs.readFileSync(file);
  const meta = sizeOf(data);
  const maxW = 580;
  const maxH = 720;
  const scale = Math.min(maxW / meta.width, maxH / meta.height, 1);
  const width = Math.round(meta.width * scale);
  const height = Math.round(meta.height * scale);
  const type = block.file.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
  return [
    new Paragraph({
      children: [
        new ImageRun({ type, data, transformation: { width, height } }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { before: 120, after: 60 },
      keepNext: true,
    }),
    new Paragraph({
      children: [new TextRun({ text: `Hình ${block.number}: ${block.caption}`, italics: true })],
      style: 'Caption',
      keepNext: false,
    }),
  ];
}

function cellParagraph(text, bold = false, align = AlignmentType.LEFT) {
  return new Paragraph({
    children: [new TextRun({ text: String(text), bold, font: FONT, size: 22 })],
    alignment: align,
    spacing: { line: 240, after: 0 },
    indent: { firstLine: 0 },
  });
}

function tableBlock(block) {
  const data = tables[block.key];
  if (!data) return [p(`[Thiếu bảng: ${block.key}]`)];
  const children = [];
  if (block.number) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Bảng ${block.number}: ${tableCaptions[block.key] || block.key}`,
            bold: true,
            size: 24,
          }),
        ],
        alignment: AlignmentType.CENTER,
        spacing: { before: 160, after: 80 },
        keepNext: true,
      }),
    );
  }
  const total = data.widths ? data.widths.reduce((a, b) => a + b, 0) : data.headers.length;
  const widths = data.widths
    ? data.widths.map((w) => Math.round((w / total) * TEXT_WIDTH))
    : data.headers.map(() => Math.round(TEXT_WIDTH / data.headers.length));
  const rows = [
    new TableRow({
      tableHeader: true,
      children: data.headers.map(
        (header, idx) =>
          new TableCell({
            width: { size: widths[idx], type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, fill: 'F1EEFA' },
            margins: { top: 80, bottom: 80, left: 100, right: 100 },
            children: [cellParagraph(header, true, AlignmentType.CENTER)],
          }),
      ),
    }),
    ...data.rows.map(
      (row) =>
        new TableRow({
          cantSplit: true,
          children: row.map(
            (value, idx) =>
              new TableCell({
                width: { size: widths[idx], type: WidthType.DXA },
                margins: { top: 70, bottom: 70, left: 100, right: 100 },
                children: [
                  cellParagraph(
                    value,
                    false,
                    idx === row.length - 1 && data.headers.length > 2
                      ? AlignmentType.CENTER
                      : AlignmentType.LEFT,
                  ),
                ],
              }),
          ),
        }),
    ),
  ];
  children.push(
    new Table({
      rows,
      width: { size: 100, type: WidthType.PERCENTAGE },
      columnWidths: widths,
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: 'C9C4D8' },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: 'C9C4D8' },
        left: { style: BorderStyle.SINGLE, size: 4, color: 'C9C4D8' },
        right: { style: BorderStyle.SINGLE, size: 4, color: 'C9C4D8' },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 3, color: 'DDD8E8' },
        insideVertical: { style: BorderStyle.SINGLE, size: 3, color: 'DDD8E8' },
      },
    }),
  );
  children.push(new Paragraph({ text: '', spacing: { after: 160 } }));
  return children;
}

function bodyChild(block, forceBreak = false) {
  if (block.type === 'h') {
    const breakBefore = block.level === 1 ? true : false;
    return [heading(block, forceBreak || breakBefore)];
  }
  if (block.type === 'p') return [p(block.text)];
  if (block.type === 'bullet')
    return [
      new Paragraph({
        children: [new TextRun({ text: '•   ' }), ...boldRuns(block.text)],
        style: 'Normal',
        indent: { left: 567, hanging: 0, firstLine: 0 },
        spacing: { line: 360, after: 80 },
        alignment: AlignmentType.JUSTIFIED,
      }),
    ];
  if (block.type === 'fig') return figureBlock(block);
  if (block.type === 'table') return tableBlock(block);
  if (block.type === 'code') return codeBlock(block.text);
  if (block.type === 'pagebreak') return [new Paragraph({ children: [], pageBreakBefore: true })];
  return [];
}

function tocLine(text, page, level) {
  return new Paragraph({
    children: [
      new TextRun({
        text,
        bold: level === 1,
        size: 22,
      }),
      new TextRun({ text: '\t', size: 22 }),
      new TextRun({ text: String(page || '00'), bold: level === 1, size: 22 }),
    ],
    tabStops: [{ type: TabStopType.RIGHT, position: TEXT_WIDTH, leader: LeaderType.DOT }],
    indent: { left: level === 1 ? 0 : 300, firstLine: 0 },
    spacing: { line: 240, after: 10 },
  });
}

function listLine(text, page) {
  return new Paragraph({
    children: [
      new TextRun({ text, size: 22 }),
      new TextRun({ text: '\t', size: 22 }),
      new TextRun({ text: String(page || '00'), size: 22 }),
    ],
    tabStops: [{ type: TabStopType.RIGHT, position: TEXT_WIDTH, leader: LeaderType.DOT }],
    spacing: { line: 240, after: 10 },
  });
}

function coverSection() {
  const cover = [
    new Paragraph({
      children: [new TextRun({ text: 'BỘ CÔNG THƯƠNG', bold: true, size: 28 })],
      alignment: AlignmentType.CENTER,
      spacing: { before: 900, after: 100 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'TRƯỜNG ĐẠI HỌC CÔNG NGHIỆP HÀ NỘI', bold: true, size: 30 }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'KHOA CÔNG NGHỆ THÔNG TIN', bold: true, size: 26 })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: '---------------------------------------', size: 24 })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 1100 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'ĐỒ ÁN TỐT NGHIỆP ĐẠI HỌC', bold: true, size: 36 })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 160 },
    }),
    new Paragraph({
      children: [new TextRun({ text: 'NGÀNH CÔNG NGHỆ THÔNG TIN', bold: true, size: 28 })],
      alignment: AlignmentType.CENTER,
      spacing: { after: 900 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'XÂY DỰNG NỀN TẢNG HỌC TRỰC TUYẾN',
          bold: true,
          size: 36,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 80 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: 'EDU-BCHAIN ỨNG DỤNG CÔNG NGHỆ BLOCKCHAIN',
          bold: true,
          size: 36,
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 900 },
    }),
  ];
  const info = [
    ['GVHD:', 'TS. Lê Thị Anh'],
    ['Sinh viên:', 'Nguyễn Quốc Tuấn'],
    ['Mã sinh viên:', '2021601564'],
    ['Lớp:', '2021DHCNTT02'],
  ];
  cover.push(
    new Table({
      rows: info.map(
        ([label, value]) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: 3000, type: WidthType.DXA },
                borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, size: 26 })], alignment: AlignmentType.RIGHT })],
              }),
              new TableCell({
                width: { size: 4400, type: WidthType.DXA },
                borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
                children: [new Paragraph({ children: [new TextRun({ text: value, bold: true, size: 26 })], alignment: AlignmentType.LEFT })],
              }),
            ],
          }),
      ),
      width: { size: 7400, type: WidthType.DXA },
      columnWidths: [3000, 4400],
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({ text: '', spacing: { after: 1200 } }),
    new Paragraph({
      children: [new TextRun({ text: 'Hà Nội – 2026', size: 26 })],
      alignment: AlignmentType.CENTER,
    }),
  );
  return {
    properties: {
      type: SectionType.NEXT_PAGE,
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1417, right: 1134, bottom: 1417, left: 1984, header: 720, footer: 720, gutter: 0 },
        borders: {
          pageBorderTop: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 24 },
          pageBorderRight: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 24 },
          pageBorderBottom: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 24 },
          pageBorderLeft: { style: BorderStyle.SINGLE, size: 6, color: '000000', space: 24 },
        },
      },
    },
    headers: { default: new Header({ children: [] }) },
    children: cover,
  };
}

function frontSection() {
  const thanks = [];
  let started = false;
  for (const block of frontBlocks) {
    if (block.type === 'h' && block.level === 1 && block.text === 'DANH MỤC CÁC TỪ VIẾT TẮT') break;
    if (block.type === 'h' && block.level === 1 && block.text === 'LỜI CẢM ƠN') {
      started = true;
      thanks.push(heading(block, false));
      continue;
    }
    if (!started) continue;
    thanks.push(...bodyChild(block));
  }
  const children = [...thanks, new Paragraph({ children: [], pageBreakBefore: true })];
  children.push(heading({ type: 'h', level: 1, text: 'MỤC LỤC' }, false));
  for (const h of headings) {
    if (h.level > 2) continue;
    children.push(tocLine(h.text, pageMap['H:' + h.level + ':' + h.text], h.level));
  }
  children.push(new Paragraph({ children: [], pageBreakBefore: true }));
  children.push(heading({ type: 'h', level: 1, text: 'DANH MỤC CÁC TỪ VIẾT TẮT' }, false));
  children.push(...tableBlock({ type: 'table', key: 'abbreviations' }));
  children.push(new Paragraph({ children: [], pageBreakBefore: true }));
  children.push(heading({ type: 'h', level: 1, text: 'DANH MỤC BẢNG BIỂU' }, false));
  for (const table of tableList) {
    children.push(listLine(`Bảng ${table.number}: ${tableCaptions[table.key] || table.key}`, pageMap['T:' + table.number]));
  }
  children.push(new Paragraph({ children: [], pageBreakBefore: true }));
  children.push(heading({ type: 'h', level: 1, text: 'DANH MỤC HÌNH ẢNH' }, false));
  for (const figure of figures) {
    children.push(listLine(`Hình ${figure.number}: ${figure.caption}`, pageMap['F:' + figure.number]));
  }
  return {
    properties: {
      type: SectionType.NEXT_PAGE,
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1417, right: 1134, bottom: 1417, left: 1984, header: 720, footer: 720, gutter: 0 },
        pageNumbers: { start: 2, formatType: NumberFormat.LOWER_ROMAN },
      },
    },
    headers: {
      default: new Header({
        children: [
          new Paragraph({
            children: [new TextRun({ children: [PageNumber.CURRENT], size: 24 })],
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
    },
    children,
  };
}

function bodySection() {
  const children = [];
  for (const block of bodyBlocks) {
    children.push(...bodyChild(block));
  }
  return {
    properties: {
      type: SectionType.NEXT_PAGE,
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1417, right: 1134, bottom: 1417, left: 1984, header: 720, footer: 720, gutter: 0 },
        pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
      },
    },
    headers: {
      default: new Header({
        children: [
          new Paragraph({
            children: [new TextRun({ children: [PageNumber.CURRENT], size: 24 })],
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
    },
    children,
  };
}

const doc = new Document({
  creator: 'Nguyễn Quốc Tuấn',
  title: 'Xây dựng nền tảng học trực tuyến Edu-Bchain ứng dụng công nghệ Blockchain',
  description: 'Báo cáo đồ án tốt nghiệp đại học - Ngành Công nghệ thông tin - HaUI 2026',
  styles: {
    default: {
      document: {
        run: { font: FONT, size: BODY_SIZE, color: '000000' },
        paragraph: {
          spacing: { line: 360, after: 120 },
          alignment: AlignmentType.JUSTIFIED,
          indent: { firstLine: 567 },
        },
      },
    },
    paragraphStyles: [
      {
        id: 'Heading1',
        name: 'Heading 1',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 32, bold: true, color: '000000' },
        paragraph: {
          spacing: { before: 0, after: 240, line: 360 },
          alignment: AlignmentType.CENTER,
          outlineLevel: 0,
          keepNext: true,
          indent: { firstLine: 0 },
        },
      },
      {
        id: 'Heading2',
        name: 'Heading 2',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 28, bold: true, color: '000000' },
        paragraph: {
          spacing: { before: 240, after: 120, line: 360 },
          alignment: AlignmentType.LEFT,
          outlineLevel: 1,
          keepNext: true,
          indent: { firstLine: 0 },
        },
      },
      {
        id: 'Heading3',
        name: 'Heading 3',
        basedOn: 'Normal',
        next: 'Normal',
        quickFormat: true,
        run: { font: FONT, size: 26, bold: true, color: '000000' },
        paragraph: {
          spacing: { before: 180, after: 80, line: 360 },
          alignment: AlignmentType.LEFT,
          outlineLevel: 2,
          keepNext: true,
          indent: { firstLine: 0 },
        },
      },
      {
        id: 'Caption',
        name: 'Caption',
        basedOn: 'Normal',
        run: { font: FONT, size: 24, italics: true },
        paragraph: {
          spacing: { before: 60, after: 180, line: 240 },
          alignment: AlignmentType.CENTER,
          indent: { firstLine: 0 },
        },
      },
      {
        id: 'Code',
        name: 'Code',
        basedOn: 'Normal',
        run: { font: 'Courier New', size: 20 },
        paragraph: {
          spacing: { line: 240, after: 0 },
          alignment: AlignmentType.LEFT,
          indent: { firstLine: 0, left: 240 },
          shading: { type: ShadingType.CLEAR, fill: 'F5F5F5' },
        },
      },
    ],
  },
  features: { updateFields: false },
  sections: [coverSection(), frontSection(), bodySection()],
});

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync(OUT_DOCX, buffer);
  console.log('WROTE', OUT_DOCX, buffer.length, 'bytes');
  console.log('PAGEMAP_ENTRIES', Object.keys(pageMap).length);
});
fs.writeFileSync(path.join(__dirname, 'toc-items.json'), JSON.stringify({
  headings: headings.map((h) => ({ level: h.level, text: h.text })),
  figures: figures.map((f) => ({ number: f.number, caption: f.caption })),
  tables: tableList.map((t) => ({ number: t.number, caption: tableCaptions[t.key] || t.key })),
}, null, 2));
