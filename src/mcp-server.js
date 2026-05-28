/**
 * MCP server for excalidraw-gen.
 * Exposes generate/preview tools and schema/example resources over stdio.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, resolve, basename } from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { generateFromString, generateToFile, nextVersionPath } from './index.js';
import { serializeDocument, serializeMarkdown } from './document.js';
import { withBuildGuard } from './cleanup.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');

export function createServer() {
  const server = new McpServer({
    name: 'excalidraw-gen',
    version: '1.0.0',
  });

  // --- Tools ---

  server.tool(
    'generate_excalidraw',
    'Generate an Obsidian-compatible .excalidraw file from a YAML definition string and write it to disk',
    {
      yaml_content: z.string().describe('YAML diagram definition'),
      output_path: z.string().describe('Absolute path for the output .excalidraw or .excalidraw.md file'),
      theme: z.enum(['light', 'dark', 'blueprint']).optional().describe('Theme preset'),
      direction: z.enum(['TB', 'BT', 'LR', 'RL']).optional().describe('Layout direction'),
      format: z.enum(['excalidraw', 'excalidraw-md']).optional().describe('Output format (default: excalidraw)'),
    },
    async ({ yaml_content, output_path, theme, direction, format }) => {
      try {
        const finalPath = nextVersionPath(output_path);
        const result = await withBuildGuard(
          async (signal) => {
            const options = {};
            if (theme) options.theme = theme;
            if (direction) options.direction = direction;
            options.signal = signal;

            const doc = await generateFromString(yaml_content, 'yaml', options);
            const output = format === 'excalidraw-md'
              ? serializeMarkdown(doc)
              : serializeDocument(doc);

            mkdirSync(dirname(finalPath), { recursive: true });
            writeFileSync(finalPath, output, 'utf-8');

            return { path: finalPath, count: doc.elements.length };
          },
          { outputPath: finalPath },
        );

        return {
          content: [
            {
              type: 'text',
              text: `Generated ${result.path} (${result.count} elements, format: ${format || 'excalidraw'})`,
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: 'text', text: `Error: ${err.message}` }],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'generate_excalidraw_from_file',
    'Read an existing YAML file and generate an .excalidraw file from it',
    {
      input_path: z.string().describe('Absolute path to the input YAML file'),
      output_path: z
        .string()
        .optional()
        .describe('Output path (defaults to same name with .excalidraw extension)'),
      theme: z.enum(['light', 'dark', 'blueprint']).optional().describe('Theme preset'),
      direction: z.enum(['TB', 'BT', 'LR', 'RL']).optional().describe('Layout direction'),
      format: z.enum(['excalidraw', 'excalidraw-md']).optional().describe('Output format (default: excalidraw)'),
    },
    async ({ input_path, output_path, theme, direction, format }) => {
      try {
        const options = {};
        if (theme) options.theme = theme;
        if (direction) options.direction = direction;
        if (format) options.format = format;

        const ext = format === 'excalidraw-md' ? '.excalidraw.md' : '.excalidraw';
        const resolvedOutput =
          output_path ||
          resolve(
            dirname(input_path),
            basename(input_path).replace(/\.(ya?ml|json)$/i, '') + ext,
          );

        const finalPath = await generateToFile(input_path, resolvedOutput, options);

        return {
          content: [
            {
              type: 'text',
              text: `Generated ${finalPath} from ${input_path}`,
            },
          ],
        };
      } catch (err) {
        return {
          content: [{ type: 'text', text: `Error: ${err.message}` }],
          isError: true,
        };
      }
    },
  );

  server.tool(
    'preview_excalidraw',
    'Preview an excalidraw diagram from YAML without writing a file. Returns the full JSON for validation/iteration.',
    {
      yaml_content: z.string().describe('YAML diagram definition'),
      theme: z.enum(['light', 'dark', 'blueprint']).optional().describe('Theme preset'),
      direction: z.enum(['TB', 'BT', 'LR', 'RL']).optional().describe('Layout direction'),
    },
    async ({ yaml_content, theme, direction }) => {
      try {
        const result = await withBuildGuard(async (signal) => {
          const options = { signal };
          if (theme) options.theme = theme;
          if (direction) options.direction = direction;

          const doc = await generateFromString(yaml_content, 'yaml', options);
          return serializeDocument(doc);
        });

        return {
          content: [{ type: 'text', text: result }],
        };
      } catch (err) {
        return {
          content: [{ type: 'text', text: `Error: ${err.message}` }],
          isError: true,
        };
      }
    },
  );

  // --- Resources ---

  server.resource('schema', 'excalidraw://schema', {
    description: 'YAML format reference for excalidraw-gen diagrams',
    mimeType: 'text/markdown',
  }, async () => {
    const content = readFileSync(resolve(projectRoot, 'AGENTS.md'), 'utf-8');
    return {
      contents: [
        {
          uri: 'excalidraw://schema',
          mimeType: 'text/markdown',
          text: content,
        },
      ],
    };
  });

  const exampleNames = ['flowchart', 'architecture', 'mind-map'];
  for (const name of exampleNames) {
    server.resource(`example-${name}`, `excalidraw://examples/${name}`, {
      description: `Example ${name} YAML definition`,
      mimeType: 'text/yaml',
    }, async () => {
      const content = readFileSync(resolve(projectRoot, 'examples', `${name}.yaml`), 'utf-8');
      return {
        contents: [
          {
            uri: `excalidraw://examples/${name}`,
            mimeType: 'text/yaml',
            text: content,
          },
        ],
      };
    });
  }

  return server;
}
