const FENCE = /^(\s*)(`{3,}|~{3,})\s*([^\s`]*)/;

export function extractMermaidBlocks(markdown) {
  const lines = markdown.split(/\r?\n/);
  const blocks = [];
  let open = null;

  lines.forEach((text, index) => {
    if (open === null) {
      const fence = FENCE.exec(text);
      if (fence) {
        const [, indent, marker, language] = fence;
        open = { indent: indent.length, marker, mermaid: language === 'mermaid', line: index + 1, body: [] };
      }
      return;
    }
    if (closes(text, open.marker)) {
      if (open.mermaid) blocks.push(toBlock(open));
      open = null;
      return;
    }
    open.body.push(text);
  });

  if (open?.mermaid) blocks.push(toBlock(open));
  return blocks;
}

function closes(text, marker) {
  const trimmed = text.trim();
  return trimmed.length >= marker.length && trimmed === marker[0].repeat(trimmed.length);
}

// A fence indented in a list item indents its content too: CommonMark strips that indent.
function toBlock({ line, indent, body }) {
  const source = body.map((text) => text.replace(new RegExp(`^ {0,${indent}}`), '')).join('\n');
  return { line, source };
}
