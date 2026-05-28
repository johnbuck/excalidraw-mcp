import { describe, it, expect } from 'vitest';
import { parseString } from '../src/parser.js';

describe('parser', () => {
  it('parses minimal YAML input', () => {
    const input = `
nodes:
  a:
    label: "Node A"
  b:
    label: "Node B"
edges:
  - from: a
    to: b
`;
    const result = parseString(input);
    expect(result.nodes.a.label).toBe('Node A');
    expect(result.nodes.b.label).toBe('Node B');
    expect(result.edges).toHaveLength(1);
    expect(result.layout.direction).toBe('TB');
  });

  it('normalizes string nodes', () => {
    const input = `
nodes:
  a: "Simple Node"
`;
    const result = parseString(input);
    expect(result.nodes.a.label).toBe('Simple Node');
    expect(result.nodes.a.type).toBe('rectangle');
  });

  it('validates node types', () => {
    const input = `
nodes:
  a:
    label: "Bad"
    type: hexagon
`;
    expect(() => parseString(input)).toThrow(/Invalid node type/);
  });

  it('validates edge references', () => {
    const input = `
nodes:
  a:
    label: "A"
edges:
  - from: a
    to: nonexistent
`;
    expect(() => parseString(input)).toThrow(/unknown node/);
  });

  it('validates layout direction', () => {
    const input = `
layout:
  direction: XY
nodes:
  a:
    label: "A"
`;
    expect(() => parseString(input)).toThrow(/Invalid layout direction/);
  });

  it('parses groups', () => {
    const input = `
nodes:
  a:
    label: "A"
  b:
    label: "B"
groups:
  g1:
    label: "Group 1"
    nodes: [a, b]
`;
    const result = parseString(input);
    expect(result.groups.g1.label).toBe('Group 1');
    expect(result.groups.g1.nodes).toEqual(['a', 'b']);
  });

  it('parses JSON format', () => {
    const input = JSON.stringify({
      nodes: { a: { label: 'A' } },
    });
    const result = parseString(input, 'json');
    expect(result.nodes.a.label).toBe('A');
  });

  it('parses node description and descriptionPosition', () => {
    const input = `
nodes:
  a:
    label: "Node A"
    description: "Detailed info"
    descriptionPosition: below
`;
    const result = parseString(input);
    expect(result.nodes.a.description).toBe('Detailed info');
    expect(result.nodes.a.descriptionPosition).toBe('below');
  });

  it('defaults descriptionPosition to right', () => {
    const input = `
nodes:
  a:
    label: "Node A"
    description: "Info"
`;
    const result = parseString(input);
    expect(result.nodes.a.descriptionPosition).toBe('right');
  });

  it('validates descriptionPosition', () => {
    const input = `
nodes:
  a:
    label: "Node A"
    descriptionPosition: diagonal
`;
    expect(() => parseString(input)).toThrow(/Invalid descriptionPosition/);
  });

  it('parses annotations with near reference', () => {
    const input = `
nodes:
  a:
    label: "Node A"
annotations:
  - text: "Section Header"
    near: a
    anchor: above
    offset: {x: 0, y: -10}
    style:
      fontSize: 28
      stroke: "#1971c2"
`;
    const result = parseString(input);
    expect(result.annotations).toHaveLength(1);
    expect(result.annotations[0].text).toBe('Section Header');
    expect(result.annotations[0].near).toBe('a');
    expect(result.annotations[0].anchor).toBe('above');
    expect(result.annotations[0].style.fontSize).toBe(28);
  });

  it('parses annotations with absolute position', () => {
    const input = `
nodes:
  a:
    label: "Node A"
annotations:
  - text: "Title"
    position: {x: 100, y: 50}
`;
    const result = parseString(input);
    expect(result.annotations[0].position).toEqual({ x: 100, y: 50 });
  });

  it('parses object-keyed annotations', () => {
    const input = `
nodes:
  a:
    label: "A"
annotations:
  header:
    text: "Header"
    near: a
    anchor: above
`;
    const result = parseString(input);
    expect(result.annotations).toHaveLength(1);
    expect(result.annotations[0].id).toBe('header');
    expect(result.annotations[0].text).toBe('Header');
  });

  it('validates annotation near references', () => {
    const input = `
nodes:
  a:
    label: "A"
annotations:
  - text: "Bad"
    near: nonexistent
`;
    expect(() => parseString(input)).toThrow(/unknown node/);
  });

  it('requires annotation text', () => {
    const input = `
nodes:
  a:
    label: "A"
annotations:
  - near: a
`;
    expect(() => parseString(input)).toThrow(/text/);
  });

  it('validates annotation anchor values', () => {
    const input = `
nodes:
  a:
    label: "A"
annotations:
  - text: "Bad"
    near: a
    anchor: diagonal
`;
    expect(() => parseString(input)).toThrow(/Invalid annotation anchor/);
  });

  it('validates strokeStyle on nodes', () => {
    const input = `
nodes:
  a:
    label: "A"
    style:
      strokeStyle: zigzag
`;
    expect(() => parseString(input)).toThrow(/Invalid strokeStyle/);
  });

  it('accepts valid strokeStyle on nodes', () => {
    const input = `
nodes:
  a:
    label: "A"
    style:
      strokeStyle: dashed
`;
    const result = parseString(input);
    expect(result.nodes.a.style.strokeStyle).toBe('dashed');
  });

  it('validates strokeStyle on edges', () => {
    const input = `
nodes:
  a:
    label: "A"
  b:
    label: "B"
edges:
  - from: a
    to: b
    style:
      strokeStyle: zigzag
`;
    expect(() => parseString(input)).toThrow(/Invalid strokeStyle/);
  });

  it('parses subtitle', () => {
    const input = `
title: "Main Title"
subtitle: "A subtitle"
nodes:
  a:
    label: "A"
`;
    const result = parseString(input);
    expect(result.subtitle).toBe('A subtitle');
  });
});
