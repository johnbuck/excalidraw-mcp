/**
 * Public API: parseAndGenerate(inputPath, options)
 * Wires together parser, layout, element factories, binding, and document assembly.
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, extname, basename, join } from 'path';
import { parseInput, parseString } from './parser.js';
import { runLayout, computeConnectionPointFromNode } from './layout.js';
import { createRectangle } from './elements/rectangle.js';
import { createEllipse } from './elements/ellipse.js';
import { createDiamond } from './elements/diamond.js';
import { createArrow, createBinding } from './elements/arrow.js';
import { createText } from './elements/text.js';
import { estimateTextWidth, estimateTextHeight } from './text-metrics.js';
import { resolveBindings } from './binding.js';
import { createDocument, serializeDocument, serializeMarkdown } from './document.js';
import { getTheme, applyThemeToStyle } from './themes.js';
import { createIndexer } from './indexer.js';
import { validateDocument } from './validate.js';
import { checkAbort, withBuildGuard } from './cleanup.js';

const shapeFactories = {
  rectangle: createRectangle,
  ellipse: createEllipse,
  diamond: createDiamond,
};

/**
 * Generate an excalidraw document from a YAML/JSON input file.
 */
export async function parseAndGenerate(inputPath, options = {}) {
  const parsed = parseInput(inputPath);
  checkAbort(options.signal);
  return generate(parsed, options);
}

/**
 * Generate from a string.
 */
export async function generateFromString(content, format = 'yaml', options = {}) {
  const parsed = parseString(content, format);
  checkAbort(options.signal);
  return generate(parsed, options);
}

/**
 * Core generation logic.
 * @param {object} parsed - Parsed YAML/JSON input
 * @param {object} options - Generation options
 * @param {AbortSignal} [options.signal] - Abort signal for timeout/cancellation
 */
export async function generate(parsed, options = {}) {
  const { signal } = options;
  const theme = getTheme(options.theme || parsed.theme);
  const direction = options.direction || parsed.layout.direction;
  const layoutOptions = {
    ...parsed.layout,
    direction,
  };

  // Run ELK layout (async — handles both node placement and edge routing)
  checkAbort(signal);
  const { nodePositions, edgeRoutes } = await runLayout(parsed.nodes, parsed.edges, layoutOptions);

  const indexer = createIndexer();
  const elements = [];

  // Render title above the diagram
  if (parsed.title) {
    let minY = Infinity;
    for (const [, pos] of nodePositions) {
      if (pos.y < minY) minY = pos.y;
    }
    const titleEl = createText({
      label: parsed.title,
      x: nodePositions.values().next().value?.x || 0,
      y: minY - 60,
      fontSize: 28,
      index: indexer.next(),
      style: { stroke: theme.defaultStroke || '#1e1e1e' },
    });
    elements.push(titleEl);

    if (parsed.subtitle) {
      const subtitleEl = createText({
        label: parsed.subtitle,
        x: titleEl.x,
        y: titleEl.y + 36,
        fontSize: 16,
        index: indexer.next(),
        style: { stroke: theme.defaultStroke || '#1e1e1e' },
      });
      elements.push(subtitleEl);
    }
  }

  // Create shape elements
  const nodeElementMap = new Map(); // nodeId -> shapeElement (for binding)

  for (const [nodeId, node] of Object.entries(parsed.nodes)) {
    const pos = nodePositions.get(nodeId);
    if (!pos) continue;

    const factory = shapeFactories[node.type] || shapeFactories.rectangle;
    const style = applyThemeToStyle(node.style, theme);
    const indices = indexer.batch(2);

    const shapeElements = factory({
      id: nodeId,
      label: node.label,
      x: pos.x,
      y: pos.y,
      indices,
      style,
    });

    // Track the shape element (first one, not the text)
    nodeElementMap.set(nodeId, shapeElements[0]);
    elements.push(...shapeElements);

    // Create description text if present
    if (node.description) {
      const descFontSize = 14;
      const descPadding = 15;
      const descWidth = estimateTextWidth(node.description, descFontSize, style.fontFamily || 1);
      const descHeight = estimateTextHeight(node.description, descFontSize);
      let descX, descY;

      switch (node.descriptionPosition) {
        case 'below':
          descX = pos.x;
          descY = pos.y + pos.height + descPadding;
          break;
        case 'above':
          descX = pos.x;
          descY = pos.y - descPadding - descHeight;
          break;
        case 'left':
          descX = pos.x - descWidth - descPadding;
          descY = pos.y + (pos.height - descHeight) / 2;
          break;
        case 'right':
        default:
          descX = pos.x + pos.width + descPadding;
          descY = pos.y + (pos.height - descHeight) / 2;
          break;
      }

      const descEl = createText({
        label: node.description,
        x: descX,
        y: descY,
        fontSize: descFontSize,
        index: indexer.next(),
        style: {
          stroke: style.stroke || '#636363',
          opacity: style.opacity != null ? Math.min(style.opacity, 70) : 70,
          roughness: style.roughness != null ? style.roughness : 1,
        },
      });
      elements.push(descEl);
    }
  }

  // Create arrow elements using ELK's orthogonal routes
  checkAbort(signal);
  for (const edge of parsed.edges) {
    const edgeKey = `${edge.from}->${edge.to}`;
    const route = edgeRoutes.get(edgeKey);
    if (!route) continue;

    const sourceEl = nodeElementMap.get(edge.from);
    const targetEl = nodeElementMap.get(edge.to);
    if (!sourceEl || !targetEl) continue;

    const sourcePos = nodePositions.get(edge.from);
    const targetPos = nodePositions.get(edge.to);

    // ELK provides start/end points on the node boundaries
    const startPoint = route.startPoint;
    const endPoint = route.endPoint;

    // Compute binding fixed points from ELK's edge endpoints
    const sourceFixed = computeConnectionPointFromNode(sourcePos, startPoint);
    const targetFixed = computeConnectionPointFromNode(targetPos, endPoint);

    // Build the path from ELK's orthogonal route points
    const routePoints = route.points;
    const startX = routePoints[0].x;
    const startY = routePoints[0].y;
    const arrowPoints = routePoints.map(p => [p.x - startX, p.y - startY]);

    const endX = routePoints[routePoints.length - 1].x;
    const endY = routePoints[routePoints.length - 1].y;

    const startBinding = createBinding(edge.from, sourceFixed);
    const endBinding = createBinding(edge.to, targetFixed);

    const arrowheadMap = {
      arrow: 'arrow',
      bar: 'bar',
      dot: 'dot',
      none: null,
    };

    const indices = edge.label ? indexer.batch(2) : [indexer.next()];
    const arrowStyle = applyThemeToStyle(edge.style, theme);

    const arrowElements = createArrow({
      startX,
      startY,
      endX,
      endY,
      points: arrowPoints,
      startBinding,
      endBinding,
      startArrowhead: arrowheadMap[edge.startArrowhead] ?? null,
      endArrowhead: arrowheadMap[edge.arrowhead] ?? 'arrow',
      label: edge.label,
      indices,
      style: arrowStyle,
    });

    elements.push(...arrowElements);
  }

  // Create annotation text elements
  if (parsed.annotations && parsed.annotations.length > 0) {
    for (const ann of parsed.annotations) {
      let x, y;
      if (ann.position) {
        x = ann.position.x;
        y = ann.position.y;
      } else if (ann.near) {
        const nodePos = nodePositions.get(ann.near);
        if (nodePos) {
          const offset = ann.offset || { x: 0, y: 0 };
          switch (ann.anchor) {
            case 'below':
              x = nodePos.x + offset.x;
              y = nodePos.y + nodePos.height + 10 + offset.y;
              break;
            case 'left':
              x = nodePos.x - 200 + offset.x;
              y = nodePos.y + offset.y;
              break;
            case 'right':
              x = nodePos.x + nodePos.width + 10 + offset.x;
              y = nodePos.y + offset.y;
              break;
            case 'above':
            default:
              x = nodePos.x + offset.x;
              y = nodePos.y - 40 + offset.y;
              break;
          }
        } else {
          x = 0;
          y = 0;
        }
      }

      const annEl = createText({
        label: ann.text,
        x,
        y,
        fontSize: ann.style.fontSize,
        index: indexer.next(),
        style: { stroke: ann.style.stroke, fontFamily: ann.style.fontFamily },
      });
      elements.push(annEl);
    }
  }

  // Resolve all bindings (arrows <-> shapes)
  resolveBindings(elements);

  // Assemble full document
  const doc = createDocument(elements, {
    theme: options.theme || parsed.theme,
  });

  // Run validation
  const issues = validateDocument(doc);
  doc._validation = issues;

  return doc;
}

