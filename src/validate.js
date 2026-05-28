/**
 * Output validation for generated excalidraw documents.
 * Checks structural integrity, layout quality, and binding consistency.
 */

/**
 * @typedef {Object} ValidationIssue
 * @property {'error'|'warning'} severity
 * @property {string} rule - Rule identifier
 * @property {string} message - Human-readable description
 * @property {string} [elementId] - Related element ID
 */

/**
 * Validate an excalidraw document and return a list of issues.
 * @param {Object} doc - Full excalidraw document
 * @returns {ValidationIssue[]}
 */
export function validateDocument(doc) {
  const issues = [];

  issues.push(...checkDocumentStructure(doc));

  const elements = Array.isArray(doc.elements) ? doc.elements : [];
  if (elements.length === 0) return issues;

  issues.push(...checkCoordinates(elements));
  issues.push(...checkOrthogonalArrows(elements));
  issues.push(...checkBindingConsistency(elements));
  issues.push(...checkArrowPointCount(elements));
  issues.push(...checkArrowTextOverlaps(elements));
  issues.push(...checkElementOverlaps(elements));

  return issues;
}

/**
 * No NaN or Infinity coordinates.
 */
function checkCoordinates(elements) {
  const issues = [];
  for (const el of elements) {
    for (const prop of ['x', 'y', 'width', 'height']) {
      const val = el[prop];
      if (typeof val === 'number' && (!isFinite(val) || isNaN(val))) {
        issues.push({
          severity: 'error',
          rule: 'valid-coordinates',
          message: `Element "${el.id}" has invalid ${prop}: ${val}`,
          elementId: el.id,
        });
      }
    }
    if (el.type === 'arrow' && Array.isArray(el.points)) {
      for (let i = 0; i < el.points.length; i++) {
        const [px, py] = el.points[i];
        if (!isFinite(px) || !isFinite(py) || isNaN(px) || isNaN(py)) {
          issues.push({
            severity: 'error',
            rule: 'valid-coordinates',
            message: `Arrow "${el.id}" point[${i}] has invalid coordinates: [${px}, ${py}]`,
            elementId: el.id,
          });
        }
      }
    }
  }
  return issues;
}

/**
 * All arrow segments should be orthogonal (horizontal or vertical).
 */
function checkOrthogonalArrows(elements) {
  const issues = [];
  for (const el of elements) {
    if (el.type !== 'arrow' || !Array.isArray(el.points)) continue;
    const pts = el.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = Math.abs(pts[i + 1][0] - pts[i][0]);
      const dy = Math.abs(pts[i + 1][1] - pts[i][1]);
      if (dx > 1 && dy > 1) {
        issues.push({
          severity: 'warning',
          rule: 'orthogonal-arrows',
          message: `Arrow "${el.id}" segment ${i}-${i + 1} is diagonal (dx=${dx.toFixed(1)}, dy=${dy.toFixed(1)})`,
          elementId: el.id,
        });
      }
    }
  }
  return issues;
}

/**
 * All binding references should point to valid elements, and be bidirectional.
 */
function checkBindingConsistency(elements) {
  const issues = [];
  const elementIds = new Set(elements.map(e => e.id));

  for (const el of elements) {
    // Check arrow bindings point to real elements
    if (el.type === 'arrow') {
      for (const bindingKey of ['startBinding', 'endBinding']) {
        const binding = el[bindingKey];
        if (binding && binding.elementId && !elementIds.has(binding.elementId)) {
          issues.push({
            severity: 'error',
            rule: 'binding-target-exists',
            message: `Arrow "${el.id}" ${bindingKey} references missing element "${binding.elementId}"`,
            elementId: el.id,
          });
        }
      }
    }

    // Check containerId references
    if (el.containerId && !elementIds.has(el.containerId)) {
      issues.push({
        severity: 'error',
        rule: 'container-exists',
        message: `Element "${el.id}" containerId references missing element "${el.containerId}"`,
        elementId: el.id,
      });
    }

    // Check boundElements references
    if (Array.isArray(el.boundElements)) {
      for (const ref of el.boundElements) {
        if (ref.id && !elementIds.has(ref.id)) {
          issues.push({
            severity: 'error',
            rule: 'bound-element-exists',
            message: `Element "${el.id}" boundElements references missing element "${ref.id}"`,
            elementId: el.id,
          });
        }
      }
    }
  }

  // Check bidirectional consistency: if arrow binds to shape, shape should list arrow
  const arrows = elements.filter(e => e.type === 'arrow');
  for (const arrow of arrows) {
    for (const bindingKey of ['startBinding', 'endBinding']) {
      const binding = arrow[bindingKey];
      if (!binding || !binding.elementId) continue;
      const target = elements.find(e => e.id === binding.elementId);
      if (!target) continue;
      const refs = target.boundElements || [];
      const hasBackRef = refs.some(r => r.id === arrow.id);
      if (!hasBackRef) {
        issues.push({
          severity: 'error',
          rule: 'binding-bidirectional',
          message: `Arrow "${arrow.id}" binds to "${binding.elementId}" via ${bindingKey}, but target doesn't reference arrow back`,
          elementId: arrow.id,
        });
      }
    }
  }

  return issues;
}

