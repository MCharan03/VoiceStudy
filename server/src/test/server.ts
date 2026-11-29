import { once } from 'node:events';
import type { Server } from 'node:http';
import request from 'supertest';
import { createApp } from '../app.js';

export interface TestServer {
  server: Server;
  api: ReturnType<typeof request>;
}

/** Supertest 7 does not synchronously resolve an auto-created server, so bind explicitly. */
export async function startTestServer(): Promise<TestServer> {
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, api: request(server) };
}
