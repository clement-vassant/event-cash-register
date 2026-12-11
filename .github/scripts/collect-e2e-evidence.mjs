#!/usr/bin/env node
// Builds the test book of a pull request from the Playwright JSON results: for each
// journey the pull request adds or changes, its Given / When / Then steps and its video,
// shown inline. Writes the files to publish and the Markdown comment that shows them.
// Usage: collect-e2e-evidence.mjs <results.json> <out-dir> <public-base-url> <pr-files.json>
//   pr-files.json: the pull request's files, as `gh api repos/{repo}/pulls/{pr}/files` gives them.
// Env: SHA, REPORT_URL (the downloadable full report).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, join } from 'node:path';

// The TypeScript compiler of the e2e suite finds where each test starts and ends.
const ts = createRequire(join(process.cwd(), 'e2e', 'package.json'))('typescript');

const [resultsFile, outDir, baseUrl, prFilesFile] = process.argv.slice(2);
const results = JSON.parse(readFileSync(resultsFile, 'utf8'));
const prFiles = JSON.parse(readFileSync(prFilesFile, 'utf8'))
  .filter((file) => file.status !== 'removed' && /^e2e\/tests\/.*\.spec\.ts$/.test(file.filename));
mkdirSync(outDir, { recursive: true });

// Lines of the new file that the patch adds, or next to which it removes lines.
// No patch (a diff too large for the API): every line counts as changed.
const changedLines = (patch) => {
  if (patch === undefined) return null;
  const lines = new Set();
  let line = 0;
  for (const row of patch.split('\n')) {
    const hunk = row.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
    if (hunk) line = Number(hunk[1]);
    else if (row.startsWith('+')) lines.add(line++);
    else if (row.startsWith('-')) lines.add(line);
    else if (!row.startsWith('\\')) line++;
  }
  return lines;
};

// First and last line of each test call, by the line it starts on (the line Playwright reports).
const testRanges = (file) => {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  const lineOf = (position) => source.getLineAndCharacterOfPosition(position).line + 1;
  const ranges = new Map();
  const visit = (node) => {
    if (ts.isCallExpression(node) && /^test(\.(only|skip|fixme|fail|slow))?$/.test(node.expression.getText(source))) {
      ranges.set(lineOf(node.getStart(source)), lineOf(node.getEnd()));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return ranges;
};

const changes = new Map(prFiles.map((file) => {
  const lines = changedLines(file.patch);
  const ranges = testRanges(file.filename);
  const touched = (start) => {
    if (lines === null) return true;
    const end = ranges.get(start) ?? start;
    for (let line = start; line <= end; line++) if (lines.has(line)) return true;
    return false;
  };
  return [basename(file.filename), touched];
}));

const all = [];
const journeys = [];
const walk = (suite, titles) => {
  const path = suite.title && !suite.title.endsWith('.ts') ? [...titles, suite.title] : titles;
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests) {
      all.push(test);
      if (changes.get(basename(spec.file))?.(spec.line)) journeys.push({ file: spec.file, title: [...path, spec.title].join(' › '), test });
    }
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

const ffmpeg = (input, options, output) =>
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', input, ...options, join(outDir, output)]);

const sections = journeys.map(({ file, title, test }, index) => {
  const id = `${String(index + 1).padStart(2, '0')}-${slug(title)}`;
  const result = test.results.at(-1);
  const lines = [`### ${icon(test.status)} ${title}`, `_${device(test.projectName)} · ${seconds(result.duration)} · \`${file}\`_`, ''];

  for (const step of (result.steps ?? []).filter((step) => keyword.test(step.title))) {
    const [, word, text] = step.title.match(keyword);
    lines.push(`- ${step.error ? '❌ ' : ''}**${word}** ${text}`);
    if (step.error) lines.push(`  > ${oneLine(step.error.message ?? '')}`);
  }
  if (test.status === 'unexpected' && result.error) lines.push('', `> ❌ ${oneLine(result.error.message ?? '')}`);

  const video = result.attachments.find((a) => a.contentType.startsWith('video/') && a.path);
  if (video) {
    // Animated WebP at the video's own 25 fps (identical frames are merged, so it stays light):
    // GitHub shows it inline and smooth, where it serves a video file (MP4, WebM) as a download.
    ffmpeg(video.path, ['-vf', 'fps=25,scale=640:-2', '-c:v', 'libwebp_anim', '-q:v', '70', '-loop', '0'], `${id}.webp`);
    lines.push('', '<details><summary>🎬 Vidéo du parcours</summary>', '',
      `<img src="${baseUrl}/${id}.webp" width="640">`, '', '</details>', '');
  }
  return lines.join('\n');
});

const tally = (tests) => [['✅', 'expected', 'réussi'], ['⚠️', 'flaky', 'instable'], ['❌', 'unexpected', 'en échec']]
  .map(([i, status, word]) => [i, tests.filter((test) => test.status === status).length, word])
  .filter(([, n]) => n > 0).map(([i, n, word]) => `${i} ${n} ${word}${n > 1 ? 's' : ''}`).join(', ');
const report = process.env.REPORT_URL ? `[rapport Playwright complet](${process.env.REPORT_URL}) (traces, à télécharger)` : 'rapport Playwright complet dans les artefacts du run';
const suite = `La suite complète a tourné (${tally(all)}) ; ${report}.`;

const header = [
  `## Cahier de recette e2e · \`${(process.env.SHA ?? '').slice(0, 7)}\``,
  '',
  journeys.length
    ? `Parcours ajoutés ou modifiés par cette PR : ${tally(journeys.map(({ test }) => test))}. ${suite}`
    : `Aucun parcours e2e ajouté ou modifié par cette PR. ${suite}`,
  '',
];
const summary = journeys.length
  ? ['| | Parcours | Appareil |', '|---|---|---|', ...journeys.map(({ title, test }) => `| ${icon(test.status)} | ${title} | ${device(test.projectName)} |`), '']
  : [];

writeFileSync(join(outDir, 'comment.md'), [...header, ...summary, ...sections].join('\n') + '\n');
console.log(`${journeys.length} journeys in the test book, files in ${outDir}`);
