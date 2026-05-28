import { baseElement, generateId } from './base.js';

/**
 * Create a frame element that groups other elements.
 * Returns the frame element. Child elements should have frameId set to this frame's id.
 */
export function createFrame({ id, label, x = 0, y = 0, width = 400, height = 300, index = 'a0', style = {} }) {
  const frameId = id || generateId('frame');

  return baseElement({
    id: frameId,
    type: 'frame',
    x,
    y,
    width,
    height,
    index,
    strokeColor: style.stroke || '#bbb',
    backgroundColor: style.fill || 'transparent',
    fillStyle: style.fillStyle || 'solid',
    strokeWidth: style.strokeWidth || 1,
    strokeStyle: style.strokeStyle || 'solid',
    roughness: 0,
    opacity: style.opacity != null ? style.opacity : 100,
    roundness: null,
    name: label || null,
    boundElements: [],
  });
}
