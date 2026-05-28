import { baseElement, generateId } from './base.js';
import { createBoundText } from './text.js';

/**
 * Create an arrow element with optional binding and label.
 * Returns an array: [arrowElement] or [arrowElement, textElement] if labeled.
 *
 * When `points` is provided, it is used directly as the arrow path (multi-segment).
 * Otherwise, a simple 2-point line from [0,0] to [dx,dy] is created.
 */
export function createArrow({
  id,
  startX = 0,
  startY = 0,
  endX = 100,
  endY = 0,
  points = null,
  startBinding = null,
  endBinding = null,
  startArrowhead = null,
  endArrowhead = 'arrow',
  label = null,
  fontSize = 16,
  fontFamily = 1,
  indices = ['a0', 'a1'],
  style = {},
}) {
  const arrowId = id || generateId('arr');

  // Use provided multi-segment points or fall back to simple 2-point line
  let arrowPoints;
  if (points && points.length >= 2) {
    arrowPoints = points;
  } else {
    const dx = endX - startX;
    const dy = endY - startY;
    arrowPoints = [[0, 0], [dx, dy]];
  }

  // Compute bounding box from all points
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [px, py] of arrowPoints) {
    if (px < minX) minX = px;
    if (py < minY) minY = py;
    if (px > maxX) maxX = px;
    if (py > maxY) maxY = py;
  }
  const width = maxX - minX;
  const height = maxY - minY;

  const arrow = baseElement({
    id: arrowId,
    type: 'arrow',
    x: startX,
    y: startY,
    width,
    height,
    index: indices[0],
    strokeColor: style.stroke || '#1e1e1e',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: style.strokeWidth || 2,
    strokeStyle: style.strokeStyle || 'solid',
    roughness: style.roughness != null ? style.roughness : 1,
    opacity: style.opacity != null ? style.opacity : 100,
    roundness: { type: 2 },
    points: arrowPoints,
    startBinding,
    endBinding,
    startArrowhead,
    endArrowhead,
    lastCommittedPoint: null,
    moveMidPointsWithElement: false,
    boundElements: [],
  });

  if (label) {
    const textId = generateId('atxt');

    // Position label at the geometric midpoint of the routed path
    const midIdx = Math.floor(arrowPoints.length / 2);
    const midPoint = arrowPoints[midIdx];
    const midX = startX + midPoint[0];
    const midY = startY + midPoint[1];

    arrow.boundElements = [{ id: textId, type: 'text' }];

    const text = createBoundText({
      id: textId,
      label,
      containerId: arrowId,
      x: midX,
      y: midY,
      fontSize,
      fontFamily,
      index: indices[1],
      style,
    });

    return [arrow, text];
  }

  return [arrow];
}

/**
 * Create a binding object for an arrow endpoint.
 */
export function createBinding(elementId, fixedPoint = [0.5, 0.5]) {
  return {
    elementId,
    mode: 'orbit',
    fixedPoint,
  };
}
