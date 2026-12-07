import { readdir, readFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { extractMermaidBlocks } from './extract-mermaid-blocks.mjs';

// Mermaid sanitizes labels with DOMPurify, which needs a DOM even to parse.
const { window } = new JSDOM('');
globalThis.window = window;
globalThis.document = window.document;
const { default: mermaid } = await import('mermaid');

const DOCUMENTATION_FOLDERS = ['docs', '.claude'];

export async function checkMermaidDiagrams(root) {
  const failures = [];
  let checked = 0;
  for (const file of await documentationFiles(root)) {
    const markdown = await readFile(file, 'utf8');
    for (const block of extractMermaidBlocks(markdown)) {
      checked += 1;
      try {
        await mermaid.parse(block.source);
      } catch (error) {
        failures.push({ location: `${relative(root, file)}:${block.line}`, message: String(error.message ?? error) });
      }
    }
  }
  return { checked, failures };
}

async function documentationFiles(root) {
  const topLevel = await markdownFilesIn(root, { recursive: false });
  const nested = await Promise.all(DOCUMENTATION_FOLDERS.map((folder) => markdownFilesIn(join(root, folder), { recursive: true })));
  return [...topLevel, ...nested.flat()].sort();
}

async function markdownFilesIn(folder, { recursive }) {
  const entries = await readdir(folder, { withFileTypes: true }).catch((error) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const files = [];
  for (const entry of entries) {
    const path = join(folder, entry.name);
    if (entry.isFile() && entry.name.endsWith('.md')) files.push(path);
    if (recursive && entry.isDirectory() && entry.name !== 'node_modules') files.push(...(await markdownFilesIn(path, { recursive })));
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = resolve(process.argv[2] ?? '.');
  const { checked, failures } = await checkMermaidDiagrams(root);
  for (const { location, message } of failures) console.error(`${location}: ${message}\n`);
  console.log(`${checked} Mermaid diagram(s) checked, ${failures.length} invalid.`);
  process.exitCode = failures.length > 0 ? 1 : 0;
}
