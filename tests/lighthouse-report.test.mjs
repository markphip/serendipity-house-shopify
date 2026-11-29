import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { buildReport } from '../scripts/lighthouse-report.mjs';

const pages = ['homepage-mobile', 'homepage-desktop', 'boughs-of-holly', 'simply-white-paint-couture-mineral-paint', 'birdsong', 'classic-elements', 'rose-chintz-paint-inlay', 'frida-decoupage-paper', 'decoupage-stencils'];

test('reports median Lighthouse metrics and relative changes', async () => {
  const resultsDir = await mkdtemp(path.join(os.tmpdir(), 'lighthouse-report-'));
  try {
    for (const page of pages) {
      for (const phase of ['before', 'after']) {
        for (const run of [1, 2, 3]) {
          const improved = phase === 'after';
          const offset = run * 10;
          const report = {
            categories: { performance: { score: improved ? 0.8 : 0.6 } },
            audits: {
              'largest-contentful-paint': { numericValue: improved ? 3000 + offset : 9000 + offset },
              'first-contentful-paint': { numericValue: 1100 + offset },
              'cumulative-layout-shift': { numericValue: 0.03 },
              'total-blocking-time': { numericValue: improved ? 100 + offset : 300 + offset },
              'total-byte-weight': { numericValue: improved ? 200000 : 1200000 },
            },
          };
          await writeFile(
            path.join(resultsDir, `${page}.${phase}.${run}.json`),
            JSON.stringify(report),
          );
        }
      }
    }

    const markdown = await buildReport({
      resultsDir,
      runUrl: 'https://github.com/example/repo/actions/runs/123',
      baseSha: 'abcdef012345',
      headSha: '123456abcdef',
      lighthouseVersion: 'Lighthouse 12.8.2',
      chromeVersion: 'Google Chrome 133.0',
    });

    assert.match(markdown, /Baseline: `abcdef0` → proposed merge: `123456a`/);
    assert.match(markdown, /Toolchain: Lighthouse 12\.8\.2; Google Chrome 133\.0/);
    assert.match(markdown, /Boughs of Holly \| 60 → 80 \(\+20 pts\) \| 9\.02 s → 3\.02 s \(-66\.5%\)/);
    assert.match(markdown, /Homepage \(mobile\) \| 60 → 80 \(\+20 pts\) \| 9\.02 s → 3\.02 s \(-66\.5%\) \| 1\.12 s → 1\.12 s \(0\.0%\)/);
    assert.match(markdown, /Homepage \(desktop\) \| 60 → 80/);
    assert.match(markdown, /0\.030 → 0\.030 \(0\.0%\)/);
    assert.match(markdown, /1,200,000 B → 200,000 B \(-83\.3%\)/);
    assert.match(markdown, /Decoupage & Stencils/);
    assert.match(markdown, /workflow artifacts/);
  } finally {
    await rm(resultsDir, { recursive: true, force: true });
  }
});

test('fails clearly when an audit result is missing', async () => {
  const resultsDir = await mkdtemp(path.join(os.tmpdir(), 'lighthouse-report-'));
  try {
    const report = {
      categories: { performance: { score: 0.7 } },
      audits: {
        'largest-contentful-paint': { numericValue: 4000 },
        'first-contentful-paint': { numericValue: 1100 },
        'cumulative-layout-shift': { numericValue: 0.02 },
      },
    };
    for (const phase of ['before', 'after']) {
      for (const run of [1, 2, 3]) {
        await writeFile(
          path.join(resultsDir, `homepage-mobile.${phase}.${run}.json`),
          JSON.stringify(report),
        );
      }
    }

    await assert.rejects(
      buildReport({
        resultsDir,
        runUrl: 'https://github.com/example/repo/actions/runs/123',
        baseSha: 'abcdef0',
        headSha: '1234567',
        lighthouseVersion: 'Lighthouse 12.8.2',
        chromeVersion: 'Google Chrome 133.0',
      }),
      /missing numeric TBT audit result/,
    );
  } finally {
    await rm(resultsDir, { recursive: true, force: true });
  }
});
