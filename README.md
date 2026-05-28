# excalidraw-gen

Generate Obsidian-compatible `.excalidraw` and `.excalidraw.md` files from YAML definitions.

Define diagrams as structured YAML -- nodes, edges, annotations -- and excalidraw-gen handles layout, orthogonal arrow routing, and Excalidraw-format output.

## Architecture

**Layout engine:** ELK.js (replaced dagre in April 2026). ELK handles both node placement AND edge routing in one pass with built-in orthogonal routing (`edgeRouting: ORTHOGONAL`). This produces clean right-angle arrow paths that never cross through nodes, even on complex graphs with hub nodes and cross-layer edges.

**Why ELK over dagre:** dagre's edge points are spline control points meant for curve interpolation. Custom orthogonal routing on top of dagre broke on complex topologies (hub nodes with 4+ connections, cross-rank edges). ELK solves layout and routing together -- no post-processing needed.

**Async API:** All generation functions are async because ELK.js uses an async layout API.

**Runtime:** Runs as an MCP server communicating over stdio.

## Usage

```bash
npm install
```

### As an MCP server (stdio)

```bash
node bin/excalidraw-mcp.js
```

Register it with your MCP client (e.g. Claude Code) as a stdio server that runs
`node /path/to/excalidraw-mcp/bin/excalidraw-mcp.js`.

### CLI

```bash
node bin/excalidraw-gen.js examples/flowchart.yaml
```

## CLI

```
excalidraw-gen <input.yaml> [options]

Options:
  -o, --output      Output file path (default: input name + .excalidraw)
  -t, --theme       Theme preset: light | dark | blueprint | vibrant (default: light)
  -f, --format      Output format: excalidraw | excalidraw-md (default: excalidraw)
      --direction   Layout direction: TB | BT | LR | RL
      --timeout     Build timeout in ms, 0 = no limit (default: 30000)
      --lint        Generate + validate, print issues, exit 1 on errors
      --lint-only   Validate an existing .excalidraw file without generating
  -h, --help        Show help
```

## YAML Schema

### Nodes

Every diagram requires a `nodes` object. Each key is the node ID.

```yaml
nodes:
  my_node:
    label: "Display Text\nSecond Line"
    type: rectangle          # rectangle | ellipse | diamond
    description: "Detail text shown next to the node"
    descriptionPosition: right  # right | below | left | above
    style:
      fill: "#a5d8ff"
      stroke: "#1971c2"
      fontSize: 18           # default: 20
      fontFamily: 2          # 1=Virgil, 2=Helvetica, 3=Cascadia, 4=Liberation, 5=Excalifont
      strokeStyle: dashed    # solid | dashed | dotted
      strokeWidth: 2
      fillStyle: hachure     # solid | hachure | cross-hatch
      roughness: 0           # 0=architect (clean), 1=artist (sketchy), 2=cartoonist
      opacity: 80            # 0-100
      roundness: sharp       # sharp | round (default: round)
```

### Edges

```yaml
edges:
  - from: node_a
    to: node_b
    label: "optional label"
    arrowhead: arrow         # arrow | bar | dot | none (end arrowhead)
    startArrowhead: arrow    # arrow | bar | dot | none (start arrowhead, for bidirectional)
    style:
      stroke: "#888888"
      strokeWidth: 1
      strokeStyle: dashed
      roughness: 0
      opacity: 60
```

### Annotations

Floating text labels for section headers or notes:

```yaml
annotations:
  - text: "1. Input Phase"
    near: first_node         # position relative to a node
    anchor: above            # above | below | left | right
    offset: {x: 0, y: -10}
    style:
      fontSize: 28
      stroke: "#1971c2"
  - text: "Fixed note"
    position: {x: 100, y: 50}  # absolute position
```

### Layout & Theme

```yaml
title: "Diagram Title"
subtitle: "Optional subtitle"
layout:
  direction: TB              # TB | BT | LR | RL
  type: flowchart            # flowchart | architecture | mindmap
  nodeSpacing: 100           # default: 100
  rankSpacing: 160           # default: 160 (200 for architecture)
theme: dark                  # light | dark | blueprint | vibrant
```

### Groups (REMOVED)

Groups/frames were removed because dagre/ELK don't constrain nodes by group, causing overlapping frames. If you need visual grouping, use color-coding and spatial proximity instead.

## Style Properties Reference

| Property | Values | Default | Applies To |
|----------|--------|---------|------------|
| `fill` | hex color | transparent | nodes |
| `stroke` | hex color | theme default | nodes, edges, text |
| `strokeWidth` | number | 2 | nodes, edges |
| `strokeStyle` | solid, dashed, dotted | solid | nodes, edges |
| `fillStyle` | solid, hachure, cross-hatch | solid | nodes |
| `roughness` | 0 (architect), 1 (artist), 2 (cartoonist) | 1 | nodes, edges, text |
| `opacity` | 0-100 | 100 | nodes, edges, text |
| `roundness` | sharp, round | round | rectangles, diamonds |
| `fontSize` | number | 20 | nodes |
| `fontFamily` | 1-5 | 1 (Virgil) | nodes |

