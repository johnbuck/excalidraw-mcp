import { baseElement, generateId } from './base.js';
import { estimateTextWidth, estimateTextHeight } from '../text-metrics.js';

/**
 * Create a standalone text element.
 */
export function createText({ id, label, x = 0, y = 0, fontSize = 20, fontFamily = 1, textAlign = 'left', index = 'a0', style = {} }) {
  const textId = id || generateId('txt');
  const effectiveFontFamily = style.fontFamily || fontFamily;
  const width = estimateTextWidth(label, fontSize, effectiveFontFamily);
  const height = estimateTextHeight(label, fontSize);

  return baseElement({
    id: textId,
    type: 'text',
    x,
    y,
    width,
    height,
    index,
    strokeColor: style.stroke || '#1e1e1e',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: style.roughness != null ? style.roughness : 1,
    opacity: style.opacity != null ? style.opacity : 100,
    roundness: null,
    text: label,
    fontSize,
    fontFamily: effectiveFontFamily,
    textAlign,
    verticalAlign: 'top',
    containerId: null,
    originalText: label,
    autoResize: true,
    lineHeight: 1.25,
    rawText: label,
    boundElements: [],
  });
}

/**
 * Create a bound text element (inside a container shape).
 */
export function createBoundText({ id, label, containerId, x = 0, y = 0, fontSize = 20, fontFamily = 1, index = 'a0', style = {} }) {
  const textId = id || generateId('btxt');
  const width = estimateTextWidth(label, fontSize, fontFamily);
  const height = estimateTextHeight(label, fontSize);

  return baseElement({
    id: textId,
    type: 'text',
    x,
    y,
    width,
    height,
    index,
    strokeColor: style.stroke || '#1e1e1e',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 1,
    roughness: style.roughness != null ? style.roughness : 1,
    opacity: style.opacity != null ? style.opacity : 100,
    roundness: null,
    text: label,
    fontSize,
    fontFamily,
    textAlign: 'center',
    verticalAlign: 'middle',
    containerId,
    originalText: label,
    autoResize: true,
    lineHeight: 1.25,
    rawText: label,
    boundElements: [],
  });
}
