(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ObsidianHistory = factory().ObsidianHistory;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MAX_ENTRIES = 50;

  function cloneDeep(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (e) {
      return obj;
    }
  }

  function ObsidianHistory(canvasKey) {
    this.canvasKey = String(canvasKey || 'default');
    this.entries = [];
    this.cursor = -1;
    this._load();
  }

  ObsidianHistory.prototype._storageKey = function () {
    return 'obs_freeplan_history_v1::' + this.canvasKey;
  };

  ObsidianHistory.prototype._load = function () {
    try {
      if (typeof localStorage === 'undefined') return;
      const raw = localStorage.getItem(this._storageKey());
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.entries)) {
        this.entries = parsed.entries.slice(-MAX_ENTRIES);
        this.cursor = typeof parsed.cursor === 'number'
          ? Math.max(-1, Math.min(this.entries.length - 1, parsed.cursor))
          : this.entries.length - 1;
      }
    } catch (e) {}
  };

  ObsidianHistory.prototype._save = function () {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(this._storageKey(), JSON.stringify({
        entries: this.entries,
        cursor: this.cursor
      }));
    } catch (e) {}
  };

  ObsidianHistory.prototype.push = function (entry) {
    const item = {
      id: 'h_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      ts: new Date().toISOString(),
      actor: (entry && entry.actor) || 'user',
      summary: (entry && entry.summary) || 'Canvas change',
      opsCount: (entry && typeof entry.opsCount === 'number') ? entry.opsCount : 0,
      snapshot: cloneDeep(entry ? entry.snapshot : null)
    };
    if (this.cursor < this.entries.length - 1) {
      this.entries = this.entries.slice(0, this.cursor + 1);
    }
    this.entries.push(item);
    if (this.entries.length > MAX_ENTRIES) {
      this.entries.shift();
    }
    this.cursor = this.entries.length - 1;
    this._save();
    return item;
  };

  ObsidianHistory.prototype.canUndo = function () {
    return this.cursor > 0;
  };

  ObsidianHistory.prototype.canRedo = function () {
    return this.cursor >= 0 && this.cursor < this.entries.length - 1;
  };

  ObsidianHistory.prototype.undo = function () {
    if (!this.canUndo()) return null;
    this.cursor -= 1;
    this._save();
    return cloneDeep(this.entries[this.cursor]);
  };

  ObsidianHistory.prototype.redo = function () {
    if (!this.canRedo()) return null;
    this.cursor += 1;
    this._save();
    return cloneDeep(this.entries[this.cursor]);
  };

  ObsidianHistory.prototype.rollbackTo = function (entryId) {
    const idx = this.entries.findIndex(function (e) { return e.id === entryId; });
    if (idx === -1) return null;
    this.cursor = idx;
    this._save();
    return cloneDeep(this.entries[this.cursor]);
  };

  ObsidianHistory.prototype.list = function () {
    const cur = this.cursor;
    return this.entries.map(function (e, i) {
      return {
        id: e.id,
        ts: e.ts,
        actor: e.actor,
        summary: e.summary,
        opsCount: e.opsCount,
        isCurrent: i === cur
      };
    }).reverse();
  };

  ObsidianHistory.prototype.current = function () {
    if (this.cursor < 0 || this.cursor >= this.entries.length) return null;
    return cloneDeep(this.entries[this.cursor]);
  };

  return { ObsidianHistory: ObsidianHistory };
}));