**Visual hierarchy tip:** Use `roughness: 0` + `strokeWidth: 3` for primary nodes, `roughness: 1` for secondary, and `opacity: 70` for tertiary/background elements. Use `fillStyle: hachure` or `cross-hatch` to differentiate external services from internal ones.

## Output Formats

| Format | Extension | Description |
|--------|-----------|-------------|
| `excalidraw` | `.excalidraw` | Raw JSON, opened by Excalidraw and Obsidian |
| `excalidraw-md` | `.excalidraw.md` | Markdown wrapper with frontmatter for Obsidian's Excalidraw plugin |

## Versioned Output

Output files are never overwritten. If the target path exists, a version suffix is appended:

```
diagram.excalidraw      -> exists, skip
diagram.v2.excalidraw   -> exists, skip
diagram.v3.excalidraw   -> written
```

## Arrow Routing

Arrows are routed by ELK.js with built-in orthogonal routing:

- All paths are right-angle (orthogonal) segments
- Routes never cross through nodes
- Fan-out from hub nodes (3+ edges) is handled cleanly
- Cross-layer edges route around intermediate nodes
- Edge-to-edge spacing prevents arrow overlap

**Description text** is placed after layout and may occasionally overlap with arrows. This is a known limitation -- descriptions are not in ELK's obstacle graph.

## Themes

| Theme | Background | Stroke | Best for |
|-------|-----------|--------|----------|
| `light` | white | dark | documents, print |
| `dark` | `#1e1e2e` | light | presentations, dark mode |
| `blueprint` | `#1a3a5c` | light blue | technical diagrams |
| `vibrant` | `#0d1117` | white | high-contrast, GitHub-style |

## Color Reference

Recommended fill/stroke pairs:

| Color | Fill | Stroke |
|-------|------|--------|
| Blue | `#a5d8ff` | `#1971c2` |
| Green | `#b2f2bb` | `#2b8a3e` |
| Yellow | `#ffec99` | `#e67700` |
| Red | `#ffc9c9` | `#c92a2a` |
| Purple | `#d0bfff` | `#6741d9` |
| Teal | `#c3fae8` | `#087f5b` |

## MCP Server

excalidraw-gen includes an MCP server for integration with AI tools like Claude Code. Runs over stdio transport.

**Tools:**
- `generate_excalidraw` -- generate from YAML string, write to disk
- `generate_excalidraw_from_file` -- read YAML file, generate output
- `preview_excalidraw` -- generate and return JSON without writing

**Resources:**
- `excalidraw://schema` -- YAML format reference (AGENTS.md)
- `excalidraw://examples/{flowchart,architecture,mind-map}` -- example YAML files

## Validation

Generated output is automatically validated against 13 rules covering coordinates, bindings, arrow quality, overlaps, and document structure. Use `--lint` to see results or `--lint-only` to check existing files.

**Errors:** NaN/Infinity coordinates, broken bindings, broken containerId, invalid doc structure.

**Warnings:** Non-orthogonal arrow segments, arrows with >20 points, arrow-text overlaps, element overlaps >10%.

## Project Structure

```
bin/
  excalidraw-gen.js      CLI entry point
  excalidraw-mcp.js      MCP server entry point (stdio)
src/
  index.js               Core generation pipeline (async)
  parser.js              YAML/JSON parsing and validation
  layout.js              ELK.js layout + orthogonal routing
  cleanup.js             Build lifecycle (timeout, signals, cleanup)
  validate.js            Output validation (13 lint rules)
  document.js            Document assembly + serialization
  binding.js             Arrow-shape binding resolution
  themes.js              Theme presets (light, dark, blueprint, vibrant)
  text-metrics.js        Text measurement for container sizing
  indexer.js             Fractional index generator
  elements/              Element factories (rectangle, ellipse, diamond, arrow, text, frame)
  mcp-server.js          MCP server definition
examples/                Example YAML + generated .excalidraw files
tests/                   Vitest test suite
```

## Known Limitations

- **Description text overlap:** Descriptions are placed after ELK layout and may overlap with arrow routes. ELK pads node dimensions for descriptions but doesn't include them as routing obstacles.
- **No groups/frames:** Removed due to overlapping frames. Use color-coding instead.
- **Ellipse roundness:** `roundness: sharp` has no effect on ellipses (always round).
- **Text sizing:** Character width estimation is approximate. Very long labels may overflow containers slightly.

## Testing

```bash
npm test
```

## License

Private.
