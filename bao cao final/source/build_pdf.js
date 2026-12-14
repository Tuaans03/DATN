// Converts the DOCX and/or PPTX to PDF with LibreOffice.
// Usage: node build_pdf.js [docx|slides|all]
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const files = {
  docx: path.join(ROOT, 'BaoCao_DATN_NguyenQuocTuan_2021601564.docx'),
  slides: path.join(ROOT, 'Slide_BaoVe_EduBchain_NguyenQuocTuan.pptx'),
};
const candidates = [
  'C:/Program Files/LibreOffice/program/soffice.exe',
  'C:/Program Files (x86)/LibreOffice/program/soffice.exe',
  '/Applications/LibreOffice.app/Contents/MacOS/soffice',
  '/usr/bin/soffice',
  '/usr/local/bin/soffice',
];

function findSoffice() {
  if (process.env.SOFFICE && fs.existsSync(process.env.SOFFICE)) return process.env.SOFFICE;
  const found = candidates.find((file) => fs.existsSync(file));
  if (found) return found;
  const which = spawnSync(process.platform === 'win32' ? 'where' : 'which', ['soffice'], {
    encoding: 'utf8',
  });
  return which.status === 0 ? which.stdout.trim().split(/\r?\n/)[0] : null;
}

const soffice = findSoffice();
if (!soffice) {
  console.error('Không tìm thấy LibreOffice. Cài LibreOffice hoặc đặt biến SOFFICE.');
  process.exit(1);
}

const target = process.argv[2] || 'all';
for (const [name, input] of Object.entries(files)) {
  if (target !== 'all' && target !== name) continue;
  if (!fs.existsSync(input)) {
    console.error('Thiếu file:', input);
    process.exit(1);
  }
  const result = spawnSync(
    soffice,
    ['--headless', '--convert-to', 'pdf', '--outdir', ROOT, input],
    { stdio: 'inherit' },
  );
  if (result.status !== 0) process.exit(result.status || 1);
  console.log('PDF:', path.basename(input).replace(/\.(docx|pptx)$/i, '.pdf'));
}
