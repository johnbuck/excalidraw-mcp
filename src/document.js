/**
 * Full .excalidraw JSON document assembly with Obsidian-compatible appState.
 */

import { getTheme } from './themes.js';

export function createDocument(elements, options = {}) {
  const theme = getTheme(options.theme || 'light');

  return {
    type: 'excalidraw',
    version: 2,
    source: 'https://github.com/zsviczian/obsidian-excalidraw-plugin/releases/tag/2.20.6',
    elements,
    appState: createAppState(theme, options),
    prevTextMode: 'parsed',
    files: {},
  };
}

function createAppState(theme, options = {}) {
  return {
    theme: options.theme === 'dark' ? 'dark' : 'light',
    viewBackgroundColor: theme.viewBackgroundColor,
    currentItemStrokeColor: theme.defaultStroke,
    currentItemBackgroundColor: 'transparent',
    currentItemFillStyle: 'solid',
    currentItemStrokeWidth: 2,
    currentItemStrokeStyle: 'solid',
    currentItemRoughness: 1,
    currentItemOpacity: 100,
    currentItemFontFamily: 5,
    currentItemFontSize: 20,
    currentItemTextAlign: 'left',
    currentItemStartArrowhead: null,
    currentItemEndArrowhead: 'arrow',
    currentItemArrowType: 'round',
    currentItemFrameRole: null,
    scrollX: 0,
    scrollY: 0,
    zoom: {
      value: 1,
    },
    currentItemRoundness: 'round',
    gridSize: 20,
    gridStep: 5,
    gridModeEnabled: false,
    gridColor: theme.gridColor,
    currentStrokeOptions: null,
    frameRendering: {
      enabled: true,
      clip: true,
      name: true,
      outline: true,
      markerName: true,
      markerEnabled: true,
    },
    objectsSnapModeEnabled: false,
    activeTool: {
      type: 'selection',
      customType: null,
      locked: false,
      fromSelection: false,
      lastActiveTool: null,
    },
    disableContextMenu: false,
  };
}

export function serializeDocument(doc) {
  return JSON.stringify(doc, null, 2);
}

/**
 * Serialize to Obsidian .excalidraw.md format.
 * This embeds the JSON inside a markdown file with frontmatter and text elements section.
 */
export function serializeMarkdown(doc) {
  const lines = [];

  // Frontmatter
  lines.push('---');
  lines.push('excalidraw-plugin: parsed');
  lines.push('tags: [excalidraw]');
  lines.push('---');
  lines.push('');
  lines.push('==⚠  Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠==');
  lines.push('');
  lines.push('# Excalidraw Data');

  // Text Elements section
  lines.push('## Text Elements');
  for (const el of doc.elements) {
    if (el.type === 'text') {
      lines.push(`${el.text} ^${el.id}`);
    }
  }
  lines.push('');

  // Drawing section (wrapped in Obsidian comment)
  lines.push('%%');
  lines.push('## Drawing');
  lines.push('```json');
  lines.push(JSON.stringify(doc, null, 2));
  lines.push('```');
  lines.push('%%');

  return lines.join('\n');
}
