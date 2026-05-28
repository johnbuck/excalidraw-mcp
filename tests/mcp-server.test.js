import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createServer } from '../src/mcp-server.js';
import { readFileSync, existsSync, unlinkSync, mkdirSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

let client;
let server;

beforeAll(async () => {
  server = createServer();
  client = new Client({ name: 'test-client', version: '1.0.0' });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);
});

afterAll(async () => {
  await client.close();
  await server.close();
});

describe('MCP server tools', () => {
  it('lists all three tools', async () => {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);
    expect(names).toContain('generate_excalidraw');
    expect(names).toContain('generate_excalidraw_from_file');
    expect(names).toContain('preview_excalidraw');
  });

  it('generate_excalidraw writes a file and reports element count', async () => {
    const outputPath = join(tmpdir(), `excalidraw-test-${Date.now()}.excalidraw`);
    try {
      const result = await client.callTool({
        name: 'generate_excalidraw',
        arguments: {
          yaml_content: `
nodes:
  a:
    label: "Start"
    type: ellipse
  b:
    label: "End"
    type: ellipse
edges:
  - from: a
    to: b
`,
          output_path: outputPath,
        },
      });

      expect(result.content[0].text).toContain(outputPath);
      expect(result.content[0].text).toMatch(/\d+ elements/);

      // Verify file was written and is valid JSON
      const content = readFileSync(outputPath, 'utf-8');
      const doc = JSON.parse(content);
      expect(doc.type).toBe('excalidraw');
      expect(doc.elements.length).toBeGreaterThan(0);
    } finally {
      if (existsSync(outputPath)) unlinkSync(outputPath);
    }
  });

  it('generate_excalidraw accepts theme and direction options', async () => {
    const outputPath = join(tmpdir(), `excalidraw-test-opts-${Date.now()}.excalidraw`);
    try {
      const result = await client.callTool({
        name: 'generate_excalidraw',
        arguments: {
          yaml_content: `
nodes:
  a:
    label: "A"
  b:
    label: "B"
edges:
  - from: a
    to: b
`,
          output_path: outputPath,
          theme: 'dark',
          direction: 'LR',
        },
      });

      expect(result.content[0].text).toContain(outputPath);

      const doc = JSON.parse(readFileSync(outputPath, 'utf-8'));
      expect(doc.appState.theme).toBe('dark');
    } finally {
      if (existsSync(outputPath)) unlinkSync(outputPath);
    }
  });

  it('generate_excalidraw creates parent directories', async () => {
    const outputPath = join(tmpdir(), `excalidraw-nested-${Date.now()}`, 'sub', 'test.excalidraw');
    try {
      await client.callTool({
        name: 'generate_excalidraw',
        arguments: {
          yaml_content: 'nodes:\n  a:\n    label: "Test"',
          output_path: outputPath,
        },
      });
      expect(existsSync(outputPath)).toBe(true);
    } finally {
      if (existsSync(outputPath)) unlinkSync(outputPath);
    }
  });

  it('generate_excalidraw_from_file reads YAML and writes output', async () => {
    const examplePath = join(
      process.cwd(),
      'examples',
      'flowchart.yaml',
    );
    const outputPath = join(tmpdir(), `excalidraw-fromfile-${Date.now()}.excalidraw`);
    try {
      const result = await client.callTool({
        name: 'generate_excalidraw_from_file',
        arguments: {
          input_path: examplePath,
          output_path: outputPath,
        },
      });

      expect(result.content[0].text).toContain(outputPath);
      const doc = JSON.parse(readFileSync(outputPath, 'utf-8'));
      expect(doc.type).toBe('excalidraw');
    } finally {
      if (existsSync(outputPath)) unlinkSync(outputPath);
    }
  });

  it('generate_excalidraw_from_file defaults output path', async () => {
    // Copy a yaml to tmp so we can test default output naming
    const tmpYaml = join(tmpdir(), `excalidraw-default-${Date.now()}.yaml`);
    const expectedOutput = tmpYaml.replace(/\.yaml$/, '.excalidraw');
    const { writeFileSync: wfs } = await import('fs');
    wfs(tmpYaml, 'nodes:\n  a:\n    label: "Test"', 'utf-8');
    try {
      const result = await client.callTool({
        name: 'generate_excalidraw_from_file',
        arguments: {
          input_path: tmpYaml,
        },
      });

      expect(result.content[0].text).toContain(expectedOutput);
      expect(existsSync(expectedOutput)).toBe(true);
    } finally {
      if (existsSync(tmpYaml)) unlinkSync(tmpYaml);
      if (existsSync(expectedOutput)) unlinkSync(expectedOutput);
    }
  });

  it('preview_excalidraw returns JSON without writing a file', async () => {
    const result = await client.callTool({
      name: 'preview_excalidraw',
      arguments: {
        yaml_content: `
nodes:
  a:
    label: "Preview"
    type: diamond
`,
      },
    });

    const doc = JSON.parse(result.content[0].text);
    expect(doc.type).toBe('excalidraw');
    expect(doc.elements.length).toBeGreaterThan(0);
    const diamond = doc.elements.find((e) => e.type === 'diamond');
    expect(diamond).toBeDefined();
  });

  it('returns error for invalid YAML', async () => {
    const result = await client.callTool({
      name: 'generate_excalidraw',
      arguments: {
        yaml_content: 'not: valid: yaml: [[[',
        output_path: '/tmp/should-not-exist.excalidraw',
      },
    });

    expect(result.isError).toBe(true);
  });

  it('generate_excalidraw supports format parameter for excalidraw-md', async () => {
    const outputPath = join(tmpdir(), `excalidraw-test-md-${Date.now()}.excalidraw.md`);
    try {
      const result = await client.callTool({
        name: 'generate_excalidraw',
        arguments: {
          yaml_content: `
nodes:
  a:
    label: "Start"
  b:
    label: "End"
edges:
  - from: a
    to: b
`,
          output_path: outputPath,
          format: 'excalidraw-md',
        },
      });

      expect(result.content[0].text).toContain(outputPath);
      expect(result.content[0].text).toContain('excalidraw-md');

      const content = readFileSync(outputPath, 'utf-8');
      expect(content).toContain('excalidraw-plugin: parsed');
      expect(content).toContain('## Text Elements');
      expect(content).toContain('## Drawing');
      // Verify embedded JSON is valid
      const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
      expect(jsonMatch).not.toBeNull();
      const doc = JSON.parse(jsonMatch[1]);
      expect(doc.type).toBe('excalidraw');
    } finally {
      if (existsSync(outputPath)) unlinkSync(outputPath);
    }
  });

  it('returns error for missing node references', async () => {
    const result = await client.callTool({
      name: 'preview_excalidraw',
      arguments: {
        yaml_content: `
nodes:
  a:
    label: "A"
edges:
  - from: a
    to: nonexistent
`,
      },
    });

    expect(result.isError).toBe(true);
  });
});

describe('MCP server resources', () => {
  it('lists resources including schema and examples', async () => {
    const { resources } = await client.listResources();
    const uris = resources.map((r) => r.uri);
    expect(uris).toContain('excalidraw://schema');
    expect(uris).toContain('excalidraw://examples/flowchart');
    expect(uris).toContain('excalidraw://examples/architecture');
    expect(uris).toContain('excalidraw://examples/mind-map');
  });

  it('reads schema resource (AGENTS.md)', async () => {
    const result = await client.readResource({ uri: 'excalidraw://schema' });
    const text = result.contents[0].text;
    expect(text).toContain('excalidraw-gen');
    expect(text).toContain('YAML schema');
  });

  it('reads example resources', async () => {
    for (const name of ['flowchart', 'architecture', 'mind-map']) {
      const result = await client.readResource({
        uri: `excalidraw://examples/${name}`,
      });
      const text = result.contents[0].text;
      expect(text).toContain('nodes:');
    }
  });
});
