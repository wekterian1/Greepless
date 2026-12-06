(function (window, document) {
  'use strict';

  const chatState = {
    open: false,
    tab: 'chat',
    chatMode: 'build',
    model: 'qwen2.5-coder:7b',
    busy: false,
    messages: []
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildDrawer() {
    if (document.getElementById('obsAiDrawer')) return;

    const drawer = document.createElement('aside');
    drawer.id = 'obsAiDrawer';
    drawer.className = 'obs-ai-drawer';
    drawer.hidden = true;
    drawer.innerHTML = [
      '<header class="obs-ai-header">',
      '  <strong>🤖 DeepSeek-R1 &amp; Log</strong>',
      '  <div class="obs-ai-header-actions">',
      '    <select id="obsAiModelSel" class="obs-select" aria-label="AI Model">',
      '      <option value="qwen2.5-coder:7b">⚡ qwen2.5-coder:7b (Build: Fast + JSON)</option>',
      '      <option value="qwen3:1.7b">🚀 qwen3:1.7b (Build: Ultra Fast, think=off)</option>',
      '      <option value="qwen3:8b">⚖️ qwen3:8b (Build: Balanced, think=off)</option>',
      '      <option value="deepseek-r1:8b">🧠 deepseek-r1:8b (Reasoning &amp; Audit)</option>',
      '      <option value="cloud:gemini-4-neon">☁️ Antigravity: Gemini 4 Neon (Cloud)</option>',
      '      <option value="cloud:gemini-4-hydrogen">☁️ Antigravity: Gemini 4 Hydrogen (Cloud)</option>',
      '    </select>',
      '    <button type="button" id="obsAiCloseBtn" class="bp-btn" title="Close">✕</button>',
      '  </div>',
      '</header>',
      '<div class="obs-ai-tabs">',
      '  <button type="button" id="obsAiTabChat" class="active">💬 AI Chat</button>',
      '  <button type="button" id="obsAiTabLog">📜 Change Log</button>',
      '</div>',
      '<div id="obsAiChatPane" class="obs-ai-pane">',
      '  <div class="obs-ai-modebar" style="display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:8px 10px;background:#0b1120;border-bottom:1px solid #1e293b;">',
      '    <button type="button" id="obsAiModePlan" class="bp-btn" title="Reads canvas images automatically and produces text-only plans and logic analysis">📋 Plan</button>',
      '    <button type="button" id="obsAiModeBuild" class="bp-btn purple" title="Applies cards and connections directly to the canvas and outputs updated Mermaid">⚡ Build</button>',
      '  </div>',
      '  <div id="obsAiMessages" class="obs-ai-messages">',
      '    <div class="obs-ai-msg obs-ai-msg-sys">DeepSeek-R1 is ready. E.g., "Add 3 new cards and connect them" or "Remove the edge between these two cards".</div>',
      '  </div>',
      '  <form id="obsAiForm" class="obs-ai-form">',
      '    <textarea id="obsAiPrompt" class="obs-input obs-ai-prompt" rows="2" placeholder="Write a canvas instruction for DeepSeek-R1..."></textarea>',
      '    <button type="submit" id="obsAiSendBtn" class="bp-btn purple">Send</button>',
      '  </form>',
      '</div>',
      '<div id="obsAiLogPane" class="obs-ai-pane" hidden>',
      '  <div class="obs-log-controls">',
      '    <button type="button" id="obsLogUndoBtn" class="bp-btn">↩️ Undo</button>',
      '    <button type="button" id="obsLogRedoBtn" class="bp-btn">↪️ Redo</button>',
      '  </div>',
      '  <ul id="obsAiLogList" class="obs-log-list"></ul>',
      '</div>'
    ].join('\n');

    document.body.appendChild(drawer);

    document.getElementById('obsAiCloseBtn').addEventListener('click', function () {
      ObsidianAiChatUI.close();
    });
    document.getElementById('obsAiModelSel').addEventListener('change', function () {
      chatState.model = this.value;
    });
    document.getElementById('obsAiTabChat').addEventListener('click', function () { setTab('chat'); });
    document.getElementById('obsAiTabLog').addEventListener('click', function () { setTab('log'); });
    document.getElementById('obsAiModePlan').addEventListener('click', function () { setChatMode('plan'); });
    document.getElementById('obsAiModeBuild').addEventListener('click', function () { setChatMode('build'); });
    document.getElementById('obsLogUndoBtn').addEventListener('click', function () {
      if (window.ObsidianFreeplan) window.ObsidianFreeplan.undo();
      renderLog();
    });
    document.getElementById('obsLogRedoBtn').addEventListener('click', function () {
      if (window.ObsidianFreeplan) window.ObsidianFreeplan.redo();
      renderLog();
    });

    const form = document.getElementById('obsAiForm');
    const promptEl = document.getElementById('obsAiPrompt');
    promptEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        form.dispatchEvent(new Event('submit', { cancelable: true }));
      }
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      sendPrompt();
    });

    window.addEventListener('obsidian-history-changed', function () {
      if (chatState.open) renderLog();
    });
  }

  function setChatMode(mode) {
    chatState.chatMode = mode === 'plan' ? 'plan' : 'build';
    const pBtn = document.getElementById('obsAiModePlan');
    const bBtn = document.getElementById('obsAiModeBuild');
    if (pBtn) pBtn.className = 'bp-btn' + (chatState.chatMode === 'plan' ? ' cyan' : '');
    if (bBtn) bBtn.className = 'bp-btn' + (chatState.chatMode === 'build' ? ' purple' : '');
    const inp = document.getElementById('obsAiPrompt');
    if (inp) {
      inp.placeholder = chatState.chatMode === 'plan'
        ? 'Ask for a plan or logic analysis (text only, does not edit canvas)...'
        : 'Write a build instruction (applies cards & edges directly to canvas)...';
    }
  }

  function setTab(tab) {
    chatState.tab = tab;
    document.getElementById('obsAiTabChat').classList.toggle('active', tab === 'chat');
    document.getElementById('obsAiTabLog').classList.toggle('active', tab === 'log');
    document.getElementById('obsAiChatPane').hidden = tab !== 'chat';
    document.getElementById('obsAiLogPane').hidden = tab !== 'log';
    if (tab === 'log') renderLog();
  }

  function appendMessage(role, html) {
    const box = document.getElementById('obsAiMessages');
    if (!box) return null;
    const div = document.createElement('div');
    div.className = 'obs-ai-msg obs-ai-msg-' + role;
    div.innerHTML = html;
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  async function sendPrompt() {
    if (chatState.busy) return;
    const input = document.getElementById('obsAiPrompt');
    const sendBtn = document.getElementById('obsAiSendBtn');
    const prompt = (input.value || '').trim();
    if (!prompt) return;

    input.value = '';
    chatState.busy = true;
    sendBtn.disabled = true;
    sendBtn.textContent = '...';

    appendMessage('user', esc(prompt));
    const loadingEl = appendMessage('sys', '⏳ ' + esc(chatState.model) + ' is thinking...');

    try {
      const summary = window.ObsidianFreeplan && window.ObsidianFreeplan.getCanvasSummary
        ? window.ObsidianFreeplan.getCanvasSummary()
        : { path: 'untitled.canvas', nodes: [], edges: [] };

      const res = await fetch('/api/obsidian/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt,
          model: chatState.model,
          chatMode: chatState.chatMode,
          canvasSummary: summary,
          history: chatState.messages.slice(-6)
        })
      });
      const data = await res.json();
      if (loadingEl) loadingEl.remove();

      if (!res.ok || !data.ok) {
        appendMessage('err', '❌ Error: ' + esc(data.error || ('HTTP ' + res.status)));
        return;
      }

      chatState.messages.push({ role: 'user', content: prompt });
      chatState.messages.push({ role: 'assistant', content: data.reply || '' });

      let appliedInfo = { applied: 0, summaries: [] };
      if (Array.isArray(data.ops) && data.ops.length && window.ObsidianFreeplan && window.ObsidianFreeplan.applyAiOps) {
        appliedInfo = await window.ObsidianFreeplan.applyAiOps(data.ops, data.model || chatState.model);
      }

      let html = '';
      if (data.think) {
        html += '<details class="obs-ai-think"><summary>💭 Reasoning (&lt;think&gt;)</summary><pre>' + esc(data.think) + '</pre></details>';
      }
      const sec = typeof data.durationMs === 'number' ? (' <span style="opacity:.65;font-size:11px;">(⏱️ ' + (data.durationMs / 1000).toFixed(1) + 's)</span>') : '';
      html += '<div class="obs-ai-reply">' + esc(data.reply || 'Done.') + sec + '</div>';
      if (appliedInfo.applied > 0) {
        html += '<div class="obs-ai-ops">⚡ Applied ' + appliedInfo.applied + ' op(s): ' + esc(appliedInfo.summaries.join(' · ')) + '</div>';
        const updatedSummary = window.ObsidianFreeplan && window.ObsidianFreeplan.getCanvasSummary
          ? window.ObsidianFreeplan.getCanvasSummary()
          : null;
        if (updatedSummary && updatedSummary.canvasMermaid) {
          html += '<details class="obs-ai-think" open><summary>🔀 Updated Mermaid Output</summary><pre>' + esc(updatedSummary.canvasMermaid) + '</pre></details>';
        }
        html += '<button type="button" class="bp-btn amber obs-ai-undo-inline">↩️ Undo This Change</button>';
      }

      const msgEl = appendMessage('assistant', html);
      const undoBtn = msgEl && msgEl.querySelector('.obs-ai-undo-inline');
      if (undoBtn) {
        undoBtn.addEventListener('click', function () {
          if (window.ObsidianFreeplan) window.ObsidianFreeplan.undo();
          undoBtn.disabled = true;
          undoBtn.textContent = '✓ Undone';
          renderLog();
        });
      }
      renderLog();
    } catch (err) {
      if (loadingEl) loadingEl.remove();
      appendMessage('err', '❌ Connection error: ' + esc(err.message));
    } finally {
      chatState.busy = false;
      sendBtn.disabled = false;
      sendBtn.textContent = 'Send';
    }
  }

  function renderLog() {
    const listEl = document.getElementById('obsAiLogList');
    if (!listEl) return;
    const entries = window.ObsidianFreeplan && window.ObsidianFreeplan.getHistory
      ? window.ObsidianFreeplan.getHistory()
      : [];

    listEl.innerHTML = '';
    if (!entries.length) {
      listEl.innerHTML = '<li class="ucd-empty">No recorded changes yet.</li>';
      return;
    }

    entries.forEach(function (entry) {
      const li = document.createElement('li');
      li.className = 'obs-log-item' + (entry.isCurrent ? ' current' : '');
      const time = entry.ts ? new Date(entry.ts).toLocaleTimeString('en-US') : '';
      const badge = entry.actor === 'user' ? '👤 User' : entry.actor === 'system' ? '📄 System' : ('🤖 ' + entry.actor);
      li.innerHTML =
        '<div class="obs-log-meta"><span>' + esc(badge) + '</span><span>' + esc(time) + '</span></div>' +
        '<div class="obs-log-summary">' + esc(entry.summary) + '</div>' +
        (entry.isCurrent
          ? '<span class="obs-log-cur-tag">✓ Active Version</span>'
          : '<button type="button" class="bp-btn cyan obs-log-rollback">↩️ Rollback Here</button>');

      const rb = li.querySelector('.obs-log-rollback');
      if (rb) {
        rb.addEventListener('click', function () {
          if (window.ObsidianFreeplan) window.ObsidianFreeplan.rollbackTo(entry.id);
          renderLog();
        });
      }
      listEl.appendChild(li);
    });
  }

  const ObsidianAiChatUI = {
    open: function () {
      buildDrawer();
      const d = document.getElementById('obsAiDrawer');
      if (d) d.hidden = false;
      chatState.open = true;
      renderLog();
    },
    close: function () {
      const d = document.getElementById('obsAiDrawer');
      if (d) d.hidden = true;
      chatState.open = false;
    },
    toggle: function () {
      if (chatState.open) this.close();
      else this.open();
    }
  };

  window.ObsidianAiChatUI = ObsidianAiChatUI;
})(window, document);
