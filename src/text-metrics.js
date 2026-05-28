/**
 * Text dimension estimation without canvas.
 * Uses character-width ratios for Excalidraw's font families.
 */

// Average character width as a ratio of fontSize
// Font IDs: 1=Virgil, 2=Helvetica, 3=Cascadia (mono), 4=Liberation, 5=Excalifont
const CHAR_WIDTH_RATIOS = {
  1: 0.55,  // Virgil (hand-drawn, variable width)
  2: 0.52,  // Helvetica (sans-serif, slightly narrower)
  3: 0.60,  // Cascadia (monospace, wider)
  4: 0.53,  // Liberation (serif, moderate)
  5: 0.55,  // Excalifont (default)
};

const LINE_HEIGHT_RATIO = 1.25;
const PADDING = 24; // Internal padding for containers (increased from 20)

export function estimateTextWidth(text, fontSize = 20, fontFamily = 1) {
  const ratio = CHAR_WIDTH_RATIOS[fontFamily] || 0.55;
  const lines = text.split('\n');
  const maxLineLength = Math.max(...lines.map(l => l.length));
  return maxLineLength * fontSize * ratio;
}

export function estimateTextHeight(text, fontSize = 20) {
  const lines = text.split('\n');
  return lines.length * fontSize * LINE_HEIGHT_RATIO;
}

export function estimateContainerSize(text, fontSize = 20, fontFamily = 1) {
  const textWidth = estimateTextWidth(text, fontSize, fontFamily);
  const textHeight = estimateTextHeight(text, fontSize);
  return {
    width: textWidth + PADDING * 2,
    height: textHeight + PADDING * 2,
    textWidth,
    textHeight,
  };
}
