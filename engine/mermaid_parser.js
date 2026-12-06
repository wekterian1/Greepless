// BlueprintUMLDiagram — Bidirectional Mermaid Flowchart Exporter & Importer
// Supports flowchart LR / TD export with status & priority styling, and parses Mermaid flowcharts back into Blueprint nodes & edges.
(function (global) {
  "use strict";

  function sanitizeId(raw, fallback) {
    var s = String(raw || "").replace(/[^a-zA-Z0-9_]/g, "_").replace(/^_+/, "");
    return s || fallback || "NODE_1";
  }

  function exportMermaid(state, sortedRegions, direction) {
    var dir = direction === "TD" ? "TD" : "LR";
    var lines = ["flowchart " + dir];
    var statusStyle = {
      done: "fill:#14532D,stroke:#22C55E,color:#DCFCE7",
      partial: "fill:#713F12,stroke:#FACC15,color:#FEF9C3",
      broken: "fill:#7F1D1D,stroke:#EF4444,color:#FEE2E2",
      planned: "fill:#1E293B,stroke:#94A3B8,color:#E2E8F0"
    };

    var nodes = Array.isArray(state.nodes) ? state.nodes : [];
    var edges = Array.isArray(state.edges) ? state.edges : [];
    var regs = Array.isArray(sortedRegions) ? sortedRegions : [];

    nodes.forEach(function (n) {
      var safeLbl = String(n.title || n.id).replace(/"/g, "'");
      lines.push("  " + sanitizeId(n.id) + '["' + safeLbl + '"]');
    });

    edges.forEach(function (e) {
      var lbl = e.label ? ("|" + String(e.label).replace(/\|/g, "/") + "| ") : "";
      lines.push("  " + sanitizeId(e.from) + " --> " + lbl + sanitizeId(e.to));
    });

    regs.forEach(function (r, idx) {
      var cid = "C" + (idx + 1);
      var modeTag = r.mode === "fix" ? "FIX" : "ADD";
      var safeT = String(r.title || r.comment || "Comment").replace(/"/g, "'").slice(0, 42);
      lines.push("  " + cid + '{{"' + r.priority + " #" + (idx + 1) + " " + modeTag + ": " + safeT + '"}}');
      var targets = Array.isArray(r.targetNodeIds) ? r.targetNodeIds : [];
      targets.forEach(function (tid) {
        lines.push("  " + cid + " -.-> " + sanitizeId(tid));
      });
    });

    nodes.forEach(function (n) {
      lines.push("  style " + sanitizeId(n.id) + " " + (statusStyle[n.status] || statusStyle.planned));
    });

    regs.forEach(function (r, idx) {
      var cid = "C" + (idx + 1);
      var rStyle = r.priority === "P0"
        ? "fill:#7F1D1D,stroke:#EF4444,color:#FFFFFF"
        : (r.priority === "P1" ? "fill:#7C2D12,stroke:#F97316,color:#FEF3C7" : "fill:#3B0764,stroke:#C084FC,color:#F3E8FF");
      lines.push("  style " + cid + " " + rStyle);
    });

    return lines.join("\n");
  }

  // Parse a Mermaid flowchart (LR / TD / TB / graph) into { direction, nodes, edges }
  function parseMermaid(rawText) {
    var text = String(rawText || "").replace(/```mermaid/gi, "").replace(/```/g, "").trim();
    var lines = text.split(/\r?\n/);
    var direction = "LR";
    var nodeMap = {};
    var nodeOrder = [];
    var edges = [];

    function ensureNode(id, label) {
      var cid = sanitizeId(id);
      if (!nodeMap[cid]) {
        nodeMap[cid] = {
          id: cid,
          title: label || cid,
          layer: "core",
          status: "planned",
          color: "#38BDF8",
          file: "",
          summary: "Imported from Mermaid diagram."
        };
        nodeOrder.push(cid);
      } else if (label && nodeMap[cid].title === cid) {
        nodeMap[cid].title = label;
      }
      return cid;
    }

    function parseToken(tok) {
      var s = String(tok || "").trim();
      var m = s.match(/^([A-Za-z0-9_]+)\s*(?:\["([^"]+)"\]|\["([^']+)"\]|\[([^\]]+)\]|\("([^"]+)"\)|\(([^)]+)\)|\{\{"([^"]+)"\}\}|\{([^}]+)\})?$/);
      if (!m) return null;
      var id = m[1];
      var lbl = m[2] || m[3] || m[4] || m[5] || m[6] || m[7] || m[8] || null;
      return { id: id, label: lbl ? lbl.replace(/^["']|["']$/g, "").trim() : null };
    }

    lines.forEach(function (rawLine) {
      var line = rawLine.trim();
      if (!line || line.startsWith("%%") || line.startsWith("style ") || line.startsWith("classDef ") || line.startsWith("class ") || line.startsWith("subgraph ") || line === "end") {
        return;
      }
      var dirMatch = line.match(/^(?:flowchart|graph)\s+(LR|RL|TD|TB)/i);
      if (dirMatch) {
        direction = (dirMatch[1].toUpperCase() === "TD" || dirMatch[1].toUpperCase() === "TB") ? "TD" : "LR";
        return;
      }

      // Edge line: A["Foo"] -->|opt| B["Bar"] or A -.-> B or A --- B
      var edgeMatch = line.match(/^(.+?)\s*(?:-->|-\.->|==>|--)\s*(?:\|([^|]+)\|\s*)?(.+)$/);
      if (edgeMatch) {
        var left = parseToken(edgeMatch[1]);
        var right = parseToken(edgeMatch[3]);
        if (left && right) {
          var fromId = ensureNode(left.id, left.label);
          var toId = ensureNode(right.id, right.label);
          if (!edges.some(function (e) { return e.from === fromId && e.to === toId; })) {
            edges.push({ from: fromId, to: toId, label: edgeMatch[2] ? edgeMatch[2].trim() : "", color: "#38BDF8" });
          }
        }
        return;
      }

      // Standalone node declaration: A["Label"]
      var single = parseToken(line);
      if (single && single.id) {
        ensureNode(single.id, single.label);
      }
    });

    // Compute clean topological column layout (BFS depth from roots)
    var inDeg = {};
    var adj = {};
    nodeOrder.forEach(function (id) { inDeg[id] = 0; adj[id] = []; });
    edges.forEach(function (e) {
      if (adj[e.from] && inDeg[e.to] != null) {
        adj[e.from].push(e.to);
        inDeg[e.to]++;
      }
    });

    var depth = {};
    var queue = [];
    nodeOrder.forEach(function (id) {
      if (inDeg[id] === 0) { depth[id] = 0; queue.push(id); }
    });
    if (!queue.length && nodeOrder.length) { depth[nodeOrder[0]] = 0; queue.push(nodeOrder[0]); }
    while (queue.length) {
      var cur = queue.shift();
      (adj[cur] || []).forEach(function (nxt) {
        var nd = (depth[cur] || 0) + 1;
        if (depth[nxt] == null || nd > depth[nxt]) {
          depth[nxt] = Math.min(nd, 8);
          queue.push(nxt);
        }
      });
    }

    var colCounts = {};
    var palette = ["#38BDF8", "#22C55E", "#F59E0B", "#A855F7", "#F97316", "#EC4899"];
    var nodes = nodeOrder.map(function (id) {
      var col = depth[id] != null ? depth[id] : 0;
      var row = colCounts[col] || 0;
      colCounts[col] = row + 1;
      var n = nodeMap[id];
      n.x = 50 + col * 300;
      n.y = 60 + row * 170;
      n.color = palette[col % palette.length];
      return n;
    });

    return { direction: direction, nodes: nodes, edges: edges };
  }

  global.BP_MERMAID = {
    exportMermaid: exportMermaid,
    parseMermaid: parseMermaid,
    sanitizeId: sanitizeId
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = global.BP_MERMAID;
  }
})(typeof window !== "undefined" ? window : globalThis);
