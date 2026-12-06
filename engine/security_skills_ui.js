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

  function runConsistencyAndTestModal() {
    var ov = document.getElementById("validateOverlay");
    var body = document.getElementById("validateBody");
    if (!ov || !body || !global.BP_UML_STUDIO) return;
    ov.classList.add("open");
    body.innerHTML = '<div class="tree-card">⏳ Running consistency &amp; Mermaid validation...</div>';
    var st = global.BP_UML_STUDIO.getState();
    var lastR1Findings = [];

    fetch(apiBase + "/api/blueprint/validate", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ state: st })
    }).then(function (r) { return r.json(); }).then(function (d) {
      var rep = (d && d.report) || { ok: false, score: 0, issues: ["Server unreachable."], warnings: [], stats: {} };
      var detTotal = rep.issues.length + rep.warnings.length;
      body.innerHTML =
        '<div class="tree-grid">' +
          '<div class="tree-card" style="border-color:' + (rep.ok ? "#22c55e" : "#ef4444") + ';">' +
            '<h3 class="sec-title ' + (rep.ok ? "green" : "amber") + '">🧪 Deterministic Architecture &amp; Mermaid Check — Score: ' + rep.score + '/100</h3>' +
            '<div style="font-size:12px;color:#cbd5e1;margin-bottom:8px;">Nodes: <strong>' + (rep.stats.nodes || 0) + '</strong> · Wires: <strong>' + (rep.stats.edges || 0) + '</strong> · Shielded (🟢): <strong>' + (rep.stats.shieldLocked || 0) + "</strong></div>" +
            '<div style="font-size:12px;color:#fca5a5;">' + (rep.issues.length ? rep.issues.map(function (x) { return "❌ " + esc(x); }).join("<br>") : "✅ No critical inconsistencies!") + "</div>" +
            '<div style="font-size:12px;color:#fde047;margin-top:6px;">' + (rep.warnings.length ? rep.warnings.map(function (x) { return "⚠️ " + esc(x); }).join("<br>") : "✅ No warnings!") + "</div>" +
            (detTotal > 0 ? '<div style="margin-top:10px;"><button type="button" id="btnPushDetToQueue" class="bp-btn amber">🔥 Add These ' + detTotal + ' Finding(s) to Priority Queue</button></div>' : "") +
          "</div>" +
          '<div class="tree-card" style="border-color:#a855f7;">' +
            '<h3 class="sec-title purple">🧠 DeepSeek R1 / Qwen3 Local Architecture Audit</h3>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:6px;">' +
              '<select id="selValModel" class="bp-select-top">' +
                '<option value="cloud:gemini-4-neon">☁️ Antigravity: Gemini 4 Neon (agy CLI)</option>' +
                '<option value="cloud:gemini-4-hydrogen">☁️ Antigravity: Gemini 4 Hydrogen (agy CLI)</option>' +
                '<option value="API_DEEPSEEK_R1">🧠 DeepSeek R1 8B (deepseek-r1:8b)</option>' +
                '<option value="API_OLLAMA_LOGIC">🧠 Qwen3 8B (qwen3:8b — Installed)</option>' +
                '<option value="API_OLLAMA_CODER">🦙 Qwen2.5-Coder 7B (Installed)</option>' +
              "</select>" +
              '<button type="button" id="btnRunR1Audit" class="bp-btn purple">▶ Audit with R1</button>' +
            "</div>" +
            '<label class="layer-chk" style="margin-bottom:8px;"><input type="checkbox" id="chkAutoQueueR1" checked> 🔥 Automatically add findings to AI Priority Queue when audit finishes</label>' +
            '<pre id="r1AuditOut" style="margin:0;background:#070d19;border:1px solid #334155;border-radius:8px;padding:8px;font-size:11.5px;color:#e9d5ff;min-height:130px;max-height:220px;overflow:auto;white-space:pre-wrap;">Click "▶ Audit with R1" to send the current Mermaid diagram to your local R1/Qwen3 model for a consistency audit.</pre>' +
            '<div id="r1QueueActions" style="margin-top:8px;display:none;gap:6px;flex-wrap:wrap;">' +
              '<button type="button" id="btnPushR1ToQueue" class="bp-btn green">🔥 Add R1 Findings to Priority Queue</button>' +
            "</div>" +
          "</div>" +
        "</div>";

      var btnDet = document.getElementById("btnPushDetToQueue");
      if (btnDet) {
        btnDet.onclick = function () {
          var detFindings = rep.issues.map(function (x) { return { title: "🧪 Error: " + x.slice(0, 62), priority: "P0", mode: "fix", targetNodeIds: [], comment: x }; })
            .concat(rep.warnings.map(function (x) { return { title: "🧪 Warning: " + x.slice(0, 60), priority: "P1", mode: "fix", targetNodeIds: [], comment: x }; }));
          pushFindingsToPriorityQueue(detFindings);
        };
      }

      document.getElementById("btnPushR1ToQueue").onclick = function () {
        pushFindingsToPriorityQueue(lastR1Findings);
      };

      document.getElementById("btnRunR1Audit").onclick = function () {
        var rid = document.getElementById("selValModel").value;
        var out = document.getElementById("r1AuditOut");
        var actBar = document.getElementById("r1QueueActions");
        out.textContent = "⏳ Local model is reasoning and auditing the architecture...";
        actBar.style.display = "none";
        var curSt = global.BP_UML_STUDIO.getState();
        var md = global.BP_UML_STUDIO.generateCompiledMarkdown();
        var prompt =
          "Think briefly (at most 3 sentences) and immediately return the top 2-3 missing items or risks in the Blueprint diagram below as a valid JSON array ONLY: " +
          '[{"priority":"P0","mode":"fix","title":"Short title","targetNodeIds":["NODE_ID"],"comment":"Clear English fix instruction"}]\n\n' + md;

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
          lastR1Findings = parseAuditFindings(answerText, curSt.nodes);
          out.textContent = "✅ (" + res.latencyMs + "ms · " + lastR1Findings.length + " finding(s) extracted)\n\n" + res.outputText;
          if (lastR1Findings.length) {
            actBar.style.display = "flex";
            document.getElementById("btnPushR1ToQueue").textContent = "🔥 Add " + lastR1Findings.length + " R1 Finding(s) to Priority Queue";
            var autoChk = document.getElementById("chkAutoQueueR1");
            if (autoChk && autoChk.checked) {
              pushFindingsToPriorityQueue(lastR1Findings);
            }
          }
        });
      };
    }).catch(function (err) {
      var nodes = (st && Array.isArray(st.nodes)) ? st.nodes : [];
      var edges = (st && Array.isArray(st.edges)) ? st.edges : [];
      var shielded = nodes.filter(function (n) { return n.status === "done"; }).length;
      body.innerHTML =
        '<div class="tree-card" style="border-color:#f59e0b;">' +
          '<h3 class="sec-title amber">⚠️ Server Validation Unavailable (Offline / Fallback Summary)</h3>' +
          '<div style="font-size:12px;color:#fca5a5;margin-bottom:8px;">' + esc((err && err.message) || "Could not reach /api/blueprint/validate. Make sure node BlueprintUMLDiagram/server.js is running.") + '</div>' +
          '<div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">Local Canvas Summary — Nodes: <strong>' + nodes.length + '</strong> · Wires: <strong>' + edges.length + '</strong> · Shielded (🟢): <strong>' + shielded + '</strong></div>' +
          '<button type="button" id="btnRetryValidate" class="bp-btn cyan">↻ Retry Validation</button>' +
        '</div>';
      var retryBtn = document.getElementById("btnRetryValidate");
      if (retryBtn) retryBtn.onclick = runConsistencyAndTestModal;
    });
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
