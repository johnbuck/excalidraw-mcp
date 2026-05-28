import { describe, it, expect } from 'vitest';
import { createText, createBoundText } from '../src/elements/text.js';
import { createRectangle } from '../src/elements/rectangle.js';
import { createEllipse } from '../src/elements/ellipse.js';
import { createDiamond } from '../src/elements/diamond.js';
import { createFrame } from '../src/elements/frame.js';
import { createArrow, createBinding } from '../src/elements/arrow.js';

describe('text element', () => {
  it('creates standalone text', () => {
    const text = createText({ label: 'Hello', fontSize: 20 });
    expect(text.type).toBe('text');
    expect(text.text).toBe('Hello');
    expect(text.containerId).toBeNull();
    expect(text.textAlign).toBe('left');
  });

  it('accepts textAlign override', () => {
    const text = createText({ label: 'Centered', textAlign: 'center' });
    expect(text.textAlign).toBe('center');
  });

  it('accepts fontFamily from style override', () => {
    const text = createText({ label: 'Mono', style: { fontFamily: 3 } });
    expect(text.fontFamily).toBe(3);
  });

  it('creates bound text', () => {
    const text = createBoundText({ label: 'Inside', containerId: 'rect1' });
    expect(text.type).toBe('text');
    expect(text.containerId).toBe('rect1');
    expect(text.textAlign).toBe('center');
    expect(text.verticalAlign).toBe('middle');
  });
});

describe('rectangle element', () => {
  it('creates rectangle with bound text', () => {
    const [rect, text] = createRectangle({ label: 'Box' });
    expect(rect.type).toBe('rectangle');
    expect(rect.roundness).toEqual({ type: 3 });
    expect(rect.customData).toEqual({ legacyTextWrap: true });
    expect(rect.boundElements).toHaveLength(1);
    expect(rect.boundElements[0].type).toBe('text');
    expect(text.containerId).toBe(rect.id);
  });

  it('uses fontSize from style', () => {
    const [rect, text] = createRectangle({ label: 'Big', style: { fontSize: 28 } });
    expect(text.fontSize).toBe(28);
  });
});

describe('ellipse element', () => {
  it('creates ellipse with bound text', () => {
    const [ell, text] = createEllipse({ label: 'Circle' });
    expect(ell.type).toBe('ellipse');
    expect(ell.roundness).toEqual({ type: 2 });
    expect(text.containerId).toBe(ell.id);
    // Ellipse should be larger than text
    expect(ell.width).toBeGreaterThan(text.width);
  });

  it('uses fontSize from style', () => {
    const [, text] = createEllipse({ label: 'Small', style: { fontSize: 12 } });
    expect(text.fontSize).toBe(12);
  });
});

describe('diamond element', () => {
  it('creates diamond with bound text', () => {
    const [dia, text] = createDiamond({ label: 'Decision' });
    expect(dia.type).toBe('diamond');
    expect(dia.roundness).toEqual({ type: 2 });
    expect(text.containerId).toBe(dia.id);
    expect(dia.width).toBeGreaterThan(text.width);
  });

  it('uses fontSize from style', () => {
    const [, text] = createDiamond({ label: 'Check', style: { fontSize: 24 } });
    expect(text.fontSize).toBe(24);
  });
});

describe('frame element', () => {
  it('creates frame with label', () => {
    const frame = createFrame({ label: 'Group A', width: 500, height: 400 });
    expect(frame.type).toBe('frame');
    expect(frame.name).toBe('Group A');
    expect(frame.width).toBe(500);
  });
});

describe('arrow element', () => {
  it('creates arrow with points', () => {
    const [arrow] = createArrow({ startX: 0, startY: 0, endX: 100, endY: 50 });
    expect(arrow.type).toBe('arrow');
    expect(arrow.points).toEqual([[0, 0], [100, 50]]);
    expect(arrow.endArrowhead).toBe('arrow');
  });

  it('creates arrow with label', () => {
    const elements = createArrow({ startX: 0, startY: 0, endX: 100, endY: 0, label: 'Flow' });
    expect(elements).toHaveLength(2);
    const [arrow, text] = elements;
    expect(text.containerId).toBe(arrow.id);
    expect(arrow.boundElements).toHaveLength(1);
  });

  it('creates binding object', () => {
    const binding = createBinding('node1', [0.5, 1]);
    expect(binding.elementId).toBe('node1');
    expect(binding.mode).toBe('orbit');
    expect(binding.fixedPoint).toEqual([0.5, 1]);
  });
});
