/**
 * Base element utilities: ID generation, seed generation, default properties.
 */

let idCounter = 0;

export function generateId(prefix = '') {
  idCounter++;
  const rand = Math.random().toString(36).substring(2, 10);
  return prefix ? `${prefix}_${rand}${idCounter}` : `${rand}${idCounter}`;
}

export function resetIdCounter() {
  idCounter = 0;
}

export function generateSeed() {
  return Math.floor(Math.random() * 2147483647);
}

export function baseElement(overrides = {}) {
  const now = Date.now();
  return {
    id: generateId(),
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 100,
    height: 50,
    angle: 0,
    strokeColor: '#1e1e1e',
    backgroundColor: 'transparent',
    fillStyle: 'solid',
    strokeWidth: 2,
    strokeStyle: 'solid',
    roughness: 1,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: 'a0',
    roundness: null,
    seed: generateSeed(),
    version: 1,
    versionNonce: generateSeed(),
    isDeleted: false,
    boundElements: [],
    updated: now,
    link: null,
    locked: false,
    hasTextLink: false,
    ...overrides,
  };
}
