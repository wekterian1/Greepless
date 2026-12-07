// Greepless — Interactive Canvas Live Flow Runner & Quick Task Injector
(function (window, document) {
  "use strict";

  var timer = null;
  var running = false;
  var steps = []; // [{ nodeId, incomingEdgeId }]
  var curIdx = -1;

  function getStudio() {
    return window.BP_UML_STUDIO || null;
  }

  function buildExecutionOrder(state, startId) {
    var nodes = (state && Array.isArray(state.nodes)) ? state.nodes : [];
    var edges = (state && Array.isArray(state.edges)) ? state.edges : [];
    if (!nodes.length) return [];

    var nodeMap = {};
    var inDeg = {};
    var outEdges = {};
    nodes.forEach(function (n) {
      nodeMap[n.id] = n;
      inDeg[n.id] = 0;
      outEdges[n.id] = [];
    });
    edges.forEach(function (e) {
      if (nodeMap[e.from] && nodeMap[e.to]) {
        outEdges[e.from].push(e);
        inDeg[e.to] = (inDeg[e.to] || 0) + 1;
      }
    });

    var visited = {};
    var order = [];
    var queue = [];

    if (startId && nodeMap[startId]) {
      queue.push({ nodeId: startId, incomingEdgeId: null });
      visited[startId] = true;
    } else {
      var connectedRoots = nodes.filter(function (n) { return (inDeg[n.id] || 0) === 0 && (outEdges[n.id] || []).length > 0; });
      var roots = connectedRoots.length ? connectedRoots : nodes.filter(function (n) { return (inDeg[n.id] || 0) === 0; });
      (roots.length ? roots : [nodes[0]]).forEach(function (r) {
        if (!visited[r.id]) {
          visited[r.id] = true;
          queue.push({ nodeId: r.id, incomingEdgeId: null });
        }
      });
    }

    function drainBfs() {
      while (queue.length) {
        var cur = queue.shift();
        order.push(cur);
        var outs = outEdges[cur.nodeId] || [];
        outs.forEach(function (e) {
          if (!visited[e.to]) {
            visited[e.to] = true;
            queue.push({ nodeId: e.to, incomingEdgeId: e.id || (e.from + "->" + e.to) });
          }
        });
      }
    }

    drainBfs();
    // Append any disconnected/remaining nodes so the entire graph can be walked
    nodes.forEach(function (n) {
      if (!visited[n.id]) {
        visited[n.id] = true;
        queue.push({ nodeId: n.id, incomingEdgeId: null });
        drainBfs();
      }
    });
    return order;
  }

  function clearHighlights() {
    document.querySelectorAll(".bp-node.lf-node-active, .bp-node.lf-node-done").forEach(function (el) {
      el.classList.remove("lf-node-active", "lf-node-done");
    });
    document.querySelectorAll("#bpWires path.lf-wire-active").forEach(function (el) {
      el.classList.remove("lf-wire-active");
    });
  }

  function applyStepHighlight() {
    clearHighlights();
    if (curIdx < 0 || curIdx >= steps.length) return;
    for (var i = 0; i < curIdx; i++) {
      var prevEl = document.querySelector('.bp-node[data-node-id="' + steps[i].nodeId + '"]');
      if (prevEl) prevEl.classList.add("lf-node-done");
    }
    var cur = steps[curIdx];
    var activeEl = document.querySelector('.bp-node[data-node-id="' + cur.nodeId + '"]');
    if (activeEl) activeEl.classList.add("lf-node-active");

    // Highlight outgoing wires from previous step or into current step
    var prevId = curIdx > 0 ? steps[curIdx - 1].nodeId : null;
    document.querySelectorAll("#bpWires path").forEach(function (p) {
      var from = p.getAttribute("data-from");
      var to = p.getAttribute("data-to");
      if (to === cur.nodeId || (prevId && from === prevId && to === cur.nodeId)) {
        p.classList.add("lf-wire-active");
      }
    });
  }

  function syncBarUI() {
    var bar = document.getElementById("stLiveFlowBar");
    var btnTop = document.getElementById("stBtnLiveFlow");
    var playBtn = document.getElementById("lfPlayPauseBtn");
    var statusEl = document.getElementById("lfStatusText");
    var targetEl = document.getElementById("lfTaskTarget");
    if (btnTop) btnTop.classList.toggle("active", bar && !bar.hidden);
    if (playBtn) {
      playBtn.innerHTML = running
        ? '<span class="material-symbols-outlined" aria-hidden="true">pause</span><span>Pause</span>'
        : '<span class="material-symbols-outlined" aria-hidden="true">play_arrow</span><span>Play</span>';
    }
    var cur = (curIdx >= 0 && curIdx < steps.length) ? steps[curIdx] : null;
    if (statusEl) {
      statusEl.textContent = cur
        ? ("Step " + (curIdx + 1) + "/" + steps.length + " · " + cur.nodeId)
        : (steps.length ? ("Ready · " + steps.length + " nodes") : "No nodes");
    }
    if (targetEl) {
      targetEl.textContent = cur ? cur.nodeId : "Selected / Entry";
    }
  }

  function stepForward() {
    var studio = getStudio();
    if (!studio) return;
    var st = studio.getState();
    if (!steps.length) {
      var sel = studio.getSelectedIds ? studio.getSelectedIds() : [];
      steps = buildExecutionOrder(st, sel && sel.length ? sel[0] : null);
      curIdx = -1;
    }
    if (!steps.length) { syncBarUI(); return; }
    curIdx = (curIdx + 1) % steps.length;
    applyStepHighlight();
    syncBarUI();
  }

  function play() {
    if (running) return;
    running = true;
    stepForward();
    timer = setInterval(function () {
      if (!running) return;
      stepForward();
    }, 850);
    syncBarUI();
  }

  function pause() {
    running = false;
    if (timer) { clearInterval(timer); timer = null; }
    syncBarUI();
  }

  function stop(hideBar) {
    pause();
    steps = [];
    curIdx = -1;
    clearHighlights();
    var bar = document.getElementById("stLiveFlowBar");
    var form = document.getElementById("lfTaskForm");
    if (form) form.hidden = true;
    if (hideBar && bar) bar.hidden = true;
    syncBarUI();
  }

  function openLiveFlow(autoPlay) {
    var bar = document.getElementById("stLiveFlowBar");
    if (!bar) return;
    bar.hidden = false;
    var studio = getStudio();
    if (studio) {
      var sel = studio.getSelectedIds ? studio.getSelectedIds() : [];
      steps = buildExecutionOrder(studio.getState(), sel && sel.length ? sel[0] : null);
      curIdx = -1;
    }
    syncBarUI();
    if (autoPlay) play();
  }

  function addTaskForCurrentStep() {
    var studio = getStudio();
    if (!studio) return;
    var st = studio.getState();
    var titleInp = document.getElementById("lfTaskTitle");
    var prioSel = document.getElementById("lfTaskPrio");
    var title = titleInp ? titleInp.value.trim() : "";
    if (!title) return;
    var prio = prioSel ? prioSel.value : "P0";
    var cur = (curIdx >= 0 && curIdx < steps.length) ? steps[curIdx] : null;
    var sel = studio.getSelectedIds ? studio.getSelectedIds() : [];
    var targetId = (cur && cur.nodeId) || (sel && sel[0]) || (st.nodes[0] && st.nodes[0].id) || "";
    var targetNode = (st.nodes || []).find(function (n) { return n.id === targetId; });

    st.regions = Array.isArray(st.regions) ? st.regions : [];
    st.regions.push({
      id: "REG_LF_" + Date.now().toString(36).slice(-4),
      title: title,
      priority: prio,
      order: st.regions.length + 1,
      included: true,
      mode: "additive",
      x: targetNode ? Math.max(20, (targetNode.x || 100) - 20) : 80,
      y: targetNode ? Math.max(20, (targetNode.y || 100) - 20) : 80,
      w: 280,
      h: 170,
      targetNodeIds: targetId ? [targetId] : [],
      comment: title,
      attachments: []
    });
    studio.setState(st);
    if (titleInp) titleInp.value = "";
    var form = document.getElementById("lfTaskForm");
    if (form) form.hidden = true;
    applyStepHighlight();
    syncBarUI();
  }

  function bindUI() {
    var btnTop = document.getElementById("stBtnLiveFlow");
    var playBtn = document.getElementById("lfPlayPauseBtn");
    var stepBtn = document.getElementById("lfStepBtn");
    var stopBtn = document.getElementById("lfStopBtn");
    var addTaskToggle = document.getElementById("lfAddTaskToggle");
    var form = document.getElementById("lfTaskForm");
    var saveTaskBtn = document.getElementById("lfSaveTaskBtn");
    var titleInp = document.getElementById("lfTaskTitle");

    if (btnTop) {
      btnTop.addEventListener("click", function () {
        var bar = document.getElementById("stLiveFlowBar");
        if (bar && !bar.hidden) stop(true);
        else openLiveFlow(true);
      });
    }
    if (playBtn) playBtn.addEventListener("click", function () { if (running) pause(); else play(); });
    if (stepBtn) stepBtn.addEventListener("click", function () { pause(); stepForward(); });
    if (stopBtn) stopBtn.addEventListener("click", function () { stop(true); });
    if (addTaskToggle && form) {
      addTaskToggle.addEventListener("click", function () {
        pause();
        form.hidden = !form.hidden;
        if (!form.hidden && titleInp) titleInp.focus();
      });
    }
    if (saveTaskBtn) saveTaskBtn.addEventListener("click", addTaskForCurrentStep);
    if (titleInp) {
      titleInp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); addTaskForCurrentStep(); }
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindUI);
  else bindUI();

  window.GreeplessLiveFlow = {
    open: openLiveFlow,
    play: play,
    pause: pause,
    step: stepForward,
    stop: stop,
    buildExecutionOrder: buildExecutionOrder
  };
})(window, document);
