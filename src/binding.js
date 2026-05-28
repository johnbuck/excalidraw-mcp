/**
 * Bidirectional binding resolution pass.
 * After all elements are created, this ensures arrows and their target shapes
 * have consistent cross-references.
 */

/**
 * Resolve all bindings in an elements array.
 * Mutates elements in place for efficiency.
 */
export function resolveBindings(elements) {
  const elementMap = new Map();
  for (const el of elements) {
    elementMap.set(el.id, el);
  }

  for (const el of elements) {
    if (el.type !== 'arrow') continue;

    // Process startBinding
    if (el.startBinding) {
      const target = elementMap.get(el.startBinding.elementId);
      if (target) {
        addBoundElement(target, el.id, 'arrow');
      }
    }

    // Process endBinding
    if (el.endBinding) {
      const target = elementMap.get(el.endBinding.elementId);
      if (target) {
        addBoundElement(target, el.id, 'arrow');
      }
    }
  }

  return elements;
}

/**
 * Add a bound element reference if not already present.
 */
function addBoundElement(target, id, type) {
  if (!target.boundElements) {
    target.boundElements = [];
  }
  const exists = target.boundElements.some(b => b.id === id && b.type === type);
  if (!exists) {
    target.boundElements.push({ id, type });
  }
}

/**
 * Compute fixedPoint for a binding given the connection point and target element.
 * fixedPoint is normalized [0-1, 0-1] relative to the target element's bounding box.
 */
export function computeFixedPoint(connectionX, connectionY, targetEl) {
  const normX = (connectionX - targetEl.x) / targetEl.width;
  const normY = (connectionY - targetEl.y) / targetEl.height;
  return [
    Math.max(0, Math.min(1, normX)),
    Math.max(0, Math.min(1, normY)),
  ];
}
