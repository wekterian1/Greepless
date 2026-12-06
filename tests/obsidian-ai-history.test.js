'use strict';

// Provide clean in-memory localStorage before loading browser-compatible history module (avoids Node 22+ ExperimentalWarning)
(function installMemoryStorage() {
  const mem = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => (mem.has(String(k)) ? mem.get(String(k)) : null),
      setItem: (k, v) => { mem.set(String(k), String(v)); },
      removeItem: (k) => { mem.delete(String(k)); },
      clear: () => { mem.clear(); }
    }
  });
})();

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { ObsidianHistory } = require('../ui/obsidian-history');
const { parseAiResponse } = require('../engine/obsidian-ai-chat');
const { createStudioServer } = require('../server');

function httpPost(port, reqPath, body) {
  return new Promise((resolve, reject) => {
    const data = Buffer.from(JSON.stringify(body), 'utf8');
    const req = http.request({
      hostname: '127.0.0.1',
      port,
      path: reqPath,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': data.length }
    }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        resolve({ status: res.statusCode, json: JSON.parse(Buffer.concat(chunks).toString('utf8')) });
      });
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

async function run() {
  // 1. History push / undo / redo / rollbackTo
  const h = new ObsidianHistory('ic10_test');
  const e1 = h.push({ actor: 'system', summary: 'init', snapshot: { nodes: [] } });
  const e2 = h.push({ actor: 'user', summary: 'add card', snapshot: { nodes: [{ id: 'a' }] } });
  const e3 = h.push({ actor: 'deepseek-r1:8b', summary: 'ai connect', snapshot: { nodes: [{ id: 'a' }, { id: 'b' }] } });
  assert.strictEqual(h.list().length, 3);
  assert.strictEqual(h.undo().id, e2.id);
  assert.strictEqual(h.undo().id, e1.id);
  assert.strictEqual(h.redo().id, e2.id);
  assert.strictEqual(h.rollbackTo(e3.id).snapshot.nodes.length, 2);
  assert.strictEqual(h.rollbackTo(e1.id).snapshot.nodes.length, 0);

  // 2. <think> + ops[] parser & malformed JSON fallback
  const okParsed = parseAiResponse('<think>Step 1: connect A->B</think>{"reply":"Connected","ops":[{"op":"add_edge","fromNode":"a","toNode":"b","label":"link"},{"op":"bad_op"}]}');
  assert.strictEqual(okParsed.think, 'Step 1: connect A->B');
  assert.strictEqual(okParsed.reply, 'Connected');
  assert.strictEqual(okParsed.ops.length, 1);
  assert.strictEqual(okParsed.ops[0].op, 'add_edge');

  const badParsed = parseAiResponse('<think>hmm</think>Plain text fallback');
  assert.strictEqual(badParsed.think, 'hmm');
  assert.strictEqual(badParsed.ops.length, 0);
  assert.strictEqual(badParsed.rawError, 'JSON_PARSE_FALLBACK');

  // 3. Live /api/obsidian/ai-chat E2E with deterministic mock Ollama server
  const mockOllama = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      message: {
        role: 'assistant',
        content: '<think>Create 2 nodes</think>{"reply":"2 cards created","ops":[{"op":"add_node","id":"n1","type":"text","text":"A"},{"op":"add_edge","fromNode":"n1","toNode":"n2","label":"test"}]}'
      }
    }));
  });

  await new Promise((r) => mockOllama.listen(0, '127.0.0.1', r));
  const mockPort = mockOllama.address().port;

  const tmpStudio = fs.mkdtempSync(path.join(os.tmpdir(), 'obsidian-ic10-studio-'));
  fs.mkdirSync(path.join(tmpStudio, 'saves', 'blueprint'), { recursive: true });
  const studio = createStudioServer({ studioRoot: tmpStudio, projectRoot: tmpStudio });
  await new Promise((r) => studio.server.listen(0, '127.0.0.1', r));
  const studioPort = studio.server.address().port;

  try {
    const resp = await httpPost(studioPort, '/api/obsidian/ai-chat', {
      prompt: 'Add and connect 2 cards',
      model: 'deepseek-r1:8b',
      ollamaUrl: 'http://127.0.0.1:' + mockPort,
      canvasSummary: { path: 'plan.canvas', nodes: [], edges: [] }
    });
    assert.strictEqual(resp.status, 200);
    assert.strictEqual(resp.json.ok, true);
    assert.strictEqual(resp.json.think, 'Create 2 nodes');
    assert.strictEqual(resp.json.ops.length, 2);
    console.log('IC-10 E2E PASS');
  } finally {
    await new Promise((r) => studio.server.close(r));
    await new Promise((r) => mockOllama.close(r));
    fs.rmSync(tmpStudio, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('IC-10 FAIL:', err);
  process.exit(1);
});
