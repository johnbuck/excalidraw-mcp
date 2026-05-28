import { describe, it, expect } from 'vitest';
import { generateFromString, nextVersionPath } from '../src/index.js';
import { writeFileSync, unlinkSync, existsSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

describe('integration', () => {
  it('generates complete excalidraw from simple YAML', () => {
    const yaml = `
nodes:
  a:
    label: "Start"
    type: ellipse
  b:
    label: "Process"
  c:
    label: "End"
    type: ellipse
edges:
  - from: a
    to: b
  - from: b
    to: c
`;
    const doc = generateFromString(yaml);
    expect(doc.type).toBe('excalidraw');
    expect(doc.version).toBe(2);
    expect(doc.elements.length).toBeGreaterThan(0);

    // Should have: 2 ellipses + 2 texts + 1 rect + 1 text + 2 arrows = 8 elements
    const types = doc.elements.map(e => e.type);
    expect(types.filter(t => t === 'ellipse')).toHaveLength(2);
    expect(types.filter(t => t === 'rectangle')).toHaveLength(1);
    expect(types.filter(t => t === 'arrow')).toHaveLength(2);
    expect(types.filter(t => t === 'text')).toHaveLength(3);
  });

  it('generates with groups/frames', () => {
    const yaml = `
nodes:
  a:
    label: "Service A"
  b:
    label: "Service B"
  c:
    label: "Client"
edges:
  - from: c
    to: a
  - from: c
    to: b
groups:
  backend:
    label: "Backend"
    nodes: [a, b]
`;
    const doc = generateFromString(yaml);
    const frame = doc.elements.find(e => e.type === 'frame');
    expect(frame).toBeDefined();
    expect(frame.name).toBe('Backend');

    // Check that grouped nodes have frameId set
    const nodeA = doc.elements.find(e => e.id === 'a');
    expect(nodeA.frameId).toBe('backend');
  });

  it('sets up bidirectional bindings correctly', () => {
    const yaml = `
nodes:
  a:
    label: "A"
  b:
    label: "B"
edges:
  - from: a
    to: b
`;
    const doc = generateFromString(yaml);
    const arrow = doc.elements.find(e => e.type === 'arrow');
    const nodeA = doc.elements.find(e => e.id === 'a');
    const nodeB = doc.elements.find(e => e.id === 'b');

    // Arrow should have bindings
    expect(arrow.startBinding).toBeDefined();
    expect(arrow.startBinding.elementId).toBe('a');
    expect(arrow.startBinding.mode).toBe('orbit');
    expect(arrow.endBinding.elementId).toBe('b');

    // Nodes should reference arrow in boundElements
    const nodeAArrowBinding = nodeA.boundElements.find(b => b.id === arrow.id);
    expect(nodeAArrowBinding).toBeDefined();
    expect(nodeAArrowBinding.type).toBe('arrow');

    const nodeBArrowBinding = nodeB.boundElements.find(b => b.id === arrow.id);
    expect(nodeBArrowBinding).toBeDefined();
  });

  it('handles labeled edges', () => {
    const yaml = `
nodes:
  a:
    label: "A"
  b:
    label: "B"
edges:
  - from: a
    to: b
    label: "connects"
`;
    const doc = generateFromString(yaml);
    const arrow = doc.elements.find(e => e.type === 'arrow');
    const arrowText = doc.elements.find(e => e.type === 'text' && e.containerId === arrow.id);
    expect(arrowText).toBeDefined();
    expect(arrowText.text).toBe('connects');
  });

  it('applies theme options', () => {
    const yaml = `
theme: dark
nodes:
  a:
    label: "Dark Node"
`;
    const doc = generateFromString(yaml);
    expect(doc.appState.theme).toBe('dark');
    expect(doc.appState.viewBackgroundColor).toBe('#1e1e2e');
  });

  it('respects layout direction', () => {
    const yaml = `
layout:
  direction: LR
nodes:
  a:
    label: "Left"
  b:
    label: "Right"
edges:
  - from: a
    to: b
`;
    const doc = generateFromString(yaml);
    const nodeA = doc.elements.find(e => e.id === 'a');
    const nodeB = doc.elements.find(e => e.id === 'b');
    // In LR layout, b should be to the right of a
    expect(nodeB.x).toBeGreaterThan(nodeA.x);
  });

  it('generates valid JSON that can be re-parsed', () => {
    const yaml = `
nodes:
  x:
    label: "Test"
    type: diamond
`;
    const doc = generateFromString(yaml);
    const json = JSON.stringify(doc);
    const reparsed = JSON.parse(json);
    expect(reparsed.type).toBe('excalidraw');
    expect(reparsed.elements.length).toBeGreaterThan(0);
  });

  it('produces orthogonal arrow paths with 3+ points for branching edges', () => {
    const yaml = `
nodes:
  decision:
    label: "Check?"
    type: diamond
  yes_path:
    label: "Yes"
  no_path:
    label: "No"
edges:
  - from: decision
    to: yes_path
  - from: decision
    to: no_path
`;
    const doc = generateFromString(yaml);
    const arrows = doc.elements.filter(e => e.type === 'arrow');
    expect(arrows.length).toBe(2);

    // At least one arrow should have orthogonal routing (3+ points)
    const hasOrtho = arrows.some(a => a.points.length >= 3);
    expect(hasOrtho).toBe(true);

    // All points in each arrow should form right angles (orthogonal segments)
    for (const arrow of arrows) {
      for (let i = 0; i < arrow.points.length - 1; i++) {
        const [x1, y1] = arrow.points[i];
        const [x2, y2] = arrow.points[i + 1];
        const isHorizontal = Math.abs(y2 - y1) < 1;
        const isVertical = Math.abs(x2 - x1) < 1;
        expect(isHorizontal || isVertical).toBe(true);
      }
    }
  });

  it('generates description text elements next to nodes', () => {
    const yaml = `
nodes:
  a:
    label: "Process"
    description: "Does important stuff"
    descriptionPosition: right
`;
    const doc = generateFromString(yaml);
    const textElements = doc.elements.filter(e => e.type === 'text');
    const descText = textElements.find(t => t.text === 'Does important stuff');
    expect(descText).toBeDefined();
    // Description should be positioned to the right of the node
    const nodeA = doc.elements.find(e => e.id === 'a');
    expect(descText.x).toBeGreaterThan(nodeA.x);
  });

  it('generates annotations with near reference at correct position', () => {
    const yaml = `
nodes:
  a:
    label: "Node A"
annotations:
  - text: "Section 1"
    near: a
    anchor: above
    style:
      fontSize: 28
      stroke: "#1971c2"
`;
    const doc = generateFromString(yaml);
    const annText = doc.elements.find(e => e.type === 'text' && e.text === 'Section 1');
    expect(annText).toBeDefined();
    expect(annText.fontSize).toBe(28);
    expect(annText.strokeColor).toBe('#1971c2');
    // Annotation should be above the node
    const nodeA = doc.elements.find(e => e.id === 'a');
    expect(annText.y).toBeLessThan(nodeA.y);
  });

  it('renders title as text element above the diagram', () => {
    const yaml = `
title: "My Diagram"
nodes:
  a:
    label: "Node A"
  b:
    label: "Node B"
edges:
  - from: a
    to: b
`;
    const doc = generateFromString(yaml);
    const titleEl = doc.elements.find(e => e.type === 'text' && e.text === 'My Diagram');
    expect(titleEl).toBeDefined();
    expect(titleEl.fontSize).toBe(28);
    // Title should be above the topmost node
    const nodeYs = doc.elements.filter(e => e.type === 'rectangle').map(e => e.y);
    expect(titleEl.y).toBeLessThan(Math.min(...nodeYs));
  });

  it('renders subtitle below title', () => {
    const yaml = `
title: "Main"
subtitle: "Sub"
nodes:
  a:
    label: "A"
`;
    const doc = generateFromString(yaml);
    const titleEl = doc.elements.find(e => e.type === 'text' && e.text === 'Main');
    const subtitleEl = doc.elements.find(e => e.type === 'text' && e.text === 'Sub');
    expect(titleEl).toBeDefined();
    expect(subtitleEl).toBeDefined();
    expect(subtitleEl.fontSize).toBe(16);
    expect(subtitleEl.y).toBeGreaterThan(titleEl.y);
  });

  it('respects per-node fontSize via style', () => {
    const yaml = `
nodes:
  a:
    label: "Big Node"
    style:
      fontSize: 32
`;
    const doc = generateFromString(yaml);
    const boundText = doc.elements.find(e => e.type === 'text' && e.containerId === 'a');
    expect(boundText.fontSize).toBe(32);
  });
});

describe('nextVersionPath', () => {
  it('returns the original path if file does not exist', () => {
    const path = join(tmpdir(), `nonexistent-${Date.now()}.excalidraw`);
    expect(nextVersionPath(path)).toBe(path);
  });

  it('returns .v2 when the original file exists', () => {
    const path = join(tmpdir(), `version-test-${Date.now()}.excalidraw`);
    writeFileSync(path, '{}', 'utf-8');
    try {
      const result = nextVersionPath(path);
      expect(result).toContain('.v2.excalidraw');
      expect(result).not.toContain('.v2.v2');
    } finally {
      unlinkSync(path);
    }
  });

  it('increments past existing versions', () => {
    const base = join(tmpdir(), `version-multi-${Date.now()}`);
    const f1 = `${base}.excalidraw`;
    const f2 = `${base}.v2.excalidraw`;
    const f3 = `${base}.v3.excalidraw`;
    writeFileSync(f1, '{}', 'utf-8');
    writeFileSync(f2, '{}', 'utf-8');
    writeFileSync(f3, '{}', 'utf-8');
    try {
      const result = nextVersionPath(f1);
      expect(result).toBe(`${base}.v4.excalidraw`);
    } finally {
      for (const f of [f1, f2, f3]) if (existsSync(f)) unlinkSync(f);
    }
  });

  it('handles .excalidraw.md extension', () => {
    const path = join(tmpdir(), `md-version-${Date.now()}.excalidraw.md`);
    writeFileSync(path, '{}', 'utf-8');
    try {
      const result = nextVersionPath(path);
      expect(result).toContain('.v2.excalidraw.md');
    } finally {
      unlinkSync(path);
    }
  });

  it('increments from an already-versioned path', () => {
    const base = join(tmpdir(), `already-v-${Date.now()}`);
    const f2 = `${base}.v2.excalidraw`;
    writeFileSync(f2, '{}', 'utf-8');
    try {
      const result = nextVersionPath(f2);
      expect(result).toBe(`${base}.v3.excalidraw`);
    } finally {
      unlinkSync(f2);
    }
  });
});
