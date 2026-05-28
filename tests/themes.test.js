import { describe, it, expect } from 'vitest';
import { getTheme, applyThemeToStyle, themes } from '../src/themes.js';

describe('themes', () => {
  it('returns light theme by default', () => {
    const theme = getTheme();
    expect(theme.viewBackgroundColor).toBe('#ffffff');
  });

  it('returns dark theme', () => {
    const theme = getTheme('dark');
    expect(theme.viewBackgroundColor).toBe('#1e1e2e');
  });

  it('returns blueprint theme', () => {
    const theme = getTheme('blueprint');
    expect(theme.viewBackgroundColor).toBe('#1a3a5c');
  });

  it('falls back to light for unknown theme', () => {
    const theme = getTheme('neon');
    expect(theme).toEqual(themes.light);
  });

  it('applies theme defaults to style', () => {
    const theme = getTheme('light');
    const style = applyThemeToStyle({}, theme);
    expect(style.stroke).toBe('#1e1e1e');
    expect(style.fill).toBe('transparent');
  });

  it('preserves explicit style over theme', () => {
    const theme = getTheme('light');
    const style = applyThemeToStyle({ stroke: '#ff0000' }, theme);
    expect(style.stroke).toBe('#ff0000');
  });
});
