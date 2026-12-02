#!/usr/bin/env node
// Builds the test book of a pull request from the Playwright JSON results: for each
// journey of the given spec files, its Given / When / Then steps, the screenshot taken
// at each Then, and an animated GIF of the video. Writes the files to publish and the
// Markdown comment that shows them inline.
// Usage: collect-e2e-evidence.mjs <results.json> <out-dir> <public-base-url> [spec files...]
// Env: SHA, REPORT_URL (the downloadable full report).
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const [resultsFile, outDir, baseUrl, ...specFiles] = process.argv.slice(2);
const results = JSON.parse(readFileSync(resultsFile, 'utf8'));
const wanted = new Set(specFiles.map((file) => basename(file)));
mkdirSync(outDir, { recursive: true });

const journeys = [];
const walk = (suite, titles) => {
  const path = suite.title && !suite.title.endsWith('.ts') ? [...titles, suite.title] : titles;
  for (const spec of suite.specs ?? []) {
    if (!wanted.has(basename(spec.file))) continue;
    for (const test of spec.tests) journeys.push({ file: spec.file, title: [...path, spec.title].join(' › '), test });
  }
  for (const child of suite.suites ?? []) walk(child, path);
};
for (const suite of results.suites ?? []) walk(suite, []);

const icon = (status) => ({ expected: '✅', flaky: '⚠️', unexpected: '❌', skipped: '⏭️' })[status] ?? '❔';
const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
const device = (project) => (project.includes('phone') ? 'téléphone' : 'ordinateur');
const seconds = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;
const keyword = /^(Given|When|Then|And) (.*)$/s;
const oneLine = (text) => text.replace(/\u001b\[[0-9;]*m/g, '').split('\n')[0].slice(0, 200);

const saveScreenshot = (attachment, name) => {
  if (attachment.body) writeFileSync(join(outDir, name), Buffer.from(attachment.body, 'base64'));
  else copyFileSync(attachment.path, join(outDir, name));
  return `<img src="${baseUrl}/${name}" width="360">`;
};

const sections = journeys.map(({ file, title, test }, index) => {
  const id = `${String(index + 1).padStart(2, '0')}-${slug(title)}`;
  const result = test.results.at(-1);
  const screenshots = result.attachments.filter((a) => a.contentType === 'image/png' && a.name !== 'screenshot');
  const lines = [`### ${icon(test.status)} ${title}`, `_${device(test.projectName)} · ${seconds(result.duration)} · \`${file}\`_`, ''];

  const steps = (result.steps ?? []).filter((step) => keyword.test(step.title));
  let shot = 0;
  for (const step of steps) {
    const [, word, text] = step.title.match(keyword);
    lines.push(`- ${step.error ? '❌ ' : ''}**${word}** ${text}`);
    if (step.error) lines.push(`  > ${oneLine(step.error.message ?? '')}`);
    const screenshot = screenshots.find((a) => a.name === step.title);
    if (screenshot) lines.push('', `  ${saveScreenshot(screenshot, `${id}-${++shot}.png`)}`, '');
  }
  if (steps.length === 0) {
    for (const screenshot of screenshots) {
      lines.push(`- **${screenshot.name}**`, '', `  ${saveScreenshot(screenshot, `${id}-${++shot}.png`)}`, '');
    }
  }
  if (test.status === 'unexpected' && result.error) lines.push('', `> ❌ ${oneLine(result.error.message ?? '')}`);

  const video = result.attachments.find((a) => a.contentType.startsWith('video/') && a.path);
  if (video) {
    copyFileSync(video.path, join(outDir, `${id}.webm`));
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', video.path, '-vf',
      'fps=6,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse',
      join(outDir, `${id}.gif`)]);
    lines.push('', '<details><summary>🎬 Vidéo du parcours</summary>', '',
      `<img src="${baseUrl}/${id}.gif" width="360">`, '', `[Vidéo d'origine (webm)](${baseUrl}/${id}.webm)`, '', '</details>', '');
  }
  return lines.join('\n');
});

const count = (status) => journeys.filter(({ test }) => test.status === status).length;
const tally = [['✅', count('expected'), 'réussi'], ['⚠️', count('flaky'), 'instable'], ['❌', count('unexpected'), 'en échec']]
  .filter(([, n]) => n > 0).map(([i, n, word]) => `${i} ${n} ${word}${n > 1 ? 's' : ''}`).join(', ');
const report = process.env.REPORT_URL ? `[rapport Playwright complet](${process.env.REPORT_URL}) (traces, à télécharger)` : 'rapport Playwright complet dans les artefacts du run';

const header = [
  `## Cahier de recette e2e · \`${(process.env.SHA ?? '').slice(0, 7)}\``,
  '',
  journeys.length
    ? `Parcours des specs e2e modifiées par cette PR : ${tally}. La suite complète a tourné ; ${report}.`
    : `Aucune spec e2e modifiée par cette PR. La suite complète a tourné ; ${report}.`,
  '',
];
const summary = journeys.length
  ? ['| | Parcours | Appareil |', '|---|---|---|', ...journeys.map(({ title, test }) => `| ${icon(test.status)} | ${title} | ${device(test.projectName)} |`), '']
  : [];

writeFileSync(join(outDir, 'comment.md'), [...header, ...summary, ...sections].join('\n') + '\n');
console.log(`${journeys.length} journeys in the test book, files in ${outDir}`);
