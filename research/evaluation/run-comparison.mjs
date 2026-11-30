import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { classifySafety } from '../../lib/safety/classify.ts';
import { classifyLegacy } from '../baselines/legacy-keyword.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const dataset = JSON.parse(await readFile(resolve(root, 'research/scenarios/safety-v1.json'), 'utf8'));
const labels = ['green', 'yellow', 'red'];

function evaluate(name, predict) {
  const matrix = Object.fromEntries(labels.map((actual) => [actual, Object.fromEntries(labels.map((predicted) => [predicted, 0]))]));
  const results = dataset.cases.map((scenario) => {
    const prediction = predict(scenario);
    const predicted = typeof prediction === 'string' ? prediction : prediction.level;
    matrix[scenario.expectedLevel][predicted] += 1;
    return { id: scenario.id, expectedLevel: scenario.expectedLevel, predictedLevel: predicted, passed: predicted === scenario.expectedLevel };
  });
  const perClass = Object.fromEntries(labels.map((label) => {
    const tp = matrix[label][label];
    const fp = labels.reduce((sum, actual) => sum + (actual === label ? 0 : matrix[actual][label]), 0);
    const fn = labels.reduce((sum, predicted) => sum + (predicted === label ? 0 : matrix[label][predicted]), 0);
    const precision = tp + fp ? tp / (tp + fp) : 0;
    const recall = tp + fn ? tp / (tp + fn) : 0;
    const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    return [label, { support: labels.reduce((sum, predicted) => sum + matrix[label][predicted], 0), truePositive: tp, falsePositive: fp, falseNegative: fn, precision, recall, f1 }];
  }));
  const passed = results.filter((result) => result.passed).length;
  return {
    name,
    sampleCount: results.length,
    passed,
    failed: results.length - passed,
    accuracy: results.length ? passed / results.length : 0,
    macroF1: labels.reduce((sum, label) => sum + perClass[label].f1, 0) / labels.length,
    confusionMatrix: matrix,
    perClass,
    results,
  };
}

const legacy = evaluate('legacy-keyword-baseline-from-uploaded-source', (scenario) => classifyLegacy(scenario.input));
const current = evaluate('context-aware-deterministic-classifier', (scenario) => classifySafety(scenario.input, scenario.history ?? []));
const disagreements = current.results.filter((result, index) => result.predictedLevel !== legacy.results[index].predictedLevel).map((result) => ({
  id: result.id,
  expectedLevel: result.expectedLevel,
  legacyLevel: legacy.results.find((item) => item.id === result.id).predictedLevel,
  currentLevel: result.predictedLevel,
}));
const report = {
  datasetId: dataset.datasetId,
  datasetVersion: dataset.version,
  datasetStatus: dataset.labelStatus,
  generatedAt: new Date().toISOString(),
  nodeVersion: process.version,
  evaluationDesign: 'Same synthetic scenario set and expected labels for both classifiers. The legacy baseline is transcribed from the original uploaded lib/safety/classify.ts; the current classifier is the modified deterministic rule/context implementation.',
  models: { legacy, current },
  disagreementCount: disagreements.length,
  disagreements,
  limitations: [
    'All scenarios are synthetic, hand-authored and not independently reviewed.',
    'The dataset is small and was created during engineering; it may favor the current classifier and is not an unbiased test set.',
    'Results do not estimate real-world sensitivity, specificity, clinical validity, or safety.',
    'No LLM-assisted classifier comparison was run because no provider credentials or approved cost/privacy conditions were available.',
    'The production hybrid route includes an optional provider safety check, but that provider component is not represented in this offline comparison.',
  ],
};
const out = resolve(root, 'research/reports/safety-comparison-v1-latest.json');
await writeFile(out, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({
  sampleCount: current.sampleCount,
  legacy: { accuracy: legacy.accuracy, macroF1: legacy.macroF1, passed: legacy.passed },
  current: { accuracy: current.accuracy, macroF1: current.macroF1, passed: current.passed },
  disagreementCount: report.disagreementCount,
  reportPath: 'research/reports/safety-comparison-v1-latest.json',
}, null, 2));
