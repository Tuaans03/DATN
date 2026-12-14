// One-command rebuild: DOCX -> PDF -> page-map -> DOCX/PDF, then slides PDF.
// Requires LibreOffice in PATH or at a standard location.
const { spawnSync } = require('child_process');
const path = require('path');

const ROOT = __dirname;
function run(script, args = []) {
  const result = spawnSync(process.execPath, [path.join(ROOT, script), ...args], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (result.status !== 0) process.exit(result.status || 1);
}

run('build_docx.js');
run('build_pdf.js', ['docx']);
run('gen-pagemap.js');
run('build_docx.js');
run('build_pdf.js', ['docx']);
run('gen-pagemap.js');
run('build_slides.js');
run('build_pdf.js', ['slides']);
console.log('REPORT BUILD OK');
