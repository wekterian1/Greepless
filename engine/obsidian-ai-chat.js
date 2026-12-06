'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const https = require('https');
const { spawn } = require('child_process');

const SKILLS_DIR = path.join(__dirname, '..', 'skills');

function loadSkillText(model, skillScope) {
  const m = String(model || '').toLowerCase();
  let fileName = 'freeplan_qwen2.5_coder_7b_skill.md';
  if (skillScope === 'validate') {
    fileName = m.includes('hydrogen')
      ? 'validate_gemini_4_hydrogen_skill.md'
      : 'validate_gemini_4_neon_skill.md';
  } else if (m.includes('deepseek-r1')) fileName = 'freeplan_deepseek_r1_8b_skill.md';
  else if (m.includes('qwen3:1.7b')) fileName = 'freeplan_qwen3_1.7b_skill.md';
  else if (m.includes('qwen3:8b')) fileName = 'freeplan_qwen3_8b_skill.md';
  else if (m.includes('qwen2.5-coder')) fileName = 'freeplan_qwen2.5_coder_7b_skill.md';
  const file = path.join(SKILLS_DIR, fileName);
  try {
    if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  } catch (e) { }
  return '';
}

const DEFAULT_OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const DEFAULT_MODEL = process.env.OBSIDIAN_AI_MODEL || 'deepseek-r1:8b';
const ALLOWED_OPS = new Set([
  'add_node',
  'update_node',
  'delete_node',
  'add_edge',
  'remove_edge',
  'create_canvas',
  'write_markdown'
]);

const BUILD_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    ops: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          op: { type: 'string', enum: ['add_node', 'update_node', 'delete_node', 'add_edge', 'remove_edge', 'create_canvas', 'write_markdown'] },
          id: { type: 'string' },
          type: { type: 'string', enum: ['text', 'group', 'file', 'link'] },
          text: { type: 'string' },
          label: { type: 'string' },
          file: { type: 'string' },
          url: { type: 'string' },
          path: { type: 'string' },
          nodes: { type: 'array' },
          edges: { type: 'array' },
          x: { type: 'number' },
          y: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          fromNode: { type: 'string' },
          fromSide: { type: 'string', enum: ['top', 'right', 'bottom', 'left'] },
          toNode: { type: 'string' },
          toSide: { type: 'string', enum: ['top', 'right', 'bottom', 'left'] }
        },
        required: ['op']
      }
    }
  },
  required: ['reply', 'ops']
};

function formatContextBlock(canvasSummary) {
  const s = canvasSummary || { path: 'untitled.canvas', nodes: [], edges: [] };
  const parts = [];
  parts.push('Active Vault: ' + (s.vaultRoot || '') + ' | Active Canvas: ' + (s.path || 'untitled.canvas'));
  if (Array.isArray(s.vaultCanvasFiles) && s.vaultCanvasFiles.length) {
    parts.push('Vault Canvas Files: ' + s.vaultCanvasFiles.slice(0, 10).join(', '));
  }
  if (s.canvasMermaid) {
    parts.push('Current Canvas Mermaid Graph (actual node IDs):\n```mermaid\n' + s.canvasMermaid + '\n```');
  }
  if (Array.isArray(s.recentHistory) && s.recentHistory.length) {
    parts.push('Recent Change History:\n- ' + s.recentHistory.join('\n- '));
  }
  if (s.visionSummaries && Object.keys(s.visionSummaries).length) {
    const vLines = Object.keys(s.visionSummaries).map(function (k) {
      return '- ' + k + ': ' + String(s.visionSummaries[k]).slice(0, 320);
    });
    parts.push('Visual Contents (qwen2.5vl:7b OCR Summary):\n' + vLines.join('\n'));
  }
  if (s.blueprintMermaid) {
    parts.push('Blueprint UML Mermaid Reference:\n```mermaid\n' + s.blueprintMermaid + '\n```');
  }
  return parts.join('\n\n');
}

function buildR1AuditPrompt(canvasSummary) {
  return [
    'You are the DeepSeek-R1 Logic & Architecture Auditor. Your task is to inspect the Mermaid graph and recent change history below to identify logic errors, broken connections, contradictions, and missing steps.',
    'Analyze the map step by step inside the <think> section, then respond ONLY in English using this exact JSON format:',
    '{"reply":"Detected logic issues and recommended fixes","ops":[]}',
    'Rules:',
    '1. Always rely on the ACTUAL node IDs and recent change history below; never invent unrelated or disconnected items.',
    '2. NEVER use "create_canvas" unless the user explicitly asks for a new file.',
    '3. Supported ops: add_node, update_node, delete_node, add_edge, remove_edge, create_canvas.',
    formatContextBlock(canvasSummary)
  ].join('\n');
}

