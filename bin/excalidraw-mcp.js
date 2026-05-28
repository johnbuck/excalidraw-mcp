#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from '../src/mcp-server.js';

const server = createServer();
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('excalidraw-gen MCP server running on stdio');
