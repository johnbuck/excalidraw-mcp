import { describe, it, expect } from 'vitest';
import { estimateTextWidth, estimateTextHeight, estimateContainerSize } from '../src/text-metrics.js';

describe('text-metrics', () => {
  it('estimates text width from character count', () => {
    const width = estimateTextWidth('Hello', 20);
    expect(width).toBeGreaterThan(0);
    expect(width).toBe(5 * 20 * 0.55);
  });

  it('handles multiline text width (uses longest line)', () => {
    const width = estimateTextWidth('Hi\nHello World', 20);
    expect(width).toBe(11 * 20 * 0.55); // "Hello World" is longest
  });

  it('estimates text height from line count', () => {
    const height = estimateTextHeight('Line 1\nLine 2', 20);
    expect(height).toBe(2 * 20 * 1.25);
  });

  it('estimates container size with padding', () => {
    const { width, height, textWidth, textHeight } = estimateContainerSize('Test', 20);
    expect(width).toBe(textWidth + 40); // 20px padding each side
    expect(height).toBe(textHeight + 40);
  });
});
