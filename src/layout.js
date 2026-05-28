/**
 * ELK.js layout engine with built-in orthogonal edge routing.
 * Replaces dagre for better edge routing on complex graphs.
 */

import { createRequire } from 'module';
import { estimateContainerSize } from './text-metrics.js';

const require = createRequire(import.meta.url);
const ELK = require('elkjs/lib/elk.bundled.js');
const elk = new ELK();

const LAYOUT_DEFAULTS = {
  nodeSpacing: 100,
  rankSpacing: 160,
};

/**
 * Run ELK layout on nodes and edges.
 * Returns { nodePositions, edgeRoutes }
 *
 * ELK handles both node placement AND edge routing in one pass,
 * producing orthogonal routes that never cross nodes.
 */
export async function runLayout(nodes, edges, options = {}) {
  const direction = options.direction || 'TB';
  const layoutType = options.type || 'flowchart';
  const nodeSpacing = options.nodeSpacing || LAYOUT_DEFAULTS.nodeSpacing;
  let rankSpacing = options.rankSpacing || LAYOUT_DEFAULTS.rankSpacing;

  if (layoutType === 'architecture') {
    rankSpacing = Math.max(rankSpacing, 200);
  }

  // Map direction to ELK format
  const elkDirection = { TB: 'DOWN', BT: 'UP', LR: 'RIGHT', RL: 'LEFT' }[direction] || 'DOWN';

  // Build ELK graph
  const elkNodes = [];
  for (const [id, node] of Object.entries(nodes)) {
    const fontSize = node.style?.fontSize || 20;
    const fontFamily = node.style?.fontFamily || 1;
    const { width, height } = estimateContainerSize(node.label, fontSize, fontFamily);

    let sizeMultiplier = 1;
    if (node.type === 'diamond') sizeMultiplier = 1.5;
    else if (node.type === 'ellipse') sizeMultiplier = 1.3;

    let nodeWidth = (node.style?.width || width) * sizeMultiplier;
    let nodeHeight = (node.style?.height || height) * sizeMultiplier;

    // Pad for description text
    if (node.description) {
      const descWidth = estimateContainerSize(node.description, 14, fontFamily).width;
      const descHeight = estimateContainerSize(node.description, 14, fontFamily).height;
      const pos = node.descriptionPosition || 'right';
      if (pos === 'right' || pos === 'left') {
        nodeWidth += descWidth + 20;
      } else {
        nodeHeight += descHeight + 20;
      }
    }

    elkNodes.push({ id, width: nodeWidth, height: nodeHeight });
  }

  const elkEdges = edges.map((edge, i) => ({
    id: `e${i}`,
    sources: [edge.from],
    targets: [edge.to],
  }));

  const graph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': elkDirection,
      'elk.spacing.nodeNode': String(nodeSpacing),
      'elk.layered.spacing.nodeNodeBetweenLayers': String(rankSpacing),
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.spacing.edgeNode': '30',
      'elk.spacing.edgeEdge': '20',
      'elk.layered.spacing.edgeNodeBetweenLayers': '30',
      'elk.layered.spacing.edgeEdgeBetweenLayers': '15',
    },
    children: elkNodes,
    edges: elkEdges,
  };

  const laid = await elk.layout(graph);

  // Extract node positions
  const nodePositions = new Map();
  for (const child of laid.children) {
    nodePositions.set(child.id, {
      x: child.x,
      y: child.y,
      width: child.width,
      height: child.height,
    });
  }

  // Extract edge routes with orthogonal bend points
  const edgeRoutes = new Map();
  for (let i = 0; i < laid.edges.length; i++) {
    const elkEdge = laid.edges[i];
    const origEdge = edges[i];
    const section = elkEdge.sections && elkEdge.sections[0];
    if (!section) continue;

    const points = [];
    points.push({ x: section.startPoint.x, y: section.startPoint.y });
    if (section.bendPoints) {
      for (const bp of section.bendPoints) {
        points.push({ x: bp.x, y: bp.y });
      }
    }
    points.push({ x: section.endPoint.x, y: section.endPoint.y });

    edgeRoutes.set(`${origEdge.from}->${origEdge.to}`, {
      from: origEdge.from,
      to: origEdge.to,
      points,
      startPoint: section.startPoint,
      endPoint: section.endPoint,
    });
  }

  return { nodePositions, edgeRoutes };
}

/**
 * Compute fixed point for arrow binding based on where
 * the edge exits/enters relative to the node.
 */
export function computeConnectionPointFromNode(nodePos, edgePoint) {
  const cx = nodePos.x + nodePos.width / 2;
  const cy = nodePos.y + nodePos.height / 2;
  const dx = edgePoint.x - cx;
  const dy = edgePoint.y - cy;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Determine which face the point is on
  const relX = (edgePoint.x - nodePos.x) / nodePos.width;
  const relY = (edgePoint.y - nodePos.y) / nodePos.height;

  // Check if point is on an edge of the node (within tolerance)
  const tol = 0.05;
  if (Math.abs(relX) < tol) return [0, clamp(relY, 0.1, 0.9)];           // left
  if (Math.abs(relX - 1) < tol) return [1, clamp(relY, 0.1, 0.9)];       // right
  if (Math.abs(relY) < tol) return [clamp(relX, 0.1, 0.9), 0];           // top
  if (Math.abs(relY - 1) < tol) return [clamp(relX, 0.1, 0.9), 1];       // bottom

  // Fallback: use direction from center
  if (Math.abs(dx) > Math.abs(dy)) {
    const normalizedY = 0.5 + (dy / Math.abs(dx)) * 0.4;
    return dx > 0 ? [1, clamp(normalizedY, 0.1, 0.9)] : [0, clamp(normalizedY, 0.1, 0.9)];
  } else {
    const normalizedX = 0.5 + (dx / Math.abs(dy)) * 0.4;
    return dy > 0 ? [clamp(normalizedX, 0.1, 0.9), 1] : [clamp(normalizedX, 0.1, 0.9), 0];
  }
}
