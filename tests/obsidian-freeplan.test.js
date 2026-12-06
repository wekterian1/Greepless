const fs = require('fs');
const path = require('path');
const http = require('http');
const os = require('os');
const assert = require('assert');

async function httpRequest(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port,
      path: urlPath,
      method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (body) {
      options.headers['Content-Length'] = Buffer.byteLength(JSON.stringify(body));
    }

    const req = http.request(options, res => {
      let data = '';
      res.on('data', chunk => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve({
            status: res.statusCode,
            headers: res.headers,
            text: data,
            json,
            buffer: Buffer.from(data)
          });
        } catch (e) {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            text: data,
            buffer: Buffer.from(data),
            json: null
          });
        }
      });
    });

    req.on('error', error => {
      reject(error);
    });

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
}

async function runTests() {
  const { createStudioServer } = require('../server.js');
  const tmpStudio = fs.mkdtempSync(path.join(os.tmpdir(), 'obsidian-ic05-studio-'));
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obsidian-ic05-'));
  fs.mkdirSync(path.join(tmpStudio, 'saves', 'blueprint'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, '..', 'index.html'), path.join(tmpStudio, 'index.html'));
  const { server } = createStudioServer({ studioRoot: tmpStudio, projectRoot: tmpStudio });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  try {

    fs.writeFileSync(path.join(tmpDir, 'test.canvas'), JSON.stringify({
      nodes: [{ id: 'n1', type: 'text', text: 'Hello', x: 100, y: 200, width: 250, height: 120, color: '4', subpath: '#sec', customField: 'keep-me' }],
      edges: [{ id: 'e1', fromNode: 'n1', toNode: 'n1', fromEnd: 'none', toEnd: 'arrow', color: '2' }]
    }));

    fs.writeFileSync(path.join(tmpDir, 'note.md'), '# Seed Note\nHello Obsidian');
    const pixelBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
    fs.writeFileSync(path.join(tmpDir, 'pixel.png'), pixelBuffer);

    const switchVaultRes = await httpRequest(port, 'POST', '/api/obsidian/config', { vaultRoot: tmpDir });
    assert.strictEqual(switchVaultRes.status, 200);
    assert.strictEqual(switchVaultRes.json.ok, true);

    // (1) GET /api/obsidian/list
    const listRes = await httpRequest(port, 'GET', '/api/obsidian/list');
    assert.strictEqual(listRes.status, 200);
    assert(listRes.text.includes('test.canvas'));
    assert(listRes.text.includes('note.md'));
    assert(listRes.text.includes('pixel.png'));

    // (2) Lossless round-trip
    const canvasRes = await httpRequest(port, 'GET', '/api/obsidian/canvas?path=test.canvas');
    assert.strictEqual(canvasRes.status, 200);
    let { canvas, mtime } = canvasRes.json;
    canvas.nodes[0].x = 333;
    const putCanvasRes = await httpRequest(port, 'PUT', '/api/obsidian/canvas', { path: 'test.canvas', canvas, expectedMtime: mtime });
    assert.strictEqual(putCanvasRes.status, 200);
    const rawSaved = fs.readFileSync(path.join(tmpDir, 'test.canvas'), 'utf8');
    assert(!rawSaved.includes('_rawExtras'));
    const savedCanvas = JSON.parse(rawSaved);
    assert.strictEqual(savedCanvas.nodes[0].x, 333);
    assert.strictEqual(savedCanvas.nodes[0].color, '4');
    assert.strictEqual(savedCanvas.nodes[0].subpath, '#sec');
    assert.strictEqual(savedCanvas.nodes[0].customField, 'keep-me');
    assert.strictEqual(savedCanvas.edges[0].fromEnd, 'none');
    assert.strictEqual(savedCanvas.edges[0].toEnd, 'arrow');
    assert.strictEqual(savedCanvas.edges[0].color, '2');

    // (3) Bidirectional conflict detection
    const staleMtime = mtime;
    fs.utimesSync(path.join(tmpDir, 'test.canvas'), Date.now() / 1000 + 10, Date.now() / 1000 + 10);
    const putConflictRes = await httpRequest(port, 'PUT', '/api/obsidian/canvas', { path: 'test.canvas', canvas, expectedMtime: staleMtime });
    assert.strictEqual(putConflictRes.status, 409);
    assert.strictEqual(putConflictRes.json.conflict, true);

    // (4) Markdown CRUD
    const putMarkdownRes = await httpRequest(port, 'PUT', '/api/obsidian/markdown', { path: 'crud.md', content: '# Created\nBody' });
    assert.strictEqual(putMarkdownRes.status, 200);
    const getMarkdownRes = await httpRequest(port, 'GET', '/api/obsidian/markdown?path=crud.md');
    assert.strictEqual(getMarkdownRes.status, 200);
    assert.strictEqual(getMarkdownRes.json.content, '# Created\nBody');
    const deleteMarkdownRes = await httpRequest(port, 'DELETE', '/api/obsidian/markdown?path=crud.md');
    assert.strictEqual(deleteMarkdownRes.status, 200);
    assert(!fs.existsSync(path.join(tmpDir, 'crud.md')));

    // (5) Asset streaming & upload
    const getAssetRes = await httpRequest(port, 'GET', '/api/obsidian/asset?path=pixel.png');
    assert.strictEqual(getAssetRes.status, 200);
    assert(String(getAssetRes.headers['content-type']).includes('image/png'));
    const postAssetRes = await httpRequest(port, 'POST', '/api/obsidian/asset', { path: 'uploaded.png', base64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' });
    assert.ok(postAssetRes.status === 200 || postAssetRes.status === 201);
    assert.strictEqual(postAssetRes.json.ok, true);

    // (6) Path-traversal security guard
    const pathTraversalRes = await httpRequest(port, 'GET', '/api/obsidian/canvas?path=../../package.json');
    assert.strictEqual(pathTraversalRes.status, 403);
    const pathTraversalAssetRes = await httpRequest(port, 'GET', '/api/obsidian/asset?path=../../server.js');
    assert.strictEqual(pathTraversalAssetRes.status, 403);

    // (7) Static frontend wiring check
    const staticFrontendRes = await httpRequest(port, 'GET', '/');
    assert.strictEqual(staticFrontendRes.status, 200);
    assert(staticFrontendRes.text.includes('obsidian-freeplan.css'));
    assert(staticFrontendRes.text.includes('obsidian-canvas-codec.js'));
    assert(staticFrontendRes.text.includes('obsidian-freeplan.js'));
    assert(staticFrontendRes.text.includes('unified-map-search-crud.js'));
    assert(staticFrontendRes.text.includes('btnFreeplanMode'));
    assert(staticFrontendRes.text.includes('btnUnifiedSearch'));

    console.log('IC-05 E2E PASS');
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await new Promise(r => server.close(r));
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(tmpStudio, { recursive: true, force: true });
  }
}

runTests();
