import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkMermaidDiagrams } from '../check-mermaid.mjs';

async function aRepositoryWith(files) {
  const root = await mkdtemp(join(tmpdir(), 'mermaid-check-'));
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(root, path, '..'), { recursive: true });
    await writeFile(join(root, path), content);
  }
  return root;
}

test('accepts flowchart, state, sequence and block diagrams', async () => {
  const root = await aRepositoryWith({
    'docs/use-cases/open-the-stand.md': [
      '```mermaid',
      'flowchart TD',
      '    prep["Fête du village<br/>En préparation"]',
      '    prep -- "Ouvrir la buvette" --> opened',
      '```',
      '```mermaid',
      'stateDiagram-v2',
      '    [*] --> EventInPreparation : Préparer un événement',
      '```',
      '```mermaid',
      'sequenceDiagram',
      '    actor Orga as Organisateur',
      '    Orga->>App: Ouvrir la buvette',
      '```',
      '```mermaid',
      'block-beta',
      '    columns 2',
      '    title["Fête du village · Ouverte"]:2',
      '```',
    ].join('\n'),
  });

  const result = await checkMermaidDiagrams(root);

  assert.equal(result.checked, 4);
  assert.deepEqual(result.failures, []);
});

test('reports a broken diagram with its file and line', async () => {
  const root = await aRepositoryWith({
    '.claude/skills/drawing/SKILL.md': ['# Drawing', '', '```mermaid', 'flowchart TD', '    prep["Fête du village --> opened', '```'].join('\n'),
  });

  const result = await checkMermaidDiagrams(root);

  assert.equal(result.checked, 1);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].location, '.claude/skills/drawing/SKILL.md:3');
  assert.match(result.failures[0].message, /Parse error/);
});

test('reports a block whose diagram type is unknown', async () => {
  const root = await aRepositoryWith({ 'README.md': ['```mermaid', 'flowchat TD', '    a --> b', '```'].join('\n') });

  const result = await checkMermaidDiagrams(root);

  assert.equal(result.failures[0].location, 'README.md:1');
  assert.match(result.failures[0].message, /No diagram type detected/);
});

test('looks only at the documentation, not at dependencies or code', async () => {
  const broken = ['```mermaid', 'flowchart TD', '    a[ -->', '```'].join('\n');
  const root = await aRepositoryWith({
    'frontend/node_modules/some-package/README.md': broken,
    'docs/node_modules/some-package/README.md': broken,
    'backend/README.md': broken,
    'docs/glossary.md': '# Glossary',
  });

  const result = await checkMermaidDiagrams(root);

  assert.equal(result.checked, 0);
  assert.deepEqual(result.failures, []);
});
