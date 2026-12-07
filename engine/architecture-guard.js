// Greepless — Blueprint Architecture Boundary Validator
"use strict";

function checkArchitectureBoundaries(state) {
  const violations = [];
  const edges = Array.isArray(state && state.edges) ? state.edges : [];
  edges.forEach(function (e) {
    const from = String(e.from || "").toUpperCase();
    const to = String(e.to || "").toUpperCase();
    if (from === "CLIENT" && /^SVC_/.test(to)) {
      violations.push("Direct CLIENT → " + to + " connection is forbidden: all client traffic must pass through GATEWAY.");
    }
    if (from === "BUS" && /^DB_/.test(to)) {
      violations.push("Direct BUS → " + to + " connection is insecure: insert a DB Security Bridge (BUS_SEC_BRIDGE) between them.");
    }
  });
  return violations;
}

module.exports = { checkArchitectureBoundaries };
