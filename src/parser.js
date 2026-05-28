/**
 * YAML/JSON input parsing and validation.
 */

import yaml from 'js-yaml';
import { readFileSync } from 'fs';
import { extname } from 'path';

/**
 * Parse input file (YAML or JSON) and validate structure.
 */
export function parseInput(filePath) {
  const content = readFileSync(filePath, 'utf-8');
  const ext = extname(filePath).toLowerCase();

  let data;
  if (ext === '.json') {
    data = JSON.parse(content);
  } else {
    data = yaml.load(content);
  }

  return validate(data);
}

/**
 * Parse from string content directly.
 */
export function parseString(content, format = 'yaml') {
  let data;
  if (format === 'json') {
    data = JSON.parse(content);
  } else {
    data = yaml.load(content);
  }
  return validate(data);
}

/**
 * Validate and normalize parsed input.
 */
function validate(data) {
  if (!data || typeof data !== 'object') {
    throw new Error('Input must be a YAML/JSON object');
  }

  if (!data.nodes || typeof data.nodes !== 'object') {
    throw new Error('Input must contain a "nodes" object');
  }

  // Normalize nodes
  const nodes = {};
  for (const [id, node] of Object.entries(data.nodes)) {
    if (typeof node === 'string') {
      nodes[id] = { label: node, type: 'rectangle', style: {}, description: null, descriptionPosition: 'right' };
    } else {
      const validStrokeStyles = ['solid', 'dashed', 'dotted'];
      if (node.style?.strokeStyle && !validStrokeStyles.includes(node.style.strokeStyle)) {
        throw new Error(`Invalid strokeStyle "${node.style.strokeStyle}" for node "${id}". Must be one of: ${validStrokeStyles.join(', ')}`);
      }
      const validFillStyles = ['solid', 'hachure', 'cross-hatch'];
      if (node.style?.fillStyle && !validFillStyles.includes(node.style.fillStyle)) {
        throw new Error(`Invalid fillStyle "${node.style.fillStyle}" for node "${id}". Must be one of: ${validFillStyles.join(', ')}`);
      }
      if (node.style?.roughness != null && ![0, 1, 2].includes(node.style.roughness)) {
        throw new Error(`Invalid roughness "${node.style.roughness}" for node "${id}". Must be 0 (architect), 1 (artist), or 2 (cartoonist)`);
      }
      if (node.style?.opacity != null && (node.style.opacity < 0 || node.style.opacity > 100)) {
        throw new Error(`Invalid opacity "${node.style.opacity}" for node "${id}". Must be 0-100`);
      }
      const validRoundness = ['sharp', 'round'];
      if (node.style?.roundness && !validRoundness.includes(node.style.roundness)) {
        throw new Error(`Invalid roundness "${node.style.roundness}" for node "${id}". Must be one of: ${validRoundness.join(', ')}`);
      }
      if (node.style?.fontFamily != null && ![1, 2, 3, 4, 5].includes(node.style.fontFamily)) {
        throw new Error(`Invalid fontFamily "${node.style.fontFamily}" for node "${id}". Must be 1 (Virgil), 2 (Helvetica), 3 (Cascadia), 4 (Liberation), or 5 (Excalifont)`);
      }
      nodes[id] = {
        label: node.label || id,
        type: node.type || 'rectangle',
        style: node.style || {},
        description: node.description || null,
        descriptionPosition: node.descriptionPosition || 'right',
      };
    }

    // Validate node type
    const validTypes = ['rectangle', 'ellipse', 'diamond'];
    if (!validTypes.includes(nodes[id].type)) {
      throw new Error(`Invalid node type "${nodes[id].type}" for node "${id}". Must be one of: ${validTypes.join(', ')}`);
    }

    // Validate descriptionPosition
    const validDescPositions = ['right', 'below', 'left', 'above'];
    if (!validDescPositions.includes(nodes[id].descriptionPosition)) {
      throw new Error(`Invalid descriptionPosition "${nodes[id].descriptionPosition}" for node "${id}". Must be one of: ${validDescPositions.join(', ')}`);
    }
  }

  // Normalize edges
  const edges = [];
  if (Array.isArray(data.edges)) {
    for (const edge of data.edges) {
      if (!edge.from || !edge.to) {
        throw new Error('Each edge must have "from" and "to" properties');
      }
      if (!nodes[edge.from]) {
        throw new Error(`Edge references unknown node "${edge.from}"`);
      }
      if (!nodes[edge.to]) {
        throw new Error(`Edge references unknown node "${edge.to}"`);
      }
      const validStrokeStyles = ['solid', 'dashed', 'dotted'];
      if (edge.style?.strokeStyle && !validStrokeStyles.includes(edge.style.strokeStyle)) {
        throw new Error(`Invalid strokeStyle "${edge.style.strokeStyle}" for edge "${edge.from}->${edge.to}". Must be one of: ${validStrokeStyles.join(', ')}`);
      }
      if (edge.style?.roughness != null && ![0, 1, 2].includes(edge.style.roughness)) {
        throw new Error(`Invalid roughness "${edge.style.roughness}" for edge "${edge.from}->${edge.to}". Must be 0, 1, or 2`);
      }
      if (edge.style?.opacity != null && (edge.style.opacity < 0 || edge.style.opacity > 100)) {
        throw new Error(`Invalid opacity "${edge.style.opacity}" for edge "${edge.from}->${edge.to}". Must be 0-100`);
      }
      edges.push({
        from: edge.from,
        to: edge.to,
        label: edge.label || null,
        arrowhead: edge.arrowhead || 'arrow',
        startArrowhead: edge.startArrowhead || null,
        style: edge.style || {},
      });
    }
  }

  // Normalize groups
  const groups = {};
  if (data.groups && typeof data.groups === 'object') {
    for (const [id, group] of Object.entries(data.groups)) {
      groups[id] = {
        label: group.label || id,
        nodes: group.nodes || [],
        style: group.style || {},
      };
      // Validate group node references
      for (const nodeId of groups[id].nodes) {
        if (!nodes[nodeId]) {
          throw new Error(`Group "${id}" references unknown node "${nodeId}"`);
        }
      }
    }
  }

  // Normalize annotations
  const annotations = [];
  if (Array.isArray(data.annotations)) {
    for (const ann of data.annotations) {
      if (!ann.text) {
        throw new Error('Each annotation must have a "text" property');
      }
      const normalized = {
        text: ann.text,
        style: {
          fontSize: ann.style?.fontSize || 16,
          stroke: ann.style?.stroke || '#1e1e1e',
          fontFamily: ann.style?.fontFamily || 1,
        },
      };
      if (ann.position) {
        normalized.position = { x: ann.position.x || 0, y: ann.position.y || 0 };
      } else if (ann.near) {
        if (!nodes[ann.near]) {
          throw new Error(`Annotation references unknown node "${ann.near}"`);
        }
        normalized.near = ann.near;
        normalized.anchor = ann.anchor || 'above';
        normalized.offset = { x: ann.offset?.x || 0, y: ann.offset?.y || 0 };
        const validAnchors = ['above', 'below', 'left', 'right'];
        if (!validAnchors.includes(normalized.anchor)) {
          throw new Error(`Invalid annotation anchor "${normalized.anchor}". Must be one of: ${validAnchors.join(', ')}`);
        }
      } else {
        throw new Error('Each annotation must have either "position" or "near" property');
      }
      annotations.push(normalized);
    }
  } else if (data.annotations && typeof data.annotations === 'object') {
    // Support object-keyed annotations: annotations: { name: { text: ..., near: ... } }
    for (const [id, ann] of Object.entries(data.annotations)) {
      if (!ann.text) {
        throw new Error(`Annotation "${id}" must have a "text" property`);
      }
      const normalized = {
        id,
        text: ann.text,
        style: {
          fontSize: ann.style?.fontSize || 16,
          stroke: ann.style?.stroke || '#1e1e1e',
          fontFamily: ann.style?.fontFamily || 1,
        },
      };
      if (ann.position) {
        normalized.position = { x: ann.position.x || 0, y: ann.position.y || 0 };
      } else if (ann.near) {
        if (!nodes[ann.near]) {
          throw new Error(`Annotation "${id}" references unknown node "${ann.near}"`);
        }
        normalized.near = ann.near;
        normalized.anchor = ann.anchor || 'above';
        normalized.offset = { x: ann.offset?.x || 0, y: ann.offset?.y || 0 };
        const validAnchors = ['above', 'below', 'left', 'right'];
        if (!validAnchors.includes(normalized.anchor)) {
          throw new Error(`Invalid annotation anchor "${normalized.anchor}". Must be one of: ${validAnchors.join(', ')}`);
        }
      } else {
        throw new Error(`Annotation "${id}" must have either "position" or "near" property`);
      }
      annotations.push(normalized);
    }
  }

  // Normalize layout options
  const layout = {
    direction: data.layout?.direction || 'TB',
    type: data.layout?.type || 'flowchart',
    nodeSpacing: data.layout?.nodeSpacing || 100,
    rankSpacing: data.layout?.rankSpacing || 160,
  };

  const validDirections = ['TB', 'BT', 'LR', 'RL'];
  if (!validDirections.includes(layout.direction)) {
    throw new Error(`Invalid layout direction "${layout.direction}". Must be one of: ${validDirections.join(', ')}`);
  }

  return {
    title: data.title || '',
    subtitle: data.subtitle || '',
    layout,
    theme: data.theme || 'light',
    nodes,
    edges,
    groups,
    annotations,
  };
}
