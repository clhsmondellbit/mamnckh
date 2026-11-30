const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const reportPath = path.join(root, 'research/reports/syntax-scan-v1-latest.json');
const excluded = new Set(['node_modules', '.next', '.git', '.vercel', 'coverage', 'dist', 'build']);
const files = [];

function walk(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && excluded.has(entry.name)) continue;
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(fullPath);
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) files.push(fullPath);
  }
}

walk(root);
const diagnostics = [];
for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  const result = ts.transpileModule(source, {
    fileName: path.relative(root, file),
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  for (const diagnostic of result.diagnostics ?? []) {
    diagnostics.push({
      file: path.relative(root, file),
      message: ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '),
    });
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  nodeVersion: process.version,
  typescriptVersion: ts.version,
  fileCount: files.length,
  diagnosticCount: diagnostics.length,
  diagnostics,
  limitations: ['Syntax transpilation only; does not perform semantic type checking, module resolution, Next.js generated type validation, linting, or compilation of declarations.'],
};
fs.mkdirSync(path.dirname(reportPath), { recursive: true });
fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ typescriptVersion: report.typescriptVersion, fileCount: report.fileCount, diagnosticCount: report.diagnosticCount, reportPath: 'research/reports/syntax-scan-v1-latest.json' }, null, 2));
if (diagnostics.length) process.exitCode = 1;
