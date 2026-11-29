#!/usr/bin/env node

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const pages = [
  { handle: 'homepage-mobile', title: 'Homepage (mobile)' },
  { handle: 'homepage-desktop', title: 'Homepage (desktop)' },
  { handle: 'boughs-of-holly', title: 'Boughs of Holly' },
  {
    handle: 'simply-white-paint-couture-mineral-paint',
    title: 'Simply White Paint Couture',
  },
  { handle: 'birdsong', title: 'Birdsong' },
  { handle: 'classic-elements', title: 'Classic Elements' },
  { handle: 'rose-chintz-paint-inlay', title: 'Rose Chintz Paint Inlay' },
  { handle: 'frida-decoupage-paper', title: 'Frida Decoupage Paper' },
  { handle: 'decoupage-stencils', title: 'Decoupage & Stencils' },
];

const phases = ['before', 'after'];
const runs = [1, 2, 3];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
}

function getMetric(report, auditId, label, file) {
  const value = report.audits?.[auditId]?.numericValue;
  if (!Number.isFinite(value)) {
    throw new Error(`${file}: missing numeric ${label} audit result`);
  }
  return value;
}

async function loadReport(directory, product, phase, run) {
  const file = `${product}.${phase}.${run}.json`;
  const report = JSON.parse(await readFile(path.join(directory, file), 'utf8'));
  const score = report.categories?.performance?.score;
  if (!Number.isFinite(score)) {
    throw new Error(`${file}: missing Lighthouse performance score`);
  }

  return {
    score: score * 100,
    lcp: getMetric(report, 'largest-contentful-paint', 'LCP', file),
    fcp: getMetric(report, 'first-contentful-paint', 'FCP', file),
    cls: getMetric(report, 'cumulative-layout-shift', 'CLS', file),
    tbt: getMetric(report, 'total-blocking-time', 'TBT', file),
    bytes: getMetric(report, 'total-byte-weight', 'transferred bytes', file),
  };
}

function percentChange(before, after) {
  if (before === 0) return after === 0 ? '0.0%' : 'n/a';
  return `${(((after - before) / before) * 100).toFixed(1)}%`;
}

function metricCell(before, after, format) {
  return `${format(before)} → ${format(after)} (${percentChange(before, after)})`;
}

function formatSeconds(milliseconds) {
  return `${(milliseconds / 1000).toFixed(2)} s`;
}

function formatMilliseconds(milliseconds) {
  return `${Math.round(milliseconds)} ms`;
}

function formatScore(score) {
  return `${Math.round(score)}`;
}

function scoreCell(before, after) {
  const points = Math.round(after) - Math.round(before);
  const change = points > 0 ? `+${points}` : `${points}`;
  return `${formatScore(before)} → ${formatScore(after)} (${change} pts)`;
}

function formatCls(cls) {
  return cls.toFixed(3);
}

export async function buildReport({
  resultsDir,
  runUrl,
  baseSha,
  headSha,
  lighthouseVersion,
  chromeVersion,
}) {
  const rows = [];

  for (const page of pages) {
    const data = {};
    for (const phase of phases) {
      const reports = await Promise.all(
        runs.map((run) => loadReport(resultsDir, page.handle, phase, run)),
      );
      data[phase] = Object.fromEntries(
        ['score', 'lcp', 'fcp', 'cls', 'tbt', 'bytes'].map((key) => [
          key,
          median(reports.map((report) => report[key])),
        ]),
      );
    }

    const before = data.before;
    const after = data.after;
    rows.push(
      `| ${page.title} | ${scoreCell(before.score, after.score)} | ${metricCell(before.lcp, after.lcp, formatSeconds)} | ${metricCell(before.fcp, after.fcp, formatSeconds)} | ${metricCell(before.cls, after.cls, formatCls)} | ${metricCell(before.tbt, after.tbt, formatMilliseconds)} | ${metricCell(before.bytes, after.bytes, (bytes) => `${Math.round(bytes).toLocaleString('en-US')} B`)} |`,
    );
  }

  return [
    '<!-- shopify-lighthouse-comparison -->',
    '## Lighthouse comparison',
    '',
    `Baseline: \`${baseSha.slice(0, 7)}\` → proposed merge: \`${headSha.slice(0, 7)}\``,
    'Median of three Lighthouse runs per page, profile and theme. Products and collections use mobile emulation; the homepage is measured on mobile and desktop. Simulated throttling and cold browser cache for each profile.',
    `Toolchain: ${lighthouseVersion}; ${chromeVersion}.`,
    '',
    '| Page / profile | Performance score | LCP | FCP | CLS | TBT | Transferred bytes |',
    '|---|---:|---:|---:|---:|---:|---:|',
    ...rows,
    '',
    'These are preview-theme lab measurements, not field data. Results are report-only; Lighthouse variability can affect small changes.',
    `Full Lighthouse JSON reports: [workflow artifacts](${runUrl}).`,
    '',
  ].join('\n');
}

function parseArgs(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index];
    const value = args[index + 1];
    if (!key?.startsWith('--') || value === undefined) {
      throw new Error('Expected --option value pairs.');
    }
    options[key.slice(2)] = value;
  }

  for (const key of [
    'results-dir',
    'output',
    'run-url',
    'base-sha',
    'head-sha',
    'lighthouse-version',
    'chrome-version',
  ]) {
    if (!options[key]) throw new Error(`Missing required option --${key}.`);
  }

  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const report = await buildReport({
    resultsDir: options['results-dir'],
    runUrl: options['run-url'],
    baseSha: options['base-sha'],
    headSha: options['head-sha'],
    lighthouseVersion: options['lighthouse-version'],
    chromeVersion: options['chrome-version'],
  });
  await writeFile(options.output, report);
  process.stdout.write(report);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
