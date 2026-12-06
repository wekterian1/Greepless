// BlueprintUMLDiagram — Security Policy, Web Fetch, Skill Downloader & Consistency/R1 Auditor UI
(function (global) {
  "use strict";

  var apiBase = (typeof location !== "undefined" && location.protocol === "file:") ? "http://127.0.0.1:4173" : "";
  var curTab = "security";
  var policy = { allowInternet: false, allowSkillDownload: false, allowedDomains: [], maxResponseKb: 256, timeoutMs: 15000 };
  var skills = [];
  var lastWebContent = "";

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toast(msg) {
    var el = document.getElementById("bpToast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove("show"); }, 3000);
  }

  function loadAll() {
    return Promise.all([
      fetch(apiBase + "/api/security").then(function (r) { return r.json(); }).catch(function () { return null; }),
      fetch(apiBase + "/api/skills").then(function (r) { return r.json(); }).catch(function () { return null; })
    ]).then(function (res) {
      if (res[0] && res[0].ok && res[0].policy) policy = res[0].policy;
      if (res[1] && res[1].ok && Array.isArray(res[1].skills)) skills = res[1].skills;
    });
  }

  function renderSecModal() {
    var body = document.getElementById("secSkillsBody");
    if (!body) return;
    document.querySelectorAll("[data-sec-tab]").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-sec-tab") === curTab);
    });

    if (curTab === "security") {
      body.innerHTML =
        '<div class="tree-card">' +
          '<h3 class="sec-title amber">🛡️ Security &amp; Network Permission Policy (saves/blueprint/security_policy.json)</h3>' +
          '<div style="display:flex;flex-direction:column;gap:8px;max-width:680px;">' +
            '<label class="layer-chk"><input type="checkbox" id="chkAllowNet"' + (policy.allowInternet ? " checked" : "") + '> 🌐 Allow Internet / Web Content Fetching (allowInternet)</label>' +
            '<label class="layer-chk"><input type="checkbox" id="chkAllowSkill"' + (policy.allowSkillDownload ? " checked" : "") + '> 📚 Allow Downloading Skill (.md) Files from URL (allowSkillDownload)</label>' +
            '<div><label class="insp-label">Allowed Domains (1 domain per line — SSRF protected)</label>' +
              '<textarea id="txtAllowedDomains" class="insp-code" style="min-height:90px;">' + esc((policy.allowedDomains || []).join("\n")) + "</textarea></div>" +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
              '<div><label class="insp-label">Max Response Size (KB)</label><input id="numMaxKb" type="number" class="insp-input" value="' + esc(policy.maxResponseKb || 256) + '"></div>' +
              '<div><label class="insp-label">Timeout (ms)</label><input id="numTimeoutMs" type="number" class="insp-input" value="' + esc(policy.timeoutMs || 15000) + '"></div>' +
            "</div>" +
            '<div><button type="button" id="btnSavePolicy" class="bp-btn green">💾 Save Security Settings</button></div>' +
          "</div>" +
        "</div>";

      document.getElementById("btnSavePolicy").onclick = function () {
        var next = {
          allowInternet: document.getElementById("chkAllowNet").checked,
          allowSkillDownload: document.getElementById("chkAllowSkill").checked,
          allowedDomains: document.getElementById("txtAllowedDomains").value.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean),
          maxResponseKb: Number(document.getElementById("numMaxKb").value) || 256,
          timeoutMs: Number(document.getElementById("numTimeoutMs").value) || 15000
        };
        fetch(apiBase + "/api/security", {
          method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next)
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d && d.ok) { policy = d.policy; toast("✅ Security policy saved to disk!"); }
        });
      };
      return;
    }

    if (curTab === "skills") {
      var listHtml = skills.length ? skills.map(function (s) {
        return '<div class="attach-item" style="justify-content:space-between;align-items:flex-start;padding:8px;">' +
          '<div><strong>📄 ' + esc(s.name) + '</strong> <span style="color:#94a3b8;">(' + Math.round((s.size || 0) / 1024 * 10) / 10 + ' KB)</span>' +
          '<div style="color:#cbd5e1;font-size:11px;margin-top:3px;font-family:Consolas,monospace;">' + esc(s.preview) + "</div></div>" +
          '<button type="button" class="bp-btn red" data-del-skill="' + esc(s.name) + '" style="padding:2px 7px;">🗑️</button>' +
        "</div>";
      }).join("") : '<div class="q-meta">No saved Skill (.md) files yet.</div>';

      body.innerHTML =
        '<div class="tree-grid">' +
          '<div class="tree-card">' +
            '<h3 class="sec-title cyan">⬇️ Download Skill File from URL</h3>' +
            '<p style="font-size:11.5px;color:#94a3b8;margin:0 0 8px;">Both <code>allowInternet</code> and <code>allowSkillDownload</code> must be enabled in Security Settings.</p>' +
            '<div style="display:flex;flex-direction:column;gap:6px;">' +
              '<input id="inpSkillUrl" class="insp-input" placeholder="https://raw.githubusercontent.com/.../SKILL.md">' +
              '<input id="inpSkillSaveName" class="insp-input" placeholder="Target filename (e.g. deepseek_audit_skill.md)">' +
              '<button type="button" id="btnDlSkill" class="bp-btn cyan">⬇️ Download Skill (saves/skills/)</button>' +
            "</div>" +
            '<h3 class="sec-title green" style="margin-top:14px;">✍️ Create New Local Skill</h3>' +
            '<div style="display:flex;flex-direction:column;gap:6px;">' +
              '<input id="inpLocalSkillName" class="insp-input" placeholder="example_skill.md">' +
              '<textarea id="txtLocalSkillBody" class="insp-code" style="min-height:90px;" placeholder="# Skill Instructions\n- Rules..."></textarea>' +
              '<button type="button" id="btnCreateSkill" class="bp-btn green">💾 Save Local Skill</button>' +
            "</div>" +
          "</div>" +
          '<div class="tree-card">' +
            '<h3 class="sec-title amber">📚 Installed Skill Files (' + skills.length + ')</h3>' +
            '<div class="attach-list">' + listHtml + "</div>" +
          "</div>" +
        "</div>";

      document.getElementById("btnDlSkill").onclick = function () {
        var u = document.getElementById("inpSkillUrl").value.trim();
        var n = document.getElementById("inpSkillSaveName").value.trim();
        if (!u) { toast("⚠️ Enter a Skill URL!"); return; }
        fetch(apiBase + "/api/skills/download", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: u, name: n })
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d && d.ok) { skills = d.skills || []; renderSecModal(); toast("✅ Skill downloaded: " + d.skill.name); }
          else toast("🛡️ " + ((d && d.error) || "Download failed"));
        });
      };

      document.getElementById("btnCreateSkill").onclick = function () {
        var n = document.getElementById("inpLocalSkillName").value.trim();
        var c = document.getElementById("txtLocalSkillBody").value;
        if (!n) { toast("⚠️ Enter a filename!"); return; }
        fetch(apiBase + "/api/skills", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: n, content: c })
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (d && d.ok) { skills = d.skills || []; renderSecModal(); toast("✅ Skill saved: " + d.skill.name); }
        });
      };

      body.querySelectorAll("[data-del-skill]").forEach(function (b) {
        b.onclick = function () {
          var n = b.getAttribute("data-del-skill");
          fetch(apiBase + "/api/skills/" + encodeURIComponent(n), { method: "DELETE" })
            .then(function (r) { return r.json(); }).then(function (d) {
              if (d && d.ok) { skills = d.skills || []; renderSecModal(); toast("🗑️ Skill deleted: " + n); }
            });
        };
      });
      return;
    }

    // Web Fetch & R1 Analyze Tab
    body.innerHTML =
      '<div class="tree-card">' +
        '<h3 class="sec-title green">🌐 Fetch Web Content &amp; Adapt to Blueprint with DeepSeek R1 / Local AI</h3>' +
        '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
          '<input id="inpWebUrl" class="insp-input" placeholder="https://raw.githubusercontent.com/... (from allowed domains)">' +
          '<button type="button" id="btnFetchWeb" class="bp-btn cyan">🌐 Fetch Content</button>' +
        "</div>" +
        '<textarea id="txtWebPreview" class="insp-code" style="min-height:140px;" placeholder="Fetched web content will appear here...">' + esc(lastWebContent) + "</textarea>" +
        '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center;">' +
          '<select id="selAuditRunner" class="bp-select-top">' +
            '<option value="API_DEEPSEEK_R1">🧠 DeepSeek R1 8B (deepseek-r1:8b)</option>' +
            '<option value="API_OLLAMA_LOGIC">🧠 Qwen3 8B (qwen3:8b)</option>' +
            '<option value="API_OLLAMA_CODER">🦙 Qwen2.5-Coder 7B</option>' +
          "</select>" +
          '<button type="button" id="btnWebSummarizeAi" class="bp-btn purple">🧠 Summarize &amp; Suggest Tasks with Local AI</button>' +
        "</div>" +
        '<pre id="webAiResult" style="display:none;margin:8px 0 0;background:#070d19;border:1px solid #334155;border-radius:8px;padding:8px;font-size:11.5px;color:#fef08a;max-height:200px;overflow:auto;white-space:pre-wrap;"></pre>' +
      "</div>";

    document.getElementById("btnFetchWeb").onclick = function () {
      var u = document.getElementById("inpWebUrl").value.trim();
      if (!u) return;
      fetch(apiBase + "/api/web/fetch", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: u })
      }).then(function (r) { return r.json(); }).then(function (d) {
        if (d && d.ok) {
          lastWebContent = d.content || "";
          document.getElementById("txtWebPreview").value = lastWebContent;
          toast("✅ Web content fetched (" + d.bytes + " bytes)");
        } else {
          toast("🛡️ " + ((d && d.error) || "Fetch failed"));
        }
      });
    };

    document.getElementById("btnWebSummarizeAi").onclick = function () {
      var runnerId = document.getElementById("selAuditRunner").value;
      var txt = document.getElementById("txtWebPreview").value.slice(0, 6000);
      var out = document.getElementById("webAiResult");
      out.style.display = "block"; out.textContent = "⏳ Local model is analyzing...";
      var prompt = "Review the external documentation/web content below and suggest 3 concise improvements tailored to the current Blueprint architecture:\n\n" + txt;
      global.BP_API_STUDIO.runApiById(runnerId, prompt).then(function (d) {
        out.textContent = d.ok ? d.outputText : ("❌ " + (d.error || "No response from model. Is Ollama running and the model installed?"));
      });
    };
  }

  function parseAuditFindings(rawText, existingNodes) {
    var text = String(rawText || "").trim();
    if (!text) return [];
    // Guard: if an Ollama envelope slipped in, unwrap its response/thinking cleanly!
    if (text.startsWith("{") && text.indexOf('"model"') !== -1 && text.indexOf('"created_at"') !== -1) {
      try {
        var env = JSON.parse(text);
        text = String(env.response || env.thinking || "").trim();
      } catch (e) {}
    }
    if (!text) return [];
    var nodeIds = (existingNodes || []).map(function (n) { return n.id; });
    var findings = [];

    function detectTargets(str) {
      var hits = [];
      nodeIds.forEach(function (id) {
        if (id && new RegExp("\\b" + id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(str)) {
          hits.push(id);
        }
      });
      return hits;
    }

    function detectPrio(str, idx) {
      var m = str.match(/\b(P0|P1|P2|P3)\b/i);
      if (m) return m[1].toUpperCase();
      if (/critical|security|broken|error|crash|risk|vulnerab/i.test(str)) return "P0";
      if (/missing|warning|cycle|loop|connection|performance|orphan/i.test(str)) return "P1";
      return idx === 0 ? "P1" : "P2";
    }

    // 1) Try JSON array inside response first
    var jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      try {
        var arr = JSON.parse(jsonMatch[0]);
        if (Array.isArray(arr) && arr.length) {
          arr.forEach(function (it, idx) {
            if (!it || typeof it !== "object") return;
            var title = String(it.title || it.summary || ("R1 Finding #" + (idx + 1))).slice(0, 72);
            var comment = String(it.comment || it.detail || it.fix || title);
            var targets = Array.isArray(it.targetNodeIds) && it.targetNodeIds.length
              ? it.targetNodeIds.filter(function (tid) { return nodeIds.includes(tid); })
              : detectTargets(title + " " + comment);
            findings.push({
              title: "🧠 R1: " + title,
              priority: /^P[0-3]$/i.test(String(it.priority || "")) ? String(it.priority).toUpperCase() : detectPrio(title + " " + comment, idx),
              mode: it.mode === "additive" ? "additive" : "fix",
              targetNodeIds: targets,
              comment: comment
            });
          });
        }
      } catch (e) {}
    }

    // 2) Fallback: parse Markdown headings (### Risk 1: ...) or numbered/bulleted lines
    if (!findings.length) {
      var blocks = text.split(/\n(?=#{1,4}\s|\d+\.\s|[-*]\s)/).map(function (b) { return b.trim(); }).filter(function (b) { return b.length > 14; });
      blocks.slice(0, 6).forEach(function (blk, idx) {
        var firstLine = blk.split(/\r?\n/)[0].replace(/^[#*\-\d.\s]+/, "").replace(/\*\*/g, "").trim();
        if (!firstLine || firstLine.length < 4) return;
        findings.push({
          title: "🧠 R1: " + firstLine.slice(0, 68),
          priority: detectPrio(blk, idx),
          mode: /add|new|suggest|recommend/i.test(blk) && !/error|broken|fail|risk|bug/i.test(blk) ? "additive" : "fix",
          targetNodeIds: detectTargets(blk),
          comment: blk.replace(/\*\*/g, "").slice(0, 500)
        });
      });
    }

    // 3) Single fallback if model returned a plain paragraph
    if (!findings.length && text.length > 10) {
      findings.push({
        title: "🧠 R1 Architecture Audit Finding",
        priority: detectPrio(text, 0),
        mode: "fix",
        targetNodeIds: detectTargets(text),
        comment: text.slice(0, 600)
      });
    }
    return findings;
  }

  function pushFindingsToPriorityQueue(findings) {
    if (!global.BP_UML_STUDIO || !Array.isArray(findings) || !findings.length) return 0;
    var st = global.BP_UML_STUDIO.getState();
    st.regions = Array.isArray(st.regions) ? st.regions : [];
    var added = 0;
    findings.forEach(function (f, i) {
      // Avoid exact duplicate title
      if (st.regions.some(function (r) { return r.title === f.title; })) return;
      var targetNode = (f.targetNodeIds && f.targetNodeIds.length)
        ? st.nodes.find(function (n) { return n.id === f.targetNodeIds[0]; })
        : null;
      var rid = "REG_R1_" + Date.now().toString().slice(-4) + "_" + i;
      st.regions.push({
        id: rid,
        title: f.title,
        priority: f.priority || "P1",
        order: st.regions.length + 1,
        included: true,
        mode: f.mode || "fix",
        x: targetNode ? Math.max(10, targetNode.x - 16) : (80 + (i % 3) * 270),
        y: targetNode ? Math.max(10, targetNode.y - 18) : (400 + Math.floor(i / 3) * 165),
        w: 256,
        h: 152,
        targetNodeIds: Array.isArray(f.targetNodeIds) ? f.targetNodeIds : [],
        comment: f.comment || f.title,
        attachments: []
      });
      added++;
    });
    if (added > 0) {
      global.BP_UML_STUDIO.setState(st);
      toast("🔥 Added " + added + " audit finding(s) to the AI Priority Queue!");
    } else {
      toast("ℹ️ These findings are already in the Priority Queue.");
    }
    return added;
  }

  function buildScopedPromptMarkdown(st, scope, goal) {
    var allNodes = Array.isArray(st && st.nodes) ? st.nodes : [];
    var allEdges = Array.isArray(st && st.edges) ? st.edges : [];
    var allRegions = Array.isArray(st && st.regions) ? st.regions : [];
    var scopedNodes = allNodes;

    if (scope.mode === "layers") {
      var lset = new Set((scope.layers || []).map(String));
      scopedNodes = allNodes.filter(function (n) { return lset.has(String(n.layer || "core")); });
    } else if (scope.mode === "nodes") {
      var nset = new Set((scope.nodeIds || []).map(String));
      scopedNodes = allNodes.filter(function (n) { return nset.has(String(n.id)); });
    } else if (scope.mode === "tasks") {
      var tset = new Set();
      allRegions.forEach(function (r) {
        if (r.included !== false && Array.isArray(r.targetNodeIds)) {
          r.targetNodeIds.forEach(function (id) { tset.add(String(id)); });
        }
      });
      scopedNodes = allNodes.filter(function (n) { return tset.has(String(n.id)); });
    }

    var idSet = new Set(scopedNodes.map(function (n) { return String(n.id); }));
    var scopedEdges = scope.mode === "all"
      ? allEdges
      : allEdges.filter(function (e) { return idSet.has(String(e.from)) || idSet.has(String(e.to)); });
    var scopedRegions = scope.mode === "all"
      ? allRegions
      : allRegions.filter(function (r) {
          return Array.isArray(r.targetNodeIds) && r.targetNodeIds.some(function (id) { return idSet.has(String(id)); });
        });

    var lines = [
      "# Scoped Blueprint Audit Context",
      "- **Audit Goal:** " + goal,
      "- **Scope Mode:** " + scope.mode + " (" + scopedNodes.length + " of " + allNodes.length + " nodes)",
      "",
      "## Scoped Nodes",
      scopedNodes.length
        ? scopedNodes.map(function (n) {
            return "- `" + n.id + "` [" + (n.layer || "core") + ", status=" + (n.status || "planned") + "] " + (n.title || "") + (n.file ? " (`" + n.file + "`)" : "");
          }).join("\n")
        : "_No nodes matched the selected scope._",
      "",
      "## Scoped Connections",
      scopedEdges.length
        ? scopedEdges.map(function (e) {
            return "- `" + e.from + "` --> `" + e.to + "`" + (e.label ? " (" + e.label + ")" : "");
          }).join("\n")
        : "_No connections in scope._"
    ];
    if (scopedRegions.length) {
      lines.push("", "## Related Tasks in Scope");
      scopedRegions.forEach(function (r) {
        lines.push("- [" + (r.priority || "P1") + "] " + (r.title || "Task") + ": " + (r.comment || ""));
      });
    }
    return {
      markdown: lines.join("\n"),
      scopedNodes: scopedNodes,
      scopedEdges: scopedEdges
    };
  }

  function runConsistencyAndTestModal() {
    var ov = document.getElementById("validateOverlay");
    var body = document.getElementById("validateBody");
    if (!ov || !body || !global.BP_UML_STUDIO) return;
    ov.classList.add("open");

    var st = global.BP_UML_STUDIO.getState();
    var allNodes = Array.isArray(st && st.nodes) ? st.nodes : [];
    var allRegions = Array.isArray(st && st.regions) ? st.regions : [];
    var lastR1Findings = [];

    // Discover unique layers present on the canvas
    var layerCounts = {};
    allNodes.forEach(function (n) {
      var l = String(n.layer || "core");
      layerCounts[l] = (layerCounts[l] || 0) + 1;
    });
    var layerNames = Object.keys(layerCounts);

    // Detect currently selected canvas nodes (if any) to offer smart pre-selection
    var preselectedIds = [];
    document.querySelectorAll(".bp-node.selected[data-node-id]").forEach(function (el) {
      var id = el.getAttribute("data-node-id");
      if (id) preselectedIds.push(id);
    });
    var defaultScopeMode = preselectedIds.length ? "nodes" : (layerNames.length ? "layers" : "all");

    var goalPresets = [
      { label: "🛡️ Security & Boundaries", text: "Check for architectural boundary violations, missing auth/validation gates, and unsafe direct data access." },
      { label: "🔗 Coupling & Orphans", text: "Find disconnected (orphan) nodes, circular dependencies, and broken wires." },
      { label: "🟢 Protected Context Safety", text: "Verify planned changes do not touch or destabilize protected (Working) modules." },
      { label: "🚀 Pre-Release Check", text: "Audit critical paths, missing connections, and P0/P1 task coverage before release." }
    ];

    body.innerHTML =
      '<div class="tree-card" style="border-color:#38bdf8;margin-bottom:10px;">' +
        '<h3 class="sec-title cyan" style="margin-bottom:8px;">🎯 Step 1: Define Audit Goal &amp; Scope</h3>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
          goalPresets.map(function (p, i) {
            return '<button type="button" class="bp-btn" data-goal-preset="' + i + '" style="font-size:11px;padding:4px 8px;">' + esc(p.label) + '</button>';
          }).join("") +
        '</div>' +
        '<div style="margin-bottom:10px;">' +
          '<label class="insp-label" for="inpAuditGoal">Audit Goal (What are you checking and why?)</label>' +
          '<input id="inpAuditGoal" class="insp-input" placeholder="e.g. Verify API layer routes don\'t bypass auth middleware..." />' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:220px 1fr;gap:10px;align-items:start;">' +
          '<div>' +
            '<label class="insp-label" for="selAuditScopeMode">Step 2: Target Scope</label>' +
            '<select id="selAuditScopeMode" class="bp-select-top" style="width:100%;">' +
              '<option value="layers"' + (defaultScopeMode === "layers" ? " selected" : "") + '>📐 By Layer</option>' +
              '<option value="nodes"' + (defaultScopeMode === "nodes" ? " selected" : "") + '>🎯 Specific Nodes</option>' +
              '<option value="tasks"' + (defaultScopeMode === "tasks" ? " selected" : "") + '>🔥 Priority Tasks Only (' + allRegions.length + ')</option>' +
              '<option value="all"' + (defaultScopeMode === "all" ? " selected" : "") + '>🌐 Entire Blueprint (' + allNodes.length + ')</option>' +
            '</select>' +
            '<div id="auditScopeCounter" style="font-size:11px;color:#94a3b8;margin-top:6px;"></div>' +
          '</div>' +
          '<div id="auditScopePicker" style="background:#070d19;border:1px solid #334155;border-radius:8px;padding:8px;max-height:110px;overflow:auto;"></div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px;">' +
          '<button type="button" id="btnRunScopedDet" class="bp-btn green">▶ Run Scoped Consistency Check</button>' +
          '<select id="selValModel" class="bp-select-top">' +
            '<option value="API_DEEPSEEK_R1">🧠 DeepSeek R1 8B (deepseek-r1:8b)</option>' +
            '<option value="API_OLLAMA_LOGIC">🧠 Qwen3 8B (qwen3:8b)</option>' +
            '<option value="API_OLLAMA_CODER">🦙 Qwen2.5-Coder 7B</option>' +
            '<option value="cloud:gemini-4-neon">☁️ Antigravity: Gemini 4 Neon (agy CLI)</option>' +
            '<option value="cloud:gemini-4-hydrogen">☁️ Antigravity: Gemini 4 Hydrogen (agy CLI)</option>' +
          '</select>' +
          '<button type="button" id="btnRunR1Audit" class="bp-btn purple">🧠 Run Scoped AI Audit</button>' +
          '<label class="layer-chk" style="margin:0;"><input type="checkbox" id="chkAutoQueueR1"> Auto-add AI findings to Queue</label>' +
        '</div>' +
      '</div>' +
      '<div class="tree-grid">' +
        '<div id="detAuditCard" class="tree-card" style="border-color:#334155;">' +
          '<h3 class="sec-title amber">🧪 Deterministic Check (Ready)</h3>' +
          '<div style="font-size:12px;color:#94a3b8;">Set an <strong>Audit Goal</strong> and choose a <strong>Scope</strong> above, then click <strong>▶ Run Scoped Consistency Check</strong>.</div>' +
        '</div>' +
        '<div class="tree-card" style="border-color:#a855f7;">' +
          '<h3 class="sec-title purple">🧠 Scoped AI Audit Output</h3>' +
          '<pre id="r1AuditOut" style="margin:0;background:#070d19;border:1px solid #334155;border-radius:8px;padding:8px;font-size:11.5px;color:#e9d5ff;min-height:130px;max-height:220px;overflow:auto;white-space:pre-wrap;">Waiting for goal &amp; scope. Click "🧠 Run Scoped AI Audit" when ready.</pre>' +
          '<div id="r1QueueActions" style="margin-top:8px;display:none;gap:6px;flex-wrap:wrap;">' +
            '<button type="button" id="btnPushR1ToQueue" class="bp-btn green">🔥 Add AI Findings to Priority Queue</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    var goalInput = document.getElementById("inpAuditGoal");
    var scopeModeSel = document.getElementById("selAuditScopeMode");
    var scopePicker = document.getElementById("auditScopePicker");
    var scopeCounter = document.getElementById("auditScopeCounter");

    body.querySelectorAll("[data-goal-preset]").forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute("data-goal-preset"));
        if (goalPresets[idx]) goalInput.value = goalPresets[idx].text;
      };
    });

    function getSelectedScope() {
      var mode = scopeModeSel.value;
      if (mode === "layers") {
        var layers = [];
        scopePicker.querySelectorAll("input[data-scope-layer]:checked").forEach(function (c) {
          layers.push(c.getAttribute("data-scope-layer"));
        });
        return { mode: "layers", layers: layers };
      }
      if (mode === "nodes") {
        var nodeIds = [];
        scopePicker.querySelectorAll("input[data-scope-node]:checked").forEach(function (c) {
          nodeIds.push(c.getAttribute("data-scope-node"));
        });
        return { mode: "nodes", nodeIds: nodeIds };
      }
      return { mode: mode };
    }

    function updateScopeCounter() {
      var sc = getSelectedScope();
      var preview = buildScopedPromptMarkdown(global.BP_UML_STUDIO.getState(), sc, goalInput.value.trim());
      scopeCounter.innerHTML = "Matched: <strong>" + preview.scopedNodes.length + " / " + allNodes.length + "</strong> nodes · <strong>" + preview.scopedEdges.length + "</strong> wires";
    }

    function renderScopePicker() {
      var mode = scopeModeSel.value;
      if (mode === "layers") {
        scopePicker.innerHTML = layerNames.length
          ? '<div style="display:flex;gap:8px;flex-wrap:wrap;">' + layerNames.map(function (l, i) {
              var checked = i < 2 ? " checked" : "";
              return '<label class="layer-chk" style="margin:0;"><input type="checkbox" data-scope-layer="' + esc(l) + '"' + checked + '> ' + esc(l) + ' (' + layerCounts[l] + ')</label>';
            }).join("") + '</div>'
          : '<div style="font-size:11.5px;color:#94a3b8;">No layers found in current graph.</div>';
      } else if (mode === "nodes") {
        scopePicker.innerHTML = allNodes.length
          ? '<div style="display:flex;gap:8px;flex-wrap:wrap;">' + allNodes.map(function (n, i) {
              var isChecked = preselectedIds.length ? preselectedIds.indexOf(n.id) !== -1 : (i < 3);
              return '<label class="layer-chk" style="margin:0;"><input type="checkbox" data-scope-node="' + esc(n.id) + '"' + (isChecked ? " checked" : "") + '> <code>' + esc(n.id) + '</code> ' + esc(n.title || "") + '</label>';
            }).join("") + '</div>'
          : '<div style="font-size:11.5px;color:#94a3b8;">No nodes on canvas.</div>';
      } else if (mode === "tasks") {
        scopePicker.innerHTML = '<div style="font-size:11.5px;color:#cbd5e1;">Checks only nodes targeted by active <strong>P0–P3</strong> tasks in the Priority Queue (' + allRegions.length + ' task region(s)).</div>';
      } else {
        scopePicker.innerHTML = '<div style="font-size:11.5px;color:#cbd5e1;">Checks all <strong>' + allNodes.length + '</strong> nodes and all connections across the entire Blueprint.</div>';
      }
      scopePicker.querySelectorAll("input[type=checkbox]").forEach(function (cb) {
        cb.onchange = updateScopeCounter;
      });
      updateScopeCounter();
    }

    scopeModeSel.onchange = renderScopePicker;
    renderScopePicker();

    function requireGoalAndScope() {
      var goal = goalInput.value.trim();
      if (!goal) {
        toast("⚠️ Define an Audit Goal first (or pick a preset above).");
        goalInput.focus();
        return null;
      }
      var scope = getSelectedScope();
      if (scope.mode === "layers" && (!scope.layers || !scope.layers.length)) {
        toast("⚠️ Select at least one layer in Scope.");
        return null;
      }
      if (scope.mode === "nodes" && (!scope.nodeIds || !scope.nodeIds.length)) {
        toast("⚠️ Select at least one node in Scope.");
        return null;
      }
      return { goal: goal, scope: scope };
    }

    document.getElementById("btnRunScopedDet").onclick = function () {
      var cfg = requireGoalAndScope();
      if (!cfg) return;
      var detCard = document.getElementById("detAuditCard");
      var curSt = global.BP_UML_STUDIO.getState();
      detCard.innerHTML = '<h3 class="sec-title cyan">⏳ Running scoped consistency check...</h3>';

      fetch(apiBase + "/api/blueprint/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: curSt, scope: cfg.scope, goal: cfg.goal })
      }).then(function (r) { return r.json(); }).then(function (d) {
        var rep = (d && d.report) || { ok: false, score: 0, issues: ["Server unreachable."], warnings: [], stats: {} };
        var detTotal = rep.issues.length + rep.warnings.length;
        var scLabel = (rep.scope && rep.scope.label) || cfg.scope.mode;
        detCard.style.borderColor = rep.ok ? "#22c55e" : "#ef4444";
        detCard.innerHTML =
          '<h3 class="sec-title ' + (rep.ok ? "green" : "amber") + '">🧪 Deterministic Check — Score: ' + rep.score + '/100</h3>' +
          '<div style="font-size:11.5px;color:#93c5fd;margin-bottom:4px;"><strong>Goal:</strong> ' + esc(cfg.goal) + '</div>' +
          '<div style="font-size:11.5px;color:#cbd5e1;margin-bottom:8px;"><strong>Scope:</strong> ' + esc(scLabel) + ' · Nodes: <strong>' + (rep.stats.nodes || 0) + '</strong> · Wires: <strong>' + (rep.stats.edges || 0) + '</strong> · Protected (🟢): <strong>' + (rep.stats.shieldLocked || 0) + '</strong></div>' +
          '<div style="font-size:12px;color:#fca5a5;">' + (rep.issues.length ? rep.issues.map(function (x) { return "❌ " + esc(x); }).join("<br>") : "✅ No critical inconsistencies in scope!") + '</div>' +
          '<div style="font-size:12px;color:#fde047;margin-top:6px;">' + (rep.warnings.length ? rep.warnings.map(function (x) { return "⚠️ " + esc(x); }).join("<br>") : "✅ No warnings in scope!") + '</div>' +
          (detTotal > 0 ? '<div style="margin-top:10px;"><button type="button" id="btnPushDetToQueue" class="bp-btn amber">🔥 Add These ' + detTotal + ' Finding(s) to Priority Queue</button></div>' : "");

        var btnDet = document.getElementById("btnPushDetToQueue");
        if (btnDet) {
          btnDet.onclick = function () {
            var detFindings = rep.issues.map(function (x) { return { title: "🧪 Error: " + x.slice(0, 62), priority: "P0", mode: "fix", targetNodeIds: [], comment: x }; })
              .concat(rep.warnings.map(function (x) { return { title: "🧪 Warning: " + x.slice(0, 60), priority: "P1", mode: "fix", targetNodeIds: [], comment: x }; }));
            pushFindingsToPriorityQueue(detFindings);
          };
        }
      }).catch(function (err) {
        detCard.style.borderColor = "#f59e0b";
        detCard.innerHTML =
          '<h3 class="sec-title amber">⚠️ Server Validation Unavailable</h3>' +
          '<div style="font-size:12px;color:#fca5a5;">' + esc((err && err.message) || "Could not reach /api/blueprint/validate.") + '</div>';
      });
    };

    document.getElementById("btnPushR1ToQueue").onclick = function () {
      pushFindingsToPriorityQueue(lastR1Findings);
    };

    document.getElementById("btnRunR1Audit").onclick = function () {
      var cfg = requireGoalAndScope();
      if (!cfg) return;
      var rid = document.getElementById("selValModel").value;
      var out = document.getElementById("r1AuditOut");
      var actBar = document.getElementById("r1QueueActions");
      out.textContent = "⏳ Auditing selected scope for goal: \"" + cfg.goal + "\"...";
      actBar.style.display = "none";

      var curSt = global.BP_UML_STUDIO.getState();
      var scopedCtx = buildScopedPromptMarkdown(curSt, cfg.scope, cfg.goal);
      var prompt =
        "You are auditing ONLY the scoped architecture subset below.\n" +
        "Audit Goal: " + cfg.goal + "\n" +
        "Stay strictly within this goal and scope. Return the top 2-3 concrete findings as a valid JSON array ONLY:\n" +
        '[{"priority":"P0","mode":"fix","title":"Short title","targetNodeIds":["NODE_ID"],"comment":"Clear fix instruction"}]\n\n' +
        scopedCtx.markdown;

      var runner = (rid.indexOf("cloud:") === 0)
        ? fetch(apiBase + "/api/obsidian/ai-chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: prompt, model: rid, chatMode: "plan", skillScope: "validate", canvasSummary: {} })
          }).then(function (r) { return r.json(); }).then(function (d) {
            return { ok: !!(d && d.ok), error: d && d.error, latencyMs: (d && d.durationMs) || 0, outputText: (d && d.reply) || "", finalAnswer: (d && d.reply) || "" };
          })
        : global.BP_API_STUDIO.runApiById(rid, prompt);

      runner.then(function (res) {
        if (!res || !res.ok) {
          out.textContent = "❌ " + ((res && res.error) || "Error") + "\n(Note: Verify that Ollama is running!)";
          return;
        }
        var answerText = res.finalAnswer || res.outputText || "";
        lastR1Findings = parseAuditFindings(answerText, scopedCtx.scopedNodes);
        out.textContent = "✅ (" + res.latencyMs + "ms · " + lastR1Findings.length + " finding(s) for selected scope)\n\n" + res.outputText;
        if (lastR1Findings.length) {
          actBar.style.display = "flex";
          document.getElementById("btnPushR1ToQueue").textContent = "🔥 Add " + lastR1Findings.length + " AI Finding(s) to Priority Queue";
          var autoChk = document.getElementById("chkAutoQueueR1");
          if (autoChk && autoChk.checked) {
            pushFindingsToPriorityQueue(lastR1Findings);
          }
        }
      }).catch(function (err) {
        out.textContent = "❌ " + ((err && err.message) || "Audit request failed.");
      });
    };
  }

  if (typeof document !== "undefined") {
    window.addEventListener("DOMContentLoaded", function () {
      var btnSec = document.getElementById("btnSecSkills");
      var btnCloseSec = document.getElementById("btnCloseSecSkills");
      if (btnSec) {
        btnSec.onclick = function () {
          document.getElementById("secSkillsOverlay").classList.add("open");
          loadAll().then(renderSecModal);
        };
      }
      if (btnCloseSec) {
        btnCloseSec.onclick = function () { document.getElementById("secSkillsOverlay").classList.remove("open"); };
      }
      document.querySelectorAll("[data-sec-tab]").forEach(function (b) {
        b.onclick = function () { curTab = b.getAttribute("data-sec-tab"); renderSecModal(); };
      });

      var btnVal = document.getElementById("btnValidateBp");
      var btnCloseVal = document.getElementById("btnCloseValidate");
      if (btnVal) btnVal.onclick = runConsistencyAndTestModal;
      if (btnCloseVal) btnCloseVal.onclick = function () { document.getElementById("validateOverlay").classList.remove("open"); };
    });
  }

  global.BP_SEC_SKILLS = { loadAll: loadAll, runConsistencyAndTestModal: runConsistencyAndTestModal };
})(typeof window !== "undefined" ? window : globalThis);
