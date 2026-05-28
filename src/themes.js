/**
 * Color/style presets for different themes.
 */

const themes = {
  light: {
    viewBackgroundColor: '#ffffff',
    defaultStroke: '#1e1e1e',
    defaultFill: 'transparent',
    nodeColors: [
      '#a5d8ff', '#b2f2bb', '#ffec99', '#ffc9c9', '#d0bfff', '#c3fae8',
      '#ffd8a8', '#eebefa', '#99e9f2', '#d8f5a2',
    ],
    gridColor: {
      Bold: 'rgba(217, 217, 217, 0.5)',
      Regular: 'rgba(230, 230, 230, 0.5)',
    },
  },
  dark: {
    viewBackgroundColor: '#1e1e2e',
    defaultStroke: '#cdd6f4',
    defaultFill: 'transparent',
    nodeColors: [
      '#1e66a0', '#2b8a5e', '#c49a2a', '#c44d4d', '#7c5cbf', '#3aa88c',
      '#b07030', '#8a4ea0', '#2a8a8a', '#5a8a30',
    ],
    gridColor: {
      Bold: 'rgba(60, 60, 60, 0.5)',
      Regular: 'rgba(50, 50, 50, 0.5)',
    },
  },
  blueprint: {
    viewBackgroundColor: '#1a3a5c',
    defaultStroke: '#88c8ff',
    defaultFill: 'transparent',
    nodeColors: [
      '#2a5a8c', '#3a6a9c', '#4a7aac', '#5a8abc', '#6a9acc', '#7aaad0',
      '#3a7a8c', '#4a6aac', '#5a9abc', '#6a8aac',
    ],
    gridColor: {
      Bold: 'rgba(100, 160, 220, 0.3)',
      Regular: 'rgba(100, 160, 220, 0.15)',
    },
  },
  vibrant: {
    viewBackgroundColor: '#0d1117',
    defaultStroke: '#e6edf3',
    defaultFill: 'transparent',
    nodeColors: [
      '#1f6feb', '#238636', '#da3633', '#d29922', '#8b5cf6', '#f78166',
      '#3fb950', '#58a6ff', '#bc8cff', '#7ee787',
    ],
    gridColor: {
      Bold: 'rgba(48, 54, 61, 0.8)',
      Regular: 'rgba(48, 54, 61, 0.4)',
    },
  },
};

export function getTheme(name = 'light') {
  return themes[name] || themes.light;
}

export function applyThemeToStyle(style, theme) {
  return {
    stroke: style.stroke || theme.defaultStroke,
    fill: style.fill || theme.defaultFill,
    ...style,
  };
}

export { themes };
