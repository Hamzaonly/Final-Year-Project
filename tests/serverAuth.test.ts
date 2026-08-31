import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import test from 'node:test';

test('health is public while AI endpoints require a Firebase token', async () => {
  process.env.VERCEL = '1';
  const { default: app } = await import('../server');
  const server = app.listen(0, '127.0.0.1');

  try {
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);

    const protectedResponse = await fetch(`${baseUrl}/api/ai/generate-questions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobRole: 'Engineer', count: 4 }),
    });
    assert.equal(protectedResponse.status, 401);
  } finally {
    server.close();
    await once(server, 'close');
  }
});

test('admin endpoints require authentication', async () => {
  process.env.VERCEL = '1';
  const { default: app } = await import('../server');
  const server = app.listen(0, '127.0.0.1');

  try {
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${port}`;

    const me = await fetch(`${baseUrl}/api/admin/me`);
    assert.equal(me.status, 401);

    const overview = await fetch(`${baseUrl}/api/admin/overview`);
    assert.equal(overview.status, 401);
  } finally {
    server.close();
    await once(server, 'close');
  }
});
