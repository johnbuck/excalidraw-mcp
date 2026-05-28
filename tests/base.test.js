import { describe, it, expect, beforeEach } from 'vitest';
import { generateId, generateSeed, baseElement, resetIdCounter } from '../src/elements/base.js';

describe('base', () => {
  beforeEach(() => resetIdCounter());

  it('generates unique IDs', () => {
    const id1 = generateId();
    const id2 = generateId();
    expect(id1).not.toBe(id2);
  });

  it('generates IDs with prefix', () => {
    const id = generateId('test');
    expect(id).toMatch(/^test_/);
  });

  it('generates seeds as positive integers', () => {
    const seed = generateSeed();
    expect(seed).toBeGreaterThan(0);
    expect(Number.isInteger(seed)).toBe(true);
  });

  it('creates base element with defaults', () => {
    const el = baseElement();
    expect(el.type).toBe('rectangle');
    expect(el.x).toBe(0);
    expect(el.y).toBe(0);
    expect(el.angle).toBe(0);
    expect(el.isDeleted).toBe(false);
    expect(el.locked).toBe(false);
    expect(el.opacity).toBe(100);
    expect(el.groupIds).toEqual([]);
    expect(el.boundElements).toEqual([]);
    expect(el.hasTextLink).toBe(false);
  });

  it('applies overrides to base element', () => {
    const el = baseElement({ type: 'ellipse', x: 100, y: 200 });
    expect(el.type).toBe('ellipse');
    expect(el.x).toBe(100);
    expect(el.y).toBe(200);
  });
});
