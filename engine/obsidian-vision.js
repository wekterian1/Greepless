'use strict';

const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');

const DEFAULT_OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const DEFAULT_VISION_MODEL = process.env.OBSIDIAN_VISION_MODEL || 'qwen2.5vl:7b';

function isLocalhostUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch (e) {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  return host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1';
}

function postJson(urlStr, payload, timeoutMs) {
  return new Promise(function (resolve, reject) {
    if (!isLocalhostUrl(urlStr)) {
      return reject(new Error('SSRF Guard: Ollama Vision URL must be localhost (127.0.0.1, localhost, or ::1): ' + urlStr));
    }
    const parsed = new URL(urlStr);
    const lib = parsed.protocol === 'https:' ? https : http;
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    const req = lib.request({
      hostname: parsed.hostname,
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': body.length
      },
      timeout: timeoutMs || 120000
    }, function (res) {
      const chunks = [];
      res.on('data', function (c) { chunks.push(c); });
      res.on('end', function () {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error('Ollama Vision HTTP ' + res.statusCode + ': ' + raw.slice(0, 200)));
        }
        try { resolve(JSON.parse(raw)); } catch (e) { reject(e); }
      });
    });
    req.on('timeout', function () { req.destroy(new Error('Vision request timed out')); });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function createObsidianVisionCache(cacheFilePath) {
  function readCache() {
    try {
      if (fs.existsSync(cacheFilePath)) return JSON.parse(fs.readFileSync(cacheFilePath, 'utf8'));
    } catch (e) {}
    return {};
  }

  function writeCache(obj) {
    fs.mkdirSync(path.dirname(cacheFilePath), { recursive: true });
    const tmp = cacheFilePath + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
    fs.renameSync(tmp, cacheFilePath);
  }

  function getSummaries() {
    const cache = readCache();
    const out = {};
    Object.keys(cache).forEach(function (k) {
      if (cache[k] && cache[k].summary) out[k] = cache[k].summary;
    });
    return out;
  }

  async function scanImages(vaultStore, imagePaths, opts) {
    const o = opts || {};
    const ollamaUrl = String(o.ollamaUrl || DEFAULT_OLLAMA_URL).replace(/\/+$/, '');
    if (!isLocalhostUrl(ollamaUrl)) {
      throw new Error('SSRF Guard: Ollama Vision URL must be localhost (127.0.0.1, localhost, or ::1): ' + ollamaUrl);
    }
    const model = String(o.model || DEFAULT_VISION_MODEL);
    const force = !!o.force;
    const cache = readCache();
    const results = {};
    let scannedCount = 0;

    for (const relPath of (imagePaths || [])) {
      if (!relPath || !/\.(png|jpe?g|webp|gif)$/i.test(relPath)) continue;
      const absPath = vaultStore.resolveSafePath(relPath);
      if (!fs.existsSync(absPath)) continue;
      const stat = fs.statSync(absPath);
      const mtime = Math.round(stat.mtimeMs);

      if (!force && cache[relPath] && cache[relPath].mtime === mtime && cache[relPath].summary) {
        results[relPath] = cache[relPath].summary;
        continue;
      }

      const b64 = fs.readFileSync(absPath).toString('base64');
      const data = await postJson(ollamaUrl + '/api/chat', {
        model: model,
        stream: false,
        keep_alive: '5m',
        messages: [{
          role: 'user',
          content: 'Briefly and clearly summarize this image\'s title, key concepts, and important text (at most 4 sentences).',
          images: [b64]
        }],
        options: { temperature: 0.1, num_ctx: 4096, num_predict: 300 }
      }, 120000);

      const summary = String((data && data.message && data.message.content) || '').trim();
      if (summary) {
        cache[relPath] = { mtime: mtime, model: model, summary: summary, updatedAt: new Date().toISOString() };
        results[relPath] = summary;
        scannedCount++;
      }
    }

    if (scannedCount > 0) writeCache(cache);
    return { scannedCount: scannedCount, summaries: getSummaries(), matched: results };
  }

  return { getSummaries: getSummaries, scanImages: scanImages };
}

module.exports = { createObsidianVisionCache: createObsidianVisionCache, DEFAULT_VISION_MODEL: DEFAULT_VISION_MODEL, isLocalhostUrl: isLocalhostUrl };