/**
 * Arrow point counts should be reasonable (not runaway routing).
 */
function checkArrowPointCount(elements) {
  const MAX_POINTS = 20;
  const issues = [];
  for (const el of elements) {
    if (el.type !== 'arrow' || !Array.isArray(el.points)) continue;
    if (el.points.length > MAX_POINTS) {
      issues.push({
        severity: 'warning',
        rule: 'arrow-point-count',
        message: `Arrow "${el.id}" has ${el.points.length} points (max recommended: ${MAX_POINTS}), possible routing issue`,
        elementId: el.id,
      });
    }
  }
  return issues;
}

/**
 * Check if arrow segments cross through text element bounding boxes.
 * Skips text that is the arrow's own label (containerId === arrow.id)
 * and text bound inside the arrow's start/end shapes.
 */
function checkArrowTextOverlaps(elements) {
  const issues = [];
  const PAD = 4; // small padding around text for near-misses

  const arrows = elements.filter(e => e.type === 'arrow' && Array.isArray(e.points));
  const texts = elements.filter(e => e.type === 'text');

  for (const arrow of arrows) {
    // Collect IDs to skip: arrow's own label + text inside connected shapes
    const skipTextIds = new Set();
    // Arrow's own bound label
    if (Array.isArray(arrow.boundElements)) {
      for (const ref of arrow.boundElements) {
        if (ref.type === 'text') skipTextIds.add(ref.id);
      }
    }
    // Text bound inside the start/end shapes (the node labels)
    const connectedShapeIds = new Set();
    if (arrow.startBinding?.elementId) connectedShapeIds.add(arrow.startBinding.elementId);
    if (arrow.endBinding?.elementId) connectedShapeIds.add(arrow.endBinding.elementId);
    for (const t of texts) {
      if (t.containerId && connectedShapeIds.has(t.containerId)) {
        skipTextIds.add(t.id);
      }
    }

    // Convert arrow points to absolute coordinates
    const absPoints = arrow.points.map(p => [arrow.x + p[0], arrow.y + p[1]]);

    for (const text of texts) {
      if (skipTextIds.has(text.id)) continue;
      if (text.containerId) continue; // bound text inside a shape — the shape check handles it

      const tx = (text.x ?? 0) - PAD;
      const ty = (text.y ?? 0) - PAD;
      const tw = (text.width ?? 0) + PAD * 2;
      const th = (text.height ?? 0) + PAD * 2;
      if (tw <= 0 || th <= 0) continue;

      const rect = { left: tx, right: tx + tw, top: ty, bottom: ty + th };

      for (let i = 0; i < absPoints.length - 1; i++) {
        if (segmentIntersectsRect(absPoints[i], absPoints[i + 1], rect)) {
          const textLabel = (text.text || text.id || '').slice(0, 30);
          issues.push({
            severity: 'warning',
            rule: 'arrow-text-overlap',
            message: `Arrow "${arrow.id}" segment ${i}-${i + 1} crosses text "${textLabel}" (${text.id})`,
            elementId: arrow.id,
          });
          break; // one warning per arrow-text pair is enough
        }
      }
    }
  }

  return issues;
}