/**
 * Compute a versioned output path that doesn't overwrite existing files.
 * foo.excalidraw → foo.v2.excalidraw → foo.v3.excalidraw ...
 * foo.excalidraw.md → foo.v2.excalidraw.md → foo.v3.excalidraw.md ...
 */
export function nextVersionPath(filePath) {
  if (!existsSync(filePath)) return filePath;

  const dir = dirname(filePath);
  const name = basename(filePath);

  // Detect compound extension (.excalidraw.md vs .excalidraw)
  let stem, ext;
  if (name.endsWith('.excalidraw.md')) {
    ext = '.excalidraw.md';
    stem = name.slice(0, -ext.length);
  } else if (name.endsWith('.excalidraw')) {
    ext = '.excalidraw';
    stem = name.slice(0, -ext.length);
  } else {
    ext = extname(name);
    stem = name.slice(0, -ext.length || undefined);
  }

  // Strip existing version suffix (e.g., ".v3") from stem
  const versionMatch = stem.match(/^(.+)\.v(\d+)$/);
  const baseStem = versionMatch ? versionMatch[1] : stem;
  let version = versionMatch ? parseInt(versionMatch[2], 10) : 1;

  // Find next available version
  let candidate;
  do {
    version++;
    candidate = join(dir, `${baseStem}.v${version}${ext}`);
  } while (existsSync(candidate));

  return candidate;
}

/**
 * Generate and write to file.
 * By default, avoids overwriting existing files by auto-incrementing version.
 * Pass options.overwrite = true to force overwrite.
 *
 * Wraps the build in a guard that:
 *  - Aborts if the build exceeds options.timeout (default 30s)
 *  - Removes partial output files on failure
 */
export async function generateToFile(inputPath, outputPath, options = {}) {
  const finalPath = options.overwrite ? outputPath : nextVersionPath(outputPath);

  return withBuildGuard(
    async (signal) => {
      const doc = await parseAndGenerate(inputPath, { ...options, signal });
      const format = options.format || 'excalidraw';
      const output = format === 'excalidraw-md'
        ? serializeMarkdown(doc)
        : serializeDocument(doc);

      mkdirSync(dirname(finalPath), { recursive: true });
      writeFileSync(finalPath, output, 'utf-8');
      return finalPath;
    },
    { timeout: options.timeout, outputPath: finalPath },
  );
}
