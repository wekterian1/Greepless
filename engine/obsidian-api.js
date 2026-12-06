const fs = require('fs');
const path = require('path');
const ObsidianCanvasCodec = require('./obsidian-canvas-codec');
const { runCanvasAiChat } = require('./obsidian-ai-chat');
const { createObsidianVisionCache } = require('./obsidian-vision');

function defaultIsLoopbackRequest(req) {
  const addr = String(
    (req && req.socket && req.socket.remoteAddress) ||
    (req && req.connection && req.connection.remoteAddress) ||
    ''
  ).trim();
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function createObsidianApiHandler(vaultStore, sendJson, readBody, isLoopbackRequest, saveDir) {
  const checkLoopback = typeof isLoopbackRequest === 'function' ? isLoopbackRequest : defaultIsLoopbackRequest;
  const visionCachePath = saveDir
    ? path.join(saveDir, 'obsidian_vision_cache.json')
    : path.join(__dirname, '..', 'saves', 'blueprint', 'obsidian_vision_cache.json');
  const visionCache = createObsidianVisionCache(visionCachePath);
  function handleError(res, err) {
    if (err && err.code === 'PATH_TRAVERSAL') {
      sendJson(res, 403, { ok: false, error: err.message || 'Path traversal forbidden' });
    } else if (err && err.code === 'ENOENT') {
      sendJson(res, 404, { ok: false, error: 'File not found' });
    } else {
      sendJson(res, 500, { ok: false, error: err ? err.message : 'Internal error' });
    }
  }

  return function handleObsidianApi(req, res) {
    if (!req.url.startsWith('/api/obsidian')) return false;

    const parsedUrl = new URL(req.url, 'http://127.0.0.1');
    const pathname = parsedUrl.pathname;
    const query = Object.fromEntries(parsedUrl.searchParams.entries());

    try {
      switch (pathname) {
        case '/api/obsidian/config':
          if (req.method === 'GET') {
            const cfg = vaultStore.getConfig();
            sendJson(res, 200, { vaultRoot: cfg.vaultRoot, exists: fs.existsSync(cfg.vaultRoot) });
          } else if (req.method === 'POST') {
            if (!checkLoopback(req)) {
              sendJson(res, 403, { ok: false, error: 'Forbidden: Changing Obsidian vault root is restricted to localhost clients.' });
              break;
            }
            readBody(req, (err, body) => {
              if (err || !body.vaultRoot) {
                sendJson(res, 400, { ok: false, error: 'Invalid request body' });
              } else {
                const resCfg = vaultStore.setVaultRoot(body.vaultRoot);
                sendJson(res, 200, { ok: true, vaultRoot: resCfg.vaultRoot, exists: fs.existsSync(resCfg.vaultRoot) });
              }
            });
          } else {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          }
          break;
        case '/api/obsidian/list':
          if (req.method === 'GET') {
            const cfg = vaultStore.getConfig();
            const files = vaultStore.listVaultFiles();
            sendJson(res, 200, Object.assign({ vaultRoot: cfg.vaultRoot }, files));
          } else {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          }
          break;
        case '/api/obsidian/canvas':
          if (req.method === 'GET') {
            if (!query.path) {
              sendJson(res, 400, { ok: false, error: 'Missing path parameter' });
            } else {
              const filePath = query.path;
              const meta = vaultStore.readFileWithMeta(filePath);
              const canvas = ObsidianCanvasCodec.parseCanvas(meta.content);
              sendJson(res, 200, { path: meta.path, canvas, mtime: meta.mtime, hash: meta.hash });
            }
          } else if (req.method === 'PUT') {
            readBody(req, (err, body) => {
              if (err || !body.path || !body.canvas) {
                sendJson(res, 400, { ok: false, error: 'Invalid request body' });
              } else {
                const serialized = ObsidianCanvasCodec.serializeCanvas(body.canvas);
                const result = vaultStore.writeFileAtomic(body.path, JSON.stringify(serialized, null, 2), body.expectedMtime, body.expectedHash);
                if (result.conflict) {
                  let currentCanvas = null;
                  try {
                    currentCanvas = ObsidianCanvasCodec.parseCanvas(result.currentContent);
                  } catch (e) {}
                  sendJson(res, 409, { conflict: true, currentMtime: result.currentMtime, currentHash: result.currentHash, currentCanvas });
                } else {
                  sendJson(res, 200, Object.assign({ ok: true }, result));
                }
              }
            });
          } else {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          }
          break;
        case '/api/obsidian/markdown':
          if (req.method === 'GET') {
            if (!query.path) {
              sendJson(res, 400, { ok: false, error: 'Missing path parameter' });
            } else {
              const filePath = query.path;
              const meta = vaultStore.readFileWithMeta(filePath);
              sendJson(res, 200, { path: meta.path, content: meta.content, mtime: meta.mtime, hash: meta.hash });
            }
          } else if (req.method === 'PUT') {
            readBody(req, (err, body) => {
              if (err || !body.path || typeof body.content !== 'string') {
                sendJson(res, 400, { ok: false, error: 'Invalid request body' });
              } else {
                const result = vaultStore.writeFileAtomic(body.path, body.content, body.expectedMtime, body.expectedHash);
                if (result.conflict) {
                  sendJson(res, 409, result);
                } else {
                  sendJson(res, 200, Object.assign({ ok: true }, result));
                }
              }
            });
          } else if (req.method === 'DELETE') {
            if (!query.path) {
              sendJson(res, 400, { ok: false, error: 'Missing path parameter' });
            } else {
              const filePath = query.path;
              const result = vaultStore.deleteFileSafe(filePath);
              sendJson(res, 200, Object.assign({ ok: true }, result));
            }
          } else {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          }
          break;
        case '/api/obsidian/asset':
          if (req.method === 'GET') {
            if (!query.path) {
              sendJson(res, 400, { ok: false, error: 'Missing path parameter' });
            } else {
              const filePath = query.path;
              const absPath = vaultStore.resolveSafePath(filePath);
              if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) {
                sendJson(res, 404, { ok: false, error: 'Asset not found' });
              } else {
                const ext = path.extname(absPath).toLowerCase();
                const contentType = {
                  '.png': 'image/png',
                  '.jpg': 'image/jpeg',
                  '.jpeg': 'image/jpeg',
                  '.webp': 'image/webp',
                  '.svg': 'image/svg+xml',
                  '.gif': 'image/gif',
                  '.pdf': 'application/pdf'
                }[ext] || 'application/octet-stream';
                res.setHeader('Content-Type', contentType);
                res.setHeader('X-Content-Type-Options', 'nosniff');
                fs.createReadStream(absPath).pipe(res);
              }
            }
          } else if (req.method === 'POST') {
            if (!checkLoopback(req)) {
              sendJson(res, 403, { ok: false, error: 'Forbidden: Asset upload is restricted to localhost clients.' });
              break;
            }
            readBody(req, (err, body) => {
              if (err || !body.path || typeof body.base64 !== 'string') {
                sendJson(res, 400, { ok: false, error: 'Invalid request body' });
              } else {
                const rawB64 = body.base64.startsWith('data:image/png;base64,') ? body.base64.slice(23) : body.base64;
                const buf = Buffer.from(rawB64, 'base64');
                const result = vaultStore.writeBinaryAsset(body.path, buf);
                sendJson(res, 200, { ok: true, path: result.path, mtime: result.mtime, hash: result.hash, size: result.size });
              }
            }, 16777216);
          } else {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          }
          break;
        case '/api/obsidian/vision-cache':
          if (req.method === 'GET') {
            sendJson(res, 200, { ok: true, summaries: visionCache.getSummaries() });
          } else {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          }
          break;
        case '/api/obsidian/vision-scan':
          if (req.method === 'POST') {
            readBody(req, (err, body) => {
              const paths = (body && Array.isArray(body.imagePaths)) ? body.imagePaths : [];
              visionCache.scanImages(vaultStore, paths, { force: !!(body && body.force) })
                .then((result) => sendJson(res, 200, { ok: true, ...result }))
                .catch((vErr) => sendJson(res, 502, { ok: false, error: vErr.message || 'Vision error' }));
            });
          } else {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          }
          break;
        case '/api/obsidian/ai-chat':
          if (req.method === 'POST') {
            readBody(req, (err, body) => {
              if (err || !body || !body.prompt) {
                sendJson(res, 400, { ok: false, error: 'Prompt is required' });
                return;
              }
              const summary = Object.assign({}, body.canvasSummary || {});
              const mode = body.chatMode === 'plan' ? 'plan' : 'build';
              const imagePaths = Array.isArray(summary.nodes)
                ? summary.nodes.filter((n) => n && n.type === 'file' && n.file && /\.(png|jpe?g|webp|gif)$/i.test(n.file)).map((n) => n.file)
                : [];
              const prepareVision = (mode === 'plan' && imagePaths.length > 0)
                ? visionCache.scanImages(vaultStore, imagePaths, { ollamaUrl: body.ollamaUrl }).then((v) => v.summaries).catch(() => visionCache.getSummaries())
                : Promise.resolve(visionCache.getSummaries());

              prepareVision.then((visionSummaries) => {
                summary.visionSummaries = visionSummaries || {};
                return runCanvasAiChat({
                  prompt: body.prompt,
                  canvasSummary: summary,
                  model: body.model,
                  chatMode: mode,
                  skillScope: body.skillScope,
                  history: body.history,
                  ollamaUrl: body.ollamaUrl
                });
              }).then((result) => {
                sendJson(res, 200, { ok: true, ...result });
              }).catch((aiErr) => {
                sendJson(res, 502, { ok: false, error: aiErr.message || 'Ollama AI error' });
              });
            });
          } else {
            sendJson(res, 405, { ok: false, error: 'Method not allowed' });
          }
          break;
        default:
          sendJson(res, 404, { ok: false, error: 'Not found' });
          break;
      }
    } catch (e) {
      handleError(res, e);
    }

    return true;
  };
}

module.exports = { createObsidianApiHandler };