function buildSystemPrompt(canvasSummary) {
  return [
    'You are the Obsidian Freeplan Canvas assistant. Always respond concisely and clearly in English.',
    'Respond ONLY in this exact JSON format (do not include any extra text):',
    '{"reply":"Concise explanation","ops":[]}',
    'Rules:',
    '1. Ground every answer in the Current Canvas Mermaid Graph and Recent Change History below; reuse existing node IDs.',
    '2. If the user is only asking a question, leave ops EMPTY: "ops": [].',
    '3. NEVER use "create_canvas" unless the user explicitly requests it!',
    '4. Available ops: add_node (id,type:text|group|file,text/label/file,x,y), update_node (id,text/label), delete_node (id), add_edge (fromNode,fromSide,toNode,toSide,label), remove_edge (fromNode,toNode), create_canvas (path, nodes[], edges[] — writes a new canvas file WITH its contents to disk), write_markdown (path, text — writes a new .md file with its contents to disk).',
    formatContextBlock(canvasSummary)
  ].join('\n');
}

function parseAiResponse(rawText) {
  const text = String(rawText || '').trim();
  let think = '';
  let rest = text;

  const thinkMatch = text.match(/<think>([\s\S]*?)<\/think>/i);
  if (thinkMatch) {
    think = thinkMatch[1].trim();
    rest = text.replace(/<think>[\s\S]*?<\/think>/ig, '').trim();
  }

  let candidate = rest;
  const fenceMatch = rest.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    candidate = fenceMatch[1].trim();
  } else {
    const firstBrace = rest.indexOf('{');
    const lastBrace = rest.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      candidate = rest.slice(firstBrace, lastBrace + 1);
    }
  }

  try {
    const parsed = JSON.parse(candidate);
    let ops = [];
    const rawOps = parsed.ops || parsed.operations || parsed.actions;
    if (Array.isArray(rawOps)) {
      ops = rawOps.filter(function (o) { return o && typeof o === 'object' && ALLOWED_OPS.has(o.op); });
    }
    if (!ops.length) {
      const src = (parsed.canvas && typeof parsed.canvas === 'object') ? parsed.canvas : parsed;
      if (Array.isArray(src.nodes)) {
        src.nodes.forEach(function (n) {
          if (n && typeof n === 'object') ops.push(Object.assign({ op: 'add_node' }, n));
        });
      }
      if (Array.isArray(src.edges)) {
        src.edges.forEach(function (e) {
          if (e && typeof e === 'object' && e.fromNode && e.toNode) {
            ops.push(Object.assign({ op: 'add_edge' }, e));
          }
        });
      }
    }
    const cleanReply = typeof parsed.reply === 'string' && parsed.reply.trim()
      ? parsed.reply.trim()
      : (ops.length ? (ops.length + ' operation(s) applied to canvas.') : rest);
    return {
      think: think,
      reply: cleanReply,
      ops: ops
    };
  } catch (e) {
    return {
      think: think,
      reply: rest || 'Model response received.',
      ops: [],
      rawError: 'JSON_PARSE_FALLBACK'
    };
  }
}

function isLocalhostUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || ''));
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = u.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    return host === '127.0.0.1' || host === 'localhost' || host === '::1';
  } catch (e) {
    return false;
  }
}

