import { describe, it, expect } from 'vitest';
import { createDocument, serializeDocument, serializeMarkdown } from '../src/document.js';

describe('document', () => {
  it('creates valid excalidraw document structure', () => {
    const doc = createDocument([]);
    expect(doc.type).toBe('excalidraw');
    expect(doc.version).toBe(2);
    expect(doc.source).toContain('obsidian-excalidraw-plugin');
    expect(doc.elements).toEqual([]);
    expect(doc.prevTextMode).toBe('parsed');
    expect(doc.files).toEqual({});
  });

  it('includes full appState', () => {
    const doc = createDocument([]);
    const { appState } = doc;
    expect(appState.theme).toBe('light');
    expect(appState.viewBackgroundColor).toBe('#ffffff');
    expect(appState.gridSize).toBe(20);
    expect(appState.frameRendering).toBeDefined();
    expect(appState.activeTool.type).toBe('selection');
  });

  it('applies dark theme', () => {
    const doc = createDocument([], { theme: 'dark' });
    expect(doc.appState.theme).toBe('dark');
    expect(doc.appState.viewBackgroundColor).toBe('#1e1e2e');
  });

  it('serializes to valid JSON', () => {
    const doc = createDocument([{ id: 'test', type: 'rectangle' }]);
    const json = serializeDocument(doc);
    const parsed = JSON.parse(json);
    expect(parsed.elements).toHaveLength(1);
  });
});

describe('serializeMarkdown', () => {
  it('produces valid excalidraw.md format with frontmatter', () => {
    const doc = createDocument([
      { id: 'txt1', type: 'text', text: 'Hello World' },
      { id: 'rect1', type: 'rectangle' },
    ]);
    const md = serializeMarkdown(doc);

    expect(md).toContain('---');
    expect(md).toContain('excalidraw-plugin: parsed');
    expect(md).toContain('tags: [excalidraw]');
    expect(md).toContain('# Excalidraw Data');
    expect(md).toContain('## Text Elements');
    expect(md).toContain('Hello World ^txt1');
    expect(md).toContain('## Drawing');
    expect(md).toContain('```json');
    expect(md).toContain('%%');
  });

  it('embeds valid JSON in the drawing section', () => {
    const doc = createDocument([{ id: 'r1', type: 'rectangle' }]);
    const md = serializeMarkdown(doc);

    // Extract JSON between ```json and ```
    const jsonMatch = md.match(/```json\n([\s\S]*?)\n```/);
    expect(jsonMatch).not.toBeNull();
    const parsed = JSON.parse(jsonMatch[1]);
    expect(parsed.type).toBe('excalidraw');
    expect(parsed.elements).toHaveLength(1);
  });

  it('lists only text elements in the Text Elements section', () => {
    const doc = createDocument([
      { id: 'r1', type: 'rectangle' },
      { id: 't1', type: 'text', text: 'Label A' },
      { id: 't2', type: 'text', text: 'Label B' },
    ]);
    const md = serializeMarkdown(doc);

    expect(md).toContain('Label A ^t1');
    expect(md).toContain('Label B ^t2');
    // Rectangle should not appear in text elements section
    const textSection = md.split('## Text Elements')[1].split('%%')[0];
    expect(textSection).not.toContain('rectangle');
  });
});
