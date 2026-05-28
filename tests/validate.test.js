import { describe, it, expect } from 'vitest';
import { validateDocument, formatIssues } from '../src/validate.js';
import { generateFromString } from '../src/index.js';
import { createDocument } from '../src/document.js';

describe('validateDocument', () => {
  it('returns no issues for a valid simple diagram', () => {
    const doc = generateFromString(`
nodes:
  a:
    label: "A"
  b:
    label: "B"
edges:
  - from: a
    to: b
`);
    const issues = validateDocument(doc);
    const errors = issues.filter(i => i.severity === 'error');
    expect(errors).toHaveLength(0);
  });

  it('returns no issues for a complex diagram with branching', () => {
    const doc = generateFromString(`
title: "Test"
nodes:
  start:
    label: "Start"
    type: ellipse
  check:
    label: "OK?"
    type: diamond
  yes:
    label: "Yes"
  no:
    label: "No"
  end:
    label: "End"
    type: ellipse
edges:
  - from: start
    to: check
  - from: check
    to: yes
  - from: check
    to: no
  - from: yes
    to: end
  - from: no
    to: end
`);
    const issues = validateDocument(doc);
    const errors = issues.filter(i => i.severity === 'error');
    expect(errors).toHaveLength(0);
  });

  it('detects NaN coordinates', () => {
    const doc = createDocument([
      { id: 'bad', type: 'rectangle', x: NaN, y: 100, width: 50, height: 50, boundElements: [] },
    ]);
    const issues = validateDocument(doc);
    const coordIssues = issues.filter(i => i.rule === 'valid-coordinates');
    expect(coordIssues.length).toBeGreaterThan(0);
    expect(coordIssues[0].severity).toBe('error');
  });

  it('detects Infinity coordinates', () => {
    const doc = createDocument([
      { id: 'bad', type: 'rectangle', x: 0, y: Infinity, width: 50, height: 50, boundElements: [] },
    ]);
    const issues = validateDocument(doc);
    const coordIssues = issues.filter(i => i.rule === 'valid-coordinates');
    expect(coordIssues.length).toBeGreaterThan(0);
  });

  it('detects diagonal arrow segments', () => {
    const doc = createDocument([
      {
        id: 'arr1', type: 'arrow', x: 0, y: 0, width: 100, height: 100,
        points: [[0, 0], [50, 50], [100, 100]],
        boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const orthoIssues = issues.filter(i => i.rule === 'orthogonal-arrows');
    expect(orthoIssues.length).toBeGreaterThan(0);
    expect(orthoIssues[0].severity).toBe('warning');
  });

  it('passes orthogonal arrows', () => {
    const doc = createDocument([
      {
        id: 'arr1', type: 'arrow', x: 0, y: 0, width: 100, height: 100,
        points: [[0, 0], [0, 50], [100, 50], [100, 100]],
        boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const orthoIssues = issues.filter(i => i.rule === 'orthogonal-arrows');
    expect(orthoIssues).toHaveLength(0);
  });

  it('detects broken binding references', () => {
    const doc = createDocument([
      {
        id: 'arr1', type: 'arrow', x: 0, y: 0, width: 100, height: 0,
        points: [[0, 0], [100, 0]],
        startBinding: { elementId: 'ghost', mode: 'orbit', fixedPoint: [0.5, 0.5] },
        endBinding: null,
        boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const bindIssues = issues.filter(i => i.rule === 'binding-target-exists');
    expect(bindIssues.length).toBeGreaterThan(0);
    expect(bindIssues[0].severity).toBe('error');
  });

  it('detects missing bidirectional binding', () => {
    const doc = createDocument([
      {
        id: 'rect1', type: 'rectangle', x: 0, y: 0, width: 100, height: 50,
        boundElements: [],  // missing back-reference to arr1
      },
      {
        id: 'arr1', type: 'arrow', x: 100, y: 25, width: 100, height: 0,
        points: [[0, 0], [100, 0]],
        startBinding: { elementId: 'rect1', mode: 'orbit', fixedPoint: [1, 0.5] },
        endBinding: null,
        boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const biIssues = issues.filter(i => i.rule === 'binding-bidirectional');
    expect(biIssues.length).toBeGreaterThan(0);
  });

  it('detects excessive arrow point counts', () => {
    const manyPoints = Array.from({ length: 25 }, (_, i) => [i % 2 === 0 ? 0 : 100, i * 10]);
    const doc = createDocument([
      {
        id: 'arr1', type: 'arrow', x: 0, y: 0, width: 100, height: 240,
        points: manyPoints,
        boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const countIssues = issues.filter(i => i.rule === 'arrow-point-count');
    expect(countIssues.length).toBeGreaterThan(0);
    expect(countIssues[0].severity).toBe('warning');
  });

  it('detects arrow segments crossing standalone text', () => {
    const doc = createDocument([
      // A text element sitting at (50, 40)
      {
        id: 'txt1', type: 'text', x: 40, y: 35, width: 80, height: 20,
        text: 'Description', containerId: null, boundElements: [],
      },
      // An arrow whose vertical segment passes right through the text
      {
        id: 'arr1', type: 'arrow', x: 60, y: 0, width: 0, height: 100,
        points: [[0, 0], [0, 100]],
        startBinding: null, endBinding: null, boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const textOverlaps = issues.filter(i => i.rule === 'arrow-text-overlap');
    expect(textOverlaps.length).toBeGreaterThan(0);
    expect(textOverlaps[0].severity).toBe('warning');
    expect(textOverlaps[0].message).toContain('Description');
  });

  it('does not flag arrow crossing its own label text', () => {
    const doc = createDocument([
      // Arrow label text bound to the arrow
      {
        id: 'lbl1', type: 'text', x: 40, y: 20, width: 30, height: 15,
        text: 'Yes', containerId: 'arr1', boundElements: [],
      },
      {
        id: 'arr1', type: 'arrow', x: 50, y: 0, width: 0, height: 50,
        points: [[0, 0], [0, 50]],
        startBinding: null, endBinding: null,
        boundElements: [{ id: 'lbl1', type: 'text' }],
      },
    ]);
    const issues = validateDocument(doc);
    const textOverlaps = issues.filter(i => i.rule === 'arrow-text-overlap');
    expect(textOverlaps).toHaveLength(0);
  });

  it('does not flag arrow crossing text inside its connected shapes', () => {
    const doc = createDocument([
      // A rectangle node with bound text label
      {
        id: 'rect1', type: 'rectangle', x: 30, y: 0, width: 100, height: 50,
        boundElements: [{ id: 'rtxt1', type: 'text' }, { id: 'arr1', type: 'arrow' }],
      },
      {
        id: 'rtxt1', type: 'text', x: 50, y: 10, width: 60, height: 20,
        text: 'Node Label', containerId: 'rect1', boundElements: [],
      },
      // Arrow that starts from rect1 and passes through its text area
      {
        id: 'arr1', type: 'arrow', x: 80, y: 50, width: 0, height: 100,
        points: [[0, 0], [0, 100]],
        startBinding: { elementId: 'rect1', mode: 'orbit', fixedPoint: [0.5, 1] },
        endBinding: null,
        boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const textOverlaps = issues.filter(i => i.rule === 'arrow-text-overlap');
    expect(textOverlaps).toHaveLength(0);
  });

  it('flags arrow crossing a standalone description text', () => {
    const doc = createDocument([
      // Standalone description text (not bound to any container)
      {
        id: 'desc1', type: 'text', x: 55, y: 60, width: 120, height: 40,
        text: '- Step details\n- More info', containerId: null, boundElements: [],
      },
      // Arrow segment that crosses horizontally through the description
      {
        id: 'arr1', type: 'arrow', x: 0, y: 75, width: 200, height: 0,
        points: [[0, 0], [200, 0]],
        startBinding: null, endBinding: null, boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const textOverlaps = issues.filter(i => i.rule === 'arrow-text-overlap');
    expect(textOverlaps.length).toBeGreaterThan(0);
  });

  it('does not flag arrow that misses text entirely', () => {
    const doc = createDocument([
      {
        id: 'txt1', type: 'text', x: 200, y: 200, width: 80, height: 20,
        text: 'Far away', containerId: null, boundElements: [],
      },
      {
        id: 'arr1', type: 'arrow', x: 0, y: 0, width: 0, height: 50,
        points: [[0, 0], [0, 50]],
        startBinding: null, endBinding: null, boundElements: [],
      },
    ]);
    const issues = validateDocument(doc);
    const textOverlaps = issues.filter(i => i.rule === 'arrow-text-overlap');
    expect(textOverlaps).toHaveLength(0);
  });

  it('detects significant element overlaps', () => {
    const doc = createDocument([
      { id: 'r1', type: 'rectangle', x: 0, y: 0, width: 100, height: 50, boundElements: [] },
      { id: 'r2', type: 'rectangle', x: 10, y: 10, width: 100, height: 50, boundElements: [] },
    ]);
    const issues = validateDocument(doc);
    const overlapIssues = issues.filter(i => i.rule === 'element-overlap');
    expect(overlapIssues.length).toBeGreaterThan(0);
  });

  it('ignores minor element overlaps under 10%', () => {
    const doc = createDocument([
      { id: 'r1', type: 'rectangle', x: 0, y: 0, width: 100, height: 50, boundElements: [] },
      { id: 'r2', type: 'rectangle', x: 98, y: 0, width: 100, height: 50, boundElements: [] },
    ]);
    const issues = validateDocument(doc);
    const overlapIssues = issues.filter(i => i.rule === 'element-overlap');
    expect(overlapIssues).toHaveLength(0);
  });

  it('validates document structure', () => {
    const badDoc = { type: 'wrong', version: 1, elements: 'not-array' };
    const issues = validateDocument(badDoc);
    expect(issues.some(i => i.rule === 'doc-type')).toBe(true);
    expect(issues.some(i => i.rule === 'doc-version')).toBe(true);
    expect(issues.some(i => i.rule === 'doc-elements')).toBe(true);
    expect(issues.some(i => i.rule === 'doc-appstate')).toBe(true);
  });
});

describe('formatIssues', () => {
  it('reports clean output for no issues', () => {
    expect(formatIssues([])).toContain('no issues');
  });

  it('formats errors and warnings with counts', () => {
    const issues = [
      { severity: 'error', rule: 'test', message: 'bad thing', elementId: 'el1' },
      { severity: 'warning', rule: 'test2', message: 'meh thing' },
    ];
    const output = formatIssues(issues);
    expect(output).toContain('ERROR');
    expect(output).toContain('WARN');
    expect(output).toContain('1 error(s), 1 warning(s)');
  });
});

describe('validation integrated into generate pipeline', () => {
  it('attaches _validation to generated documents', () => {
    const doc = generateFromString(`
nodes:
  a:
    label: "A"
`);
    expect(doc._validation).toBeDefined();
    expect(Array.isArray(doc._validation)).toBe(true);
  });

  it('produces zero errors for the SDLC example', () => {
    const doc = generateFromString(`
title: "SDLC"
nodes:
  plan:
    label: "Plan"
  build:
    label: "Build"
  test:
    label: "Test"
  deploy:
    label: "Deploy"
edges:
  - from: plan
    to: build
  - from: build
    to: test
  - from: test
    to: deploy
`);
    const errors = doc._validation.filter(i => i.severity === 'error');
    expect(errors).toHaveLength(0);
  });
});
