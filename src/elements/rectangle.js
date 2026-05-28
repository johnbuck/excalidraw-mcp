import { baseElement, generateId } from './base.js';
import { createBoundText } from './text.js';
import { estimateContainerSize } from '../text-metrics.js';

/**
 * Create a rectangle with bound text label.
 * Returns [rectangleElement, textElement].
 */
export function createRectangle({ id, label, x = 0, y = 0, fontSize = 20, fontFamily = 1, indices = ['a0', 'a1'], style = {} }) {
  const rectId = id || generateId('rect');
  const textId = generateId('rtxt');
  const effectiveFontSize = style.fontSize || fontSize;
  const effectiveFontFamily = style.fontFamily || fontFamily;
  const { width, height, textWidth, textHeight } = estimateContainerSize(label, effectiveFontSize, effectiveFontFamily);

  const finalWidth = style.width || width;
  const finalHeight = style.height || height;

  const roundness = style.roundness === 'sharp' ? null : { type: 3 };

  const rect = baseElement({
    id: rectId,
    type: 'rectangle',
    x,
    y,
    width: finalWidth,
    height: finalHeight,
    index: indices[0],
    strokeColor: style.stroke || '#1e1e1e',
    backgroundColor: style.fill || 'transparent',
    fillStyle: style.fillStyle || 'solid',
    strokeWidth: style.strokeWidth || 2,
    strokeStyle: style.strokeStyle || 'solid',
    roughness: style.roughness != null ? style.roughness : 1,
    opacity: style.opacity != null ? style.opacity : 100,
    roundness,
    customData: { legacyTextWrap: true },
    boundElements: [
      { id: textId, type: 'text' },
    ],
  });

  const textX = x + (finalWidth - textWidth) / 2;
  const textY = y + (finalHeight - textHeight) / 2;

  const text = createBoundText({
    id: textId,
    label,
    containerId: rectId,
    x: textX,
    y: textY,
    fontSize: effectiveFontSize,
    fontFamily: effectiveFontFamily,
    index: indices[1],
    style,
  });

  return [rect, text];
}