/**
 * Test if a line segment (p1 -> p2) intersects an axis-aligned rectangle.
 */
function segmentIntersectsRect(p1, p2, rect) {
  const [x1, y1] = p1;
  const [x2, y2] = p2;

  // Bounding box rejection
  if (Math.max(x1, x2) < rect.left || Math.min(x1, x2) > rect.right) return false;
  if (Math.max(y1, y2) < rect.top || Math.min(y1, y2) > rect.bottom) return false;

  // Either endpoint inside rect
  if (x1 >= rect.left && x1 <= rect.right && y1 >= rect.top && y1 <= rect.bottom) return true;
  if (x2 >= rect.left && x2 <= rect.right && y2 >= rect.top && y2 <= rect.bottom) return true;

  // Segment vs each rect edge
  const edges = [
    [rect.left, rect.top, rect.right, rect.top],
    [rect.right, rect.top, rect.right, rect.bottom],
    [rect.right, rect.bottom, rect.left, rect.bottom],
    [rect.left, rect.bottom, rect.left, rect.top],
  ];
  for (const [x3, y3, x4, y4] of edges) {
    if (segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4)) return true;
  }
  return false;
}

function segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3);
  if (Math.abs(d) < 1e-10) return false;
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d;
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}

/**
 * Check for overlapping non-container elements (excluding arrows and bound text).
 */
function checkElementOverlaps(elements) {
  const issues = [];

  // Collect bounding boxes of standalone visible elements
  const boxes = [];
  for (const el of elements) {
    if (el.containerId) continue;  // bound text inside containers — expected overlap
    if (el.type === 'arrow') continue;  // arrows span large areas by nature
    const x = el.x ?? 0;
    const y = el.y ?? 0;
    const w = el.width ?? 0;
    const h = el.height ?? 0;
    if (w === 0 || h === 0) continue;
    boxes.push({ id: el.id, type: el.type, x1: x, y1: y, x2: x + w, y2: y + h });
  }

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1) {
        // Compute overlap area as % of smaller element
        const overlapW = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
        const overlapH = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
        const overlapArea = overlapW * overlapH;
        const smallerArea = Math.min((a.x2 - a.x1) * (a.y2 - a.y1), (b.x2 - b.x1) * (b.y2 - b.y1));
        const overlapPct = smallerArea > 0 ? (overlapArea / smallerArea) * 100 : 0;

        // Only warn if overlap is significant (>10% of smaller element)
        if (overlapPct > 10) {
          issues.push({
            severity: 'warning',
            rule: 'element-overlap',
            message: `"${a.id}" (${a.type}) overlaps "${b.id}" (${b.type}) by ${overlapPct.toFixed(0)}%`,
            elementId: a.id,
          });
        }
      }
    }
  }

  return issues;
}

/**
 * Check top-level document structure.
 */
function checkDocumentStructure(doc) {
  const issues = [];
  if (doc.type !== 'excalidraw') {
    issues.push({ severity: 'error', rule: 'doc-type', message: `Document type should be "excalidraw", got "${doc.type}"` });
  }
  if (doc.version !== 2) {
    issues.push({ severity: 'error', rule: 'doc-version', message: `Document version should be 2, got ${doc.version}` });
  }
  if (!doc.appState) {
    issues.push({ severity: 'error', rule: 'doc-appstate', message: 'Document missing appState' });
  }
  if (!Array.isArray(doc.elements)) {
    issues.push({ severity: 'error', rule: 'doc-elements', message: 'Document elements must be an array' });
  }
  return issues;
}

/**
 * Format validation issues for console output.
 */
export function formatIssues(issues) {
  if (issues.length === 0) return 'Validation passed: no issues found.';

  const errors = issues.filter(i => i.severity === 'error');
  const warnings = issues.filter(i => i.severity === 'warning');
  const lines = [];

  for (const issue of issues) {
    const icon = issue.severity === 'error' ? 'ERROR' : 'WARN';
    const elRef = issue.elementId ? ` [${issue.elementId}]` : '';
    lines.push(`  ${icon} (${issue.rule})${elRef}: ${issue.message}`);
  }

  lines.push('');
  lines.push(`${errors.length} error(s), ${warnings.length} warning(s)`);
  return lines.join('\n');
}
