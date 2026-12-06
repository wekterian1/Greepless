(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ObsidianCanvasCodec = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const generateId = () => {
    let id = '';
    for (let i = 0; i < 16; i++) {
      id += Math.floor(Math.random() * 16).toString(16);
    }
    return id;
  };

  const parseCanvas = (rawJsonOrObj) => {
    const model = typeof rawJsonOrObj === 'string'
      ? JSON.parse(rawJsonOrObj)
      : (rawJsonOrObj || {});
    const rawNodes = Array.isArray(model.nodes) ? model.nodes : [];
    const rawEdges = Array.isArray(model.edges) ? model.edges : [];

    const nodes = rawNodes.map(node => {
      const hasX = Object.prototype.hasOwnProperty.call(node, 'x');
      const hasY = Object.prototype.hasOwnProperty.call(node, 'y');
      const hasW = Object.prototype.hasOwnProperty.call(node, 'width');
      const hasH = Object.prototype.hasOwnProperty.call(node, 'height');
      const newNode = {
        id: node.id || generateId(),
        type: node.type || 'text',
        x: hasX ? node.x : 0,
        y: hasY ? node.y : 0,
        width: hasW ? node.width : 260,
        height: hasH ? node.height : 120,
        ...node
      };
      const extras = { ...node };
      delete extras.id;
      delete extras.type;
      delete extras.x;
      delete extras.y;
      delete extras.width;
      delete extras.height;
      newNode._rawExtras = extras;
      return newNode;
    });

    const edges = rawEdges.map(edge => {
      const newEdge = {
        id: edge.id || generateId(),
        fromNode: edge.fromNode,
        toNode: edge.toNode,
        ...edge
      };
      const extras = { ...edge };
      delete extras.id;
      delete extras.fromNode;
      delete extras.toNode;
      newEdge._rawExtras = extras;
      return newEdge;
    });

    const topExtras = { ...model };
    delete topExtras.nodes;
    delete topExtras.edges;

    return { nodes, edges, _rawExtras: topExtras };
  };

  const serializeCanvas = (model) => {
    const cleanModel = {
      ...(model && model._rawExtras ? model._rawExtras : {}),
      nodes: ((model && model.nodes) || []).map(node => {
        const cleanNode = { ...(node._rawExtras || {}), ...node };
        delete cleanNode._rawExtras;
        return cleanNode;
      }),
      edges: ((model && model.edges) || []).map(edge => {
        const cleanEdge = { ...(edge._rawExtras || {}), ...edge };
        delete cleanEdge._rawExtras;
        return cleanEdge;
      })
    };
    return cleanModel;
  };

  const createNode = (type, props) => {
    const defaults = {
      id: generateId(),
      type: type || 'text',
      x: 0,
      y: 0,
      width: 260,
      height: 120
    };
    if (defaults.type === 'text') defaults.text = '';
    else if (defaults.type === 'file') defaults.file = '';
    else if (defaults.type === 'group') defaults.label = 'Group';
    else if (defaults.type === 'link') defaults.url = '';
    return { ...defaults, ...(props || {}) };
  };

  const createEdge = (fromNode, fromSide, toNode, toSide, label) => ({
    id: generateId(),
    fromNode,
    fromSide: fromSide || 'right',
    toNode,
    toSide: toSide || 'left',
    ...(label ? { label } : {})
  });

  const deepEqual = (a, b) => {
    if (a === b) return true;
    if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
      if (!Object.prototype.hasOwnProperty.call(b, key) || !deepEqual(a[key], b[key])) return false;
    }
    return true;
  };

  const selfTest = () => {
    const sampleCanvas = {
      xPluginMeta: { v: 1 },
      nodes: [
        { id: '1', type: 'text', x: -271, y: -940, width: 398, height: 283, text: 'test' },
        { id: '2', type: 'file', x: -889, y: -520, width: 400, height: 279, file: 'assests/test.png', color: '1', subpath: '#Heading' },
        { id: '3', type: 'group', x: 0, y: 0, width: 500, height: 400, label: 'Group', obsidianCustomFlag: true }
      ],
      edges: [
        { id: '4', fromNode: '1', fromSide: 'bottom', toNode: '2', toSide: 'top', fromEnd: 'none', toEnd: 'arrow', color: '1', label: 'link' }
      ]
    };

    const parsed = parseCanvas(sampleCanvas);
    const serialized = serializeCanvas(parsed);
    if (!deepEqual(sampleCanvas, serialized)) {
      console.error('IC-03 FAIL: deep equality check failed');
      process.exit(1);
    }
    if (JSON.stringify(serialized).includes('_rawExtras')) {
      console.error('IC-03 FAIL: _rawExtras leaked');
      process.exit(1);
    }
    if (createNode('text', { text: 'hi' }).id.length !== 16) {
      console.error('IC-03 FAIL: invalid node id');
      process.exit(1);
    }
    if (createEdge('1', 'bottom', '2', 'top', 'edge').id.length !== 16) {
      console.error('IC-03 FAIL: invalid edge id');
      process.exit(1);
    }
    console.log('IC-03 PASS');
    return true;
  };

  return { parseCanvas, serializeCanvas, createNode, createEdge, generateId, selfTest };
}));
