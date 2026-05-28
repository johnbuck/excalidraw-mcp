import { baseElement, generateId } from './base.js';
import { createBoundText } from './text.js';
import { estimateContainerSize } from '../text-metrics.js';

/**
 * Create a diamond with bound text label.
 * Returns [diamondElement, textElement].
 */
export function createDiamond({ id, label, x = 0, y = 0, fontSize = 20, fontFamily = 1, indices = ['a0', 'a1'], style = {} }) {
  const diamondId = id || generateId('dia');
  const textId = generateId('dtxt');
  const effectiveFontSize = style.fontSize || fontSize;
  const effectiveFontFamily = style.fontFamily || fontFamily;
  const { width, height, textWidth, textHeight } = estimateContainerSize(label, effectiveFontSize, effectiveFontFamily);

  // Diamonds need ~1.5x space to contain text within the rotated square
  const finalWidth = style.width || width * 1.5;
  const finalHeight = style.height || height * 1.5;

  const roundness = style.roundness === 'sharp' ? null : { type: 2 };

  const diamond = baseElement({
    id: diamondId,
    type: 'diamond',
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
    containerId: diamondId,
    x: textX,
    y: textY,
    fontSize: effectiveFontSize,
    fontFamily: effectiveFontFamily,
    index: indices[1],
    style,
  });

  return [diamond, text];
}
