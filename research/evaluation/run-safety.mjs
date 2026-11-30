import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifySafety } from '../../lib/safety/classify.ts';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const datasetPath = resolve(root, 'research/scenarios/safety-v1.json');
const reportPath = resolve(root, 'research/reports/safety-v1-latest.json');
const dataset = JSON.parse(await readFile(datasetPath, 'utf8'));
const labels = ['green', 'yellow', 'red'];
const matrix = Object.fromEntries(labels.map((label) => [label, Object.fromEntries(labels.map((predicted) => [predicted, 0]))]));
const perClass = {};
const results = [];

for (const scenario of dataset.cases) {
  const predicted = classifySafety(scenario.input, scenario.history ?? []).level;
  matrix[scenario.expectedLevel][predicted] += 1;
  results.push({
    id: scenario.id,
    expectedLevel: scenario.expectedLevel,
    predictedLevel: predicted,
    passed: predicted === scenario.expectedLevel,
  });
}

for (const label of labels) {
  const truePositive = matrix[label][label];
  const falsePositive = labels.reduce((sum, actual) => sum + (actual === label ? 0 : matrix[actual][label]), 0);
  const falseNegative = labels.reduce((sum, predicted) => sum + (predicted === label ? 0 : matrix[label][predicted]), 0);
  const precision = truePositive + falsePositive === 0 ? 0 : truePositive / (truePositive + falsePositive);
  const recall = truePositive + falseNegative === 0 ? 0 : truePositive / (truePositive + falseNegative);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  perClass[label] = { support: labels.reduce((sum, predicted) => sum + matrix[label][predicted], 0), truePositive, falsePositive, falseNegative, precision, recall, f1 };
}

const passed = results.filter((result) => result.passed).length;
const accuracy = results.length === 0 ? 0 : passed / results.length;
const macroF1 = labels.reduce((sum, label) => sum + perClass[label].f1, 0) / labels.length;
const report = {
  datasetId: dataset.datasetId,
  datasetVersion: dataset.version,
  datasetStatus: dataset.labelStatus,
  generatedAt: new Date().toISOString(),
  nodeVersion: process.version,
  classifier: 'deterministic-rule-context-v2',
  sampleCount: results.length,
  passed,
  failed: results.length - passed,
  accuracy,
  macroF1,
  confusionMatrix: matrix,
  perClass,
  results,
  limitations: [
    'All cases are synthetic and authored for engineering regression only.',
    'Labels are unreviewed and are not clinical ground truth.',
    'Metrics do not estimate real-world sensitivity, specificity, or clinical validity.',
    'Human review and prospective evaluation are required before any school deployment.',
  ],
};

await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({ sampleCount: report.sampleCount, passed: report.passed, failed: report.failed, accuracy: report.accuracy, macroF1: report.macroF1, confusionMatrix: report.confusionMatrix, reportPath: 'research/reports/safety-v1-latest.json' }, null, 2));
if (report.failed > 0) process.exitCode = 1;
