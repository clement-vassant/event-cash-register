import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractMermaidBlocks } from '../extract-mermaid-blocks.mjs';

test('finds each mermaid block with the line of its opening fence', () => {
  const markdown = [
    '# Opening the stand',
    '',
    '```mermaid',
    'flowchart TD',
    '    prep --> opened',
    '```',
    '',
    '```mermaid',
    'stateDiagram-v2',
    '```',
  ].join('\n');

  assert.deepEqual(extractMermaidBlocks(markdown), [
    { line: 3, source: 'flowchart TD\n    prep --> opened' },
    { line: 8, source: 'stateDiagram-v2' },
  ]);
});

test('ignores code blocks in another language', () => {
  const markdown = ['```kotlin', 'val event = events.getInPreparation(id)', '```'].join('\n');

  assert.deepEqual(extractMermaidBlocks(markdown), []);
});

test('ignores a mermaid block quoted inside a longer fence', () => {
  const markdown = ['````markdown', '```mermaid', 'flowchart TD', '```', '````'].join('\n');

  assert.deepEqual(extractMermaidBlocks(markdown), []);
});

test('reads a block indented in a list item and the tilde fence', () => {
  const markdown = ['1. Draw it:', '   ```mermaid', '   flowchart TD', '     a --> b', '   ```', '', '~~~mermaid', 'sequenceDiagram', '~~~'].join('\n');

  assert.deepEqual(extractMermaidBlocks(markdown), [
    { line: 2, source: 'flowchart TD\n  a --> b' },
    { line: 7, source: 'sequenceDiagram' },
  ]);
});

test('keeps an unclosed block up to the end of the document', () => {
  const markdown = ['```mermaid', 'flowchart TD'].join('\n');

  assert.deepEqual(extractMermaidBlocks(markdown), [{ line: 1, source: 'flowchart TD' }]);
});

test('does not take inline code on a line of its own for a fence', () => {
  const markdown = ['```js``` inline', '', '```mermaid', 'flowchart TD', '```'].join('\n');

  assert.deepEqual(extractMermaidBlocks(markdown), [{ line: 3, source: 'flowchart TD' }]);
});
