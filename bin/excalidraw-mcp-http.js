#!/usr/bin/env node
import http from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer as createMcpServer } from '../src/mcp-server.js';

const PORT = Number(process.env.PORT ?? 8401);
const HOST = process.env.HOST ?? '0.0.0.0';
const BEARER = process.env.BEARER_TOKEN;
if (!BEARER) {
  console.error('FATAL: BEARER_TOKEN env var is required');
  process.exit(1);
}

function authorized(req) {
  const h = req.headers['authorization'] ?? '';
  return h.startsWith('Bearer ') && h.slice(7) === BEARER;
}

const server = http.createServer(async (req, res) => {
  const url = req.url ?? '';

  if (url === '/health' || url === '/healthz') {
    res.statusCode = 200;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ status: 'ok' }));
    return;
  }

  if (!url.startsWith('/mcp')) {
    res.statusCode = 404;
    res.end('not found');
    return;
  }

  if (!authorized(req)) {
    res.statusCode = 401;
    res.setHeader('content-type', 'application/json');
    res.setHeader('www-authenticate', 'Bearer');
    res.end(JSON.stringify({ error: 'unauthorized' }));
    return;
  }

  let mcp;
  let transport;
  try {
    mcp = createMcpServer();
    transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on('close', () => {
      transport?.close().catch(() => {});
      mcp?.close().catch(() => {});
    });
    await mcp.connect(transport);
    await transport.handleRequest(req, res);
  } catch (err) {
    console.error('mcp handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ error: 'internal_error' }));
    }
  }
});

server.listen(PORT, HOST, () => {
  console.error(`excalidraw-gen HTTP MCP listening on ${HOST}:${PORT}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    console.error(`received ${sig}, shutting down`);
    server.close(() => process.exit(0));
  });
}
