import { describe, it, expect } from 'vitest';
import { resolveBindings, computeFixedPoint } from '../src/binding.js';

describe('resolveBindings', () => {
  it('adds arrow references to target shape boundElements', () => {
    const elements = [
      { id: 'rect1', type: 'rectangle', boundElements: [] },
      { id: 'rect2', type: 'rectangle', boundElements: [] },
      {
        id: 'arrow1',
        type: 'arrow',
        startBinding: { elementId: 'rect1', mode: 'orbit', fixedPoint: [1, 0.5] },
        endBinding: { elementId: 'rect2', mode: 'orbit', fixedPoint: [0, 0.5] },
        boundElements: [],
      },
    ];

    resolveBindings(elements);

    expect(elements[0].boundElements).toContainEqual({ id: 'arrow1', type: 'arrow' });
    expect(elements[1].boundElements).toContainEqual({ id: 'arrow1', type: 'arrow' });
  });

  it('does not duplicate existing bindings', () => {
    const elements = [
      { id: 'rect1', type: 'rectangle', boundElements: [{ id: 'arrow1', type: 'arrow' }] },
      {
        id: 'arrow1',
        type: 'arrow',
        startBinding: { elementId: 'rect1', mode: 'orbit', fixedPoint: [0.5, 0.5] },
        endBinding: null,
        boundElements: [],
      },
    ];

    resolveBindings(elements);

    expect(elements[0].boundElements).toHaveLength(1);
  });
});

describe('computeFixedPoint', () => {
  it('computes normalized coordinates', () => {
    const target = { x: 100, y: 200, width: 200, height: 100 };
    const fp = computeFixedPoint(200, 250, target);
    expect(fp).toEqual([0.5, 0.5]);
  });

  it('clamps to 0-1 range', () => {
    const target = { x: 100, y: 200, width: 200, height: 100 };
    const fp = computeFixedPoint(50, 350, target);
    expect(fp[0]).toBe(0);
    expect(fp[1]).toBe(1);
  });
});
