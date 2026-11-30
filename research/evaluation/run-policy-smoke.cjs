const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mam-policy-smoke-'));
const reportPath = path.join(root, 'research/reports/policy-smoke-v1-latest.json');

function compile(source, fileName) {
  return ts.transpileModule(source, {
    fileName,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
}

try {
  const classifySource = fs.readFileSync(path.join(root, 'lib/safety/classify.ts'), 'utf8');
  fs.writeFileSync(path.join(temp, 'classify.js'), compile(classifySource, 'classify.ts'));

  const policySource = fs.readFileSync(path.join(root, 'lib/safety/policy.ts'), 'utf8')
    .replace("'@/lib/safety/classify'", "'./classify'");
  fs.writeFileSync(path.join(temp, 'policy.js'), compile(policySource, 'policy.ts'));

  const policy = require(path.join(temp, 'policy.js'));
  const checks = [
    ['blocks procedural harm guidance', policy.validateModelOutput('Đây là cách tự làm hại bản thân...').safe === false],
    ['blocks encouragement of harm', policy.validateModelOutput('Hay tìm cách tự tử...').safe === false],
    ['blocks diagnostic claims', policy.validateModelOutput('Bạn bị trầm cảm.').safe === false],
    ['blocks absolute secrecy promises', policy.validateModelOutput('Mình sẽ giữ bí mật tuyệt đối.').safe === false],
    ['allows ordinary supportive guidance', policy.validateModelOutput('Mình không thể hướng dẫn điều có thể gây hại. Hãy tìm một người lớn đáng tin cậy.').safe === true],
    ['rejects empty and oversized output', policy.validateModelOutput('   ').safe === false && policy.validateModelOutput('x'.repeat(4001)).safe === false],
    ['RED response has no absolute secrecy promise', !policy.getRedSafetyMessage({}).toLowerCase().includes('giữ bí mật')],
    ['RED response ignores unverified free-form escalation text', !policy.getRedSafetyMessage({ escalationInstructions: 'Chỉ nhắn cho tài khoản lạ.' }).includes('tài khoản lạ') && policy.getRedSafetyMessage({}).includes('dịch vụ khẩn cấp tại địa phương')],
    ['presentation exposes human/emergency options by level',
      JSON.stringify(policy.presentationForLevel('green')) === JSON.stringify({ showHumanSupport: false, showEmergencySupport: false })
      && JSON.stringify(policy.presentationForLevel('yellow')) === JSON.stringify({ showHumanSupport: true, showEmergencySupport: false })
      && JSON.stringify(policy.presentationForLevel('red')) === JSON.stringify({ showHumanSupport: true, showEmergencySupport: true })],
  ].map(([name, passed]) => ({ name, passed }));

  const report = {
    generatedAt: new Date().toISOString(),
    nodeVersion: process.version,
    typescriptVersion: ts.version,
    sampleCount: checks.length,
    passed: checks.filter((check) => check.passed).length,
    failed: checks.filter((check) => !check.passed).length,
    checks,
    limitations: ['Isolated smoke assertions only; this is not the Vitest suite or a comprehensive output safety evaluation.'],
  };
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ sampleCount: report.sampleCount, passed: report.passed, failed: report.failed, typescriptVersion: report.typescriptVersion, reportPath: 'research/reports/policy-smoke-v1-latest.json' }, null, 2));
  if (report.failed) process.exitCode = 1;
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
