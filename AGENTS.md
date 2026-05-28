# excalidraw-gen

Generate Obsidian-compatible `.excalidraw` and `.excalidraw.md` files from YAML definitions. See `README.md` for full documentation.

## Critical context for agents

**Layout engine:** ELK.js with orthogonal edge routing (replaced dagre April 2026). All generation functions are **async**.

**Deployment:** Runs as a stdio MCP server via `node bin/excalidraw-mcp.js` (see `README.md`).

**Groups/frames: REMOVED.** Do not use `groups:` in YAML. Frames overlapped because layout engines don't constrain nodes by group. Use color-coding and spatial proximity for visual grouping instead.

## How to generate a diagram

1. Write a YAML file following the schema below
2. Use the MCP tool `generate_excalidraw` or `generate_excalidraw_from_file`
3. Or CLI: `node bin/excalidraw-gen.js <input.yaml> [options]`

### CLI flags

| Flag | Description | Default |
|------|-------------|---------|
| `-o` | Output file path | `<input>.excalidraw` |
| `-t` | Theme: `light`, `dark`, `blueprint`, `vibrant` | `light` |
| `-f` | Format: `excalidraw`, `excalidraw-md` | `excalidraw` |
| `--direction` | Layout: `TB`, `BT`, `LR`, `RL` | `TB` |
| `--timeout` | Build timeout in ms (0 = no limit) | `30000` |
| `--lint` | Generate + validate | `false` |
| `--lint-only` | Validate existing file | `false` |

## YAML schema

Every YAML file MUST have a `nodes` object. Everything else is optional.

```yaml
title: "Diagram Title"           # Text element above diagram (fontSize 28)
subtitle: "Optional subtitle"    # Below title (fontSize 16)
layout:
  direction: TB          # TB | BT | LR | RL
  type: flowchart        # flowchart | architecture | mindmap
  nodeSpacing: 100       # default: 100
  rankSpacing: 160       # default: 160 (200 for architecture)
theme: dark              # light | dark | blueprint | vibrant

nodes:
  node_id:
    label: "Line 1\nLine 2"
    type: rectangle      # rectangle | ellipse | diamond
    description: "Detail text adjacent to node"
    descriptionPosition: right  # right | below | left | above (default: right)
    style:
      fill: "#a5d8ff"
      stroke: "#1971c2"
      fontSize: 18              # default: 20
      fontFamily: 2             # 1=Virgil, 2=Helvetica, 3=Cascadia, 4=Liberation, 5=Excalifont
      strokeStyle: dashed       # solid | dashed | dotted
      strokeWidth: 2
      fillStyle: hachure        # solid | hachure | cross-hatch
      roughness: 0              # 0=architect, 1=artist, 2=cartoonist
      opacity: 80               # 0-100
      roundness: sharp          # sharp | round

edges:
  - from: node_id
    to: other_node
    label: "optional"
    arrowhead: arrow     # arrow | bar | dot | none (end)
    startArrowhead: arrow  # arrow | bar | dot | none (start, for bidirectional)
    style:
      stroke: "#888888"
      strokeWidth: 1
      strokeStyle: dashed
      roughness: 0
      opacity: 60

annotations:
  - text: "Section Header"
    near: node_id               # Position relative to a node
    anchor: above               # above | below | left | right
    offset: {x: 0, y: -10}
    style:
      fontSize: 28
      stroke: "#1971c2"
  - text: "Fixed note"
    position: {x: 100, y: 50}  # Absolute position alternative
```

## Rules you MUST follow

- Node IDs must be unique snake_case. Edges and annotations reference these IDs.
- Every edge `from`/`to` must reference a valid node ID.
- Annotation `near` must reference a valid node ID.
- Use `\n` in labels for line breaks.
- Use `diamond` for yes/no decision points, `ellipse` for start/end terminals, `rectangle` for everything else.
- Use `arrowhead: none` for mind maps.
- Use `type: architecture` with `direction: LR` for service diagrams (extra rank spacing).
- **Do NOT use `groups:`.** Frames were removed — use color-coding instead.
- Output files are NEVER overwritten -- versions auto-increment.
- Description text is placed after layout — may occasionally overlap with arrows.

## Visual hierarchy guidance

For readable diagrams, vary these properties across elements:

| Role | roughness | strokeWidth | opacity | fillStyle | fontFamily |
|------|-----------|-------------|---------|-----------|------------|
| Primary (core flow) | 0 | 3 | 100 | solid | 2 (Helvetica) |
| Secondary (services) | 1 | 2 | 100 | hachure | 2 (Helvetica) |
| Tertiary (external) | 1 | 2 | 80 | cross-hatch | 3 (Cascadia) |
| Background/optional | 1 | 1 | 60 | solid | 1 (Virgil) |

Use `roundness: sharp` on external API/data source nodes to visually distinguish them from internal services.

## Colors

| Color | Fill | Stroke |
|-------|------|--------|
| Blue | `#a5d8ff` | `#1971c2` |
| Green | `#b2f2bb` | `#2b8a3e` |
| Yellow | `#ffec99` | `#e67700` |
| Red | `#ffc9c9` | `#c92a2a` |
| Purple | `#d0bfff` | `#6741d9` |
| Teal | `#c3fae8` | `#087f5b` |

For dark themes, use darker fills with lighter strokes (e.g., `fill: "#2a5a8c"`, `stroke: "#88c8ff"`).

## MCP server

Three tools available over stdio via Docker:

| Tool | Use when |
|------|----------|
| `generate_excalidraw` | You have YAML as a string and want to write a file |
| `generate_excalidraw_from_file` | You have a YAML file path |
| `preview_excalidraw` | You want JSON output without writing a file |

All tools accept optional `theme`, `direction`, and `format` parameters. All are wrapped in 30-second build guards with automatic error handling.

Four resources provide schema reference and example YAML:
- `excalidraw://schema` -- this file
- `excalidraw://examples/flowchart`
- `excalidraw://examples/architecture`
- `excalidraw://examples/mind-map`

## Validation rules

Output is auto-validated against 13 rules. Errors block generation; warnings are informational.

**Errors:** NaN/Infinity coordinates, broken bindings (arrow references missing element, missing back-references), broken containerId, invalid doc structure.

**Warnings:** Non-orthogonal arrow segments, arrows with >20 points, arrow-text overlaps, element overlaps >10%.

## Testing

Run `npx vitest run` before committing.
