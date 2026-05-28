import { baseElement, generateId } from './base.js';
import { createBoundText } from './text.js';
import { estimateContainerSize } from '../text-metrics.js';

/**
 * Create an ellipse with bound text label.
 * Returns [ellipseElement, textElement].
 */
export function createEllipse({ id, label, x = 0, y = 0, fontSize = 20, fontFamily = 1, indices = ['a0', 'a1'], style = {} }) {
  const ellipseId = id || generateId('ell');
  const textId = generateId('etxt');
  const effectiveFontSize = style.fontSize || fontSize;
  const effectiveFontFamily = style.fontFamily || fontFamily;
  const { width, height, textWidth, textHeight } = estimateContainerSize(label, effectiveFontSize, effectiveFontFamily);

  // Ellipses need extra space to contain text
  const finalWidth = style.width || width * 1.3;
  const finalHeight = style.height || height * 1.3;

  const ellipse = baseElement({
    id: ellipseId,
    type: 'ellipse',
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
    roundness: { type: 2 },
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
    containerId: ellipseId,
    x: textX,
    y: textY,
    fontSize: effectiveFontSize,
    fontFamily: effectiveFontFamily,
    index: indices[1],
    style,
  });

  return [ellipse, text];
}