function postJson(urlStr, payload, timeoutMs) {
  return new Promise(function (resolve, reject) {
    const parsed = new URL(urlStr);
    const lib = parsed.protocol === 'https:' ? https : http;
    const body = Buffer.from(JSON.stringify(payload), 'utf8');
    const req = lib.request({
      hostname: parsed.hostname.replace(/^\[|\]$/g, ''),
      port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': body.length
      },
      timeout: timeoutMs || 90000
    }, function (res) {
      const chunks = [];
      res.on('data', function (c) { chunks.push(c); });
      res.on('end', function () {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (res.statusCode < 200 || res.statusCode >= 300) {
          return reject(new Error('Ollama HTTP ' + res.statusCode + ': ' + raw.slice(0, 200)));
        }
        try {
          resolve(JSON.parse(raw));
        } catch (err) {
          reject(new Error('Invalid Ollama JSON: ' + err.message));
        }
      });
    });
    req.on('timeout', function () {
      req.destroy(new Error('Ollama request timed out'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

function resolveAgyBinary() {
  if (process.env.AGY_CLI_PATH && fs.existsSync(process.env.AGY_CLI_PATH)) {
    return process.env.AGY_CLI_PATH;
  }
  const winDefault = path.join(os.homedir(), '.gemini', 'bin', process.platform === 'win32' ? 'agy.exe' : 'agy');
  if (fs.existsSync(winDefault)) return winDefault;
  return 'agy';
}

function runAgyCli(promptText, modelKey, timeoutMs) {
  return new Promise(function (resolve, reject) {
    const agyBin = resolveAgyBinary();
    const modelArg = modelKey === 'cloud:gemini-4-hydrogen'
      ? (process.env.AGY_HYDROGEN_MODEL || 'gemini-4-hydrogen')
      : (process.env.AGY_NEON_MODEL || 'gemini-4-neon');
    const args = ['-p', promptText, '--model', modelArg];
    const child = spawn(agyBin, args, { shell: false, windowsHide: true });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(function () {
      try { child.kill(); } catch (e) {}
      reject(new Error('agy CLI timed out (' + Math.round((timeoutMs || 90000) / 1000) + 's).'));
    }, timeoutMs || 90000);

    child.stdout.on('data', function (d) { stdout += d.toString('utf8'); });
    child.stderr.on('data', function (d) { stderr += d.toString('utf8'); });
    child.on('error', function (err) {
      clearTimeout(timer);
      reject(new Error('Failed to launch agy CLI: ' + err.message));
    });
    child.on('close', function (code) {
      clearTimeout(timer);
      if (code !== 0) {
        const msg = (stderr || stdout || '').trim();
        if (/not recognized|not found|ENOENT/i.test(msg)) {
          return reject(new Error('agy CLI was not found on your system PATH. Install Antigravity CLI (agy) and add it to PATH, or set $env:AGY_CLI_PATH.'));
        }
        return reject(new Error('agy CLI exited with code ' + code + ': ' + msg.slice(0, 300)));
      }
      resolve(stdout.trim());
    });
  });
}

async function runCanvasAiChat(params) {
  const p = params || {};
  const prompt = String(p.prompt || '').trim();
  if (!prompt) throw new Error('Prompt is required');

  const model = String(p.model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
  const rawOllamaUrl = String(p.ollamaUrl || DEFAULT_OLLAMA_URL).replace(/\/+$/, '');
  if (!isLocalhostUrl(rawOllamaUrl)) {
    throw new Error('SSRF guard: ollamaUrl must target localhost/127.0.0.1 only');
  }
  const ollamaUrl = rawOllamaUrl;
  const history = Array.isArray(p.history) ? p.history.slice(-6) : [];

  const t0 = Date.now();
  const chatMode = p.chatMode === 'plan' ? 'plan' : 'build';

  // Antigravity Cloud models (Gemini 4 Neon / Gemini 4 Hydrogen) via local `agy` CLI (no API key required)
  if (/^cloud:/i.test(model)) {
    const skillText = loadSkillText(model, p.skillScope);
    const fullPrompt = [
      skillText,
      p.skillScope === 'validate'
        ? ''
        : (chatMode === 'plan'
            ? ('MODE: PLAN (TEXT ONLY). Write a clean, bulleted analysis and plan in English only.\n\n' + formatContextBlock(p.canvasSummary))
            : buildSystemPrompt(p.canvasSummary)),
      'User request: ' + prompt
    ].filter(Boolean).join('\n\n');

    const agyOut = await runAgyCli(fullPrompt, model.toLowerCase(), p.timeoutMs || 90000);
    if (chatMode === 'plan') {
      return { model: model, chatMode: 'plan', durationMs: Date.now() - t0, think: '', reply: agyOut || 'No response received.', ops: [], rawError: null };
    }
    const aParsed = parseAiResponse(agyOut);
    return { model: model, chatMode: 'build', durationMs: Date.now() - t0, think: aParsed.think, reply: aParsed.reply, ops: aParsed.ops, rawError: aParsed.rawError || null };
  }

  const isR1 = /deepseek-r1/i.test(model);
  const isQwen3 = /^qwen3/i.test(model);
  const skillText = loadSkillText(model);
  const modePrompt = chatMode === 'plan'
    ? ('MODE: PLAN (TEXT ONLY). Never emit JSON, code blocks, or ops; write only a clean, bulleted analysis and plan in English.\n\n' + formatContextBlock(p.canvasSummary))
    : (isR1 ? buildR1AuditPrompt(p.canvasSummary) : buildSystemPrompt(p.canvasSummary));
  const sysText = (skillText ? (skillText + '\n\n') : '') + modePrompt;
  const messages = [];
  if (!isR1) {
    messages.push({ role: 'system', content: sysText });
  }
  history.forEach(function (m) {
    if (m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') {
      messages.push({ role: m.role, content: m.content.slice(0, 800) });
    }
  });
  messages.push({
    role: 'user',
    content: isR1 ? (sysText + '\n\nUser request: ' + prompt) : prompt
  });

  const payload = {
    model: model,
    messages: messages,
    stream: false,
    keep_alive: '15m',
    options: isR1
      ? { temperature: 0.6, top_p: 0.95, num_ctx: 8192, num_predict: 2048 }
      : { temperature: chatMode === 'plan' ? 0.3 : 0.1, num_ctx: 4096, num_predict: chatMode === 'plan' ? 700 : 900 }
  };
  if (isQwen3) {
    payload.think = false;
  }
  if (!isR1 && chatMode === 'build') {
    payload.format = BUILD_RESPONSE_SCHEMA;
  }

  const data = await postJson(ollamaUrl + '/api/chat', payload, p.timeoutMs || (isR1 ? 180000 : 60000));

  const rawContent = (data && data.message && data.message.content) || (data && data.response) || '';
  const nativeThinking = (data && data.message && typeof data.message.thinking === 'string') ? data.message.thinking.trim() : '';

  if (chatMode === 'plan') {
    const cleanPlanText = rawContent.replace(/<think>[\s\S]*?<\/think>/ig, '').trim();
    const thinkMatch = rawContent.match(/<think>([\s\S]*?)<\/think>/i);
    const combinedThink = [nativeThinking, thinkMatch ? thinkMatch[1].trim() : ''].filter(Boolean).join('\n\n');
    return {
      model: model,
      chatMode: 'plan',
      durationMs: Date.now() - t0,
      think: combinedThink,
      reply: cleanPlanText || (combinedThink ? ('(R1 Plan Summary)\n' + combinedThink.slice(-800)) : 'No model response received.'),
      ops: [],
      rawError: null
    };
  }

  let parsed = parseAiResponse(rawContent);
  const combinedThink = [nativeThinking, parsed.think].filter(Boolean).join('\n\n');

  // BRAID Handoff in BUILD mode: if DeepSeek-R1 exhausted tokens in thinking or produced no ops,
  // automatically hand R1's reasoning to fast local qwen2.5-coder:7b (format: json) to emit clean reply + ops[]!
  if (isR1 && (!rawContent.trim() || parsed.ops.length === 0) && combinedThink) {
    try {
      const handoffModel = process.env.OBSIDIAN_HANDOFF_MODEL || 'qwen2.5-coder:7b';
      const handoffSys = buildSystemPrompt(p.canvasSummary);
      const handoffPrompt = [
        'DeepSeek-R1 analysis:',
        combinedThink.slice(-2400),
        '',
        'User request: ' + prompt,
        'REQUIRED: Based on the R1 analysis, emit concrete add_node / add_edge / update_node / remove_edge commands inside ops[] and write a concise summary in reply.'
      ].join('\n');

      const handoffData = await postJson(ollamaUrl + '/api/chat', {
        model: handoffModel,
        messages: [
          { role: 'system', content: handoffSys },
          { role: 'user', content: handoffPrompt }
        ],
        stream: false,
        format: BUILD_RESPONSE_SCHEMA,
        keep_alive: '15m',
        options: { temperature: 0.1, num_ctx: 4096, num_predict: 900 }
      }, 45000);

      const hRaw = (handoffData && handoffData.message && handoffData.message.content) || '';
      const hParsed = parseAiResponse(hRaw);
      if (hParsed.reply || hParsed.ops.length > 0) {
        parsed = hParsed;
      }
    } catch (handoffErr) {
      // Fall back gracefully to R1 output if handoff model unavailable
    }
  }

  const finalReply = (parsed.reply && parsed.reply !== 'Model response received.' ? parsed.reply : '') ||
    (combinedThink ? ('(R1 analysis)\n' + combinedThink.slice(-600)) : 'Model returned an empty response.');
  return {
    model: model,
    durationMs: Date.now() - t0,
    think: combinedThink,
    reply: finalReply,
    ops: parsed.ops,
    rawError: parsed.rawError || null
  };
}

module.exports = {
  buildSystemPrompt: buildSystemPrompt,
  parseAiResponse: parseAiResponse,
  runCanvasAiChat: runCanvasAiChat,
  isLocalhostUrl: isLocalhostUrl,
  DEFAULT_MODEL: DEFAULT_MODEL
};
