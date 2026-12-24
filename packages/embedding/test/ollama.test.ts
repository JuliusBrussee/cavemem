import { type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { SettingsSchema } from '@cavemem/config';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createEmbedder } from '../src/index.js';

const CONTEXT_CHARS = 8000;

describe('ollama embedder', () => {
  let server: Server;
  let endpoint: string;

  // Answers like Ollama: /api/embed truncates long input, /api/embeddings rejects it.
  beforeEach(async () => {
    server = createServer(async (req, res) => {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw) as { model: string; input?: string; prompt?: string };
      const reply = (status: number, json: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(json));
      };
      if (req.url === '/api/embed' && body.input !== undefined) {
        reply(200, { model: body.model, embeddings: [[0.6, 0.8, 0]] });
      } else if (req.url === '/api/embeddings' && (body.prompt ?? '').length <= CONTEXT_CHARS) {
        reply(200, { embedding: [3, 4, 0] });
      } else {
        reply(500, { error: 'the input length exceeds the context length' });
      }
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('embeds text longer than the model context', async () => {
    const settings = SettingsSchema.parse({
      embedding: { provider: 'ollama', model: 'nomic-embed-text', endpoint },
    });
    const embedder = await createEmbedder(settings);
    expect(embedder?.dim).toBe(3);
    const vec = await embedder?.embed('x'.repeat(CONTEXT_CHARS + 4500));
    expect(vec).toEqual(new Float32Array([0.6, 0.8, 0]));
  });
});
