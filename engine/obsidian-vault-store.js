const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

function createObsidianVaultStore(configFilePath, defaultVaultRoot) {
  const getConfig = () => {
    if (fs.existsSync(configFilePath)) {
      return JSON.parse(fs.readFileSync(configFilePath, 'utf8'));
    }
    return { vaultRoot: path.resolve(defaultVaultRoot || process.env.OBSIDIAN_VAULT_ROOT || path.join(os.homedir(), 'Documents', 'obsidian')) };
  };

  const setVaultRoot = (newRoot) => {
    const resolvedRoot = path.resolve(newRoot);
    fs.writeFileSync(configFilePath, JSON.stringify({ vaultRoot: resolvedRoot }, null, 2));
    return { vaultRoot: resolvedRoot };
  };

  const resolveSafePath = (relPath) => {
    if (typeof relPath !== 'string' || relPath.includes('\0') || relPath.split(/[\\/]/).includes('.obsidian')) {
      const err = new Error('Invalid path traversal attempt');
      err.code = 'PATH_TRAVERSAL';
      throw err;
    }
    const root = path.resolve(getConfig().vaultRoot);
    const absPath = path.resolve(root, relPath);
    if (absPath !== root && !absPath.startsWith(root + path.sep)) {
      const err = new Error('Invalid path traversal attempt');
      err.code = 'PATH_TRAVERSAL';
      throw err;
    }
    if (fs.existsSync(root)) {
      const realRoot = fs.realpathSync(root);
      if (fs.existsSync(absPath)) {
        const realTarget = fs.realpathSync(absPath);
        if (realTarget !== realRoot && !realTarget.startsWith(realRoot + path.sep)) {
          const err = new Error('Invalid symlink escape attempt');
          err.code = 'PATH_TRAVERSAL';
          throw err;
        }
      } else {
        let ancestor = path.dirname(absPath);
        while (ancestor && !fs.existsSync(ancestor)) {
          const parent = path.dirname(ancestor);
          if (parent === ancestor) break;
          ancestor = parent;
        }
        if (ancestor && fs.existsSync(ancestor)) {
          const ancestorReal = fs.realpathSync(ancestor);
          if (ancestorReal !== realRoot && !ancestorReal.startsWith(realRoot + path.sep)) {
            const err = new Error('Invalid symlink escape attempt');
            err.code = 'PATH_TRAVERSAL';
            throw err;
          }
        }
      }
    }
    return absPath;
  };

  const listVaultFiles = () => {
    const result = { canvas: [], markdown: [], assets: [] };
    const traverse = (dir) => {
      fs.readdirSync(dir).forEach((file) => {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat.isDirectory() && !['.obsidian', '.git', 'node_modules', '.tmp'].includes(file)) {
          traverse(fullPath);
        } else if (stat.isFile()) {
          const relPath = path.relative(getConfig().vaultRoot, fullPath).split(path.sep).join('/');
          result[file.endsWith('.canvas') ? 'canvas' : file.endsWith('.md') ? 'markdown' : 'assets'].push({
            path: relPath,
            name: file,
            mtime: stat.mtimeMs,
            size: stat.size
          });
        }
      });
    };
    traverse(getConfig().vaultRoot);
    return result;
  };

  const readFileWithMeta = (relPath) => {
    const absPath = resolveSafePath(relPath);
    const content = fs.readFileSync(absPath, 'utf8');
    const hash = crypto.createHash('sha256').update(content).digest('hex');
    return { path: relPath, content, mtime: fs.statSync(absPath).mtimeMs, hash, size: fs.statSync(absPath).size };
  };

  const writeFileAtomic = (relPath, content, expectedMtime, expectedHash) => {
    const absPath = resolveSafePath(relPath);
    if ((expectedMtime != null || expectedHash != null) && fs.existsSync(absPath)) {
      const curStat = fs.statSync(absPath);
      const currentContent = fs.readFileSync(absPath, 'utf8');
      const currentHash = crypto.createHash('sha256').update(currentContent).digest('hex');
      const mtimeMismatch = expectedMtime != null && Math.abs(curStat.mtimeMs - expectedMtime) > 5;
      const hashMismatch = expectedHash != null && String(expectedHash) !== currentHash;
      if (mtimeMismatch || hashMismatch) {
        return {
          conflict: true,
          status: 409,
          currentMtime: curStat.mtimeMs,
          currentHash,
          currentContent
        };
      }
    }
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    const tmpPath = absPath + '.tmp';
    try {
      fs.writeFileSync(tmpPath, content, 'utf8');
      const stat = fs.statSync(tmpPath);
      fs.renameSync(tmpPath, absPath);
      return { conflict: false, path: relPath, mtime: stat.mtimeMs, hash: crypto.createHash('sha256').update(content).digest('hex'), size: stat.size };
    } catch (err) {
      try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (e) {}
      throw err;
    }
  };

  const deleteFileSafe = (relPath) => {
    const absPath = resolveSafePath(relPath);
    if (!['.md', '.canvas'].includes(path.extname(absPath))) {
      throw new Error('Invalid file type for deletion');
    }
    fs.unlinkSync(absPath);
    return { deleted: true, path: relPath };
  };

  const writeBinaryAsset = (relPath, buffer) => {
    const absPath = resolveSafePath(relPath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    const tmpPath = absPath + '.tmp';
    try {
      fs.writeFileSync(tmpPath, buffer);
      const stat = fs.statSync(tmpPath);
      fs.renameSync(tmpPath, absPath);
      return { path: relPath, mtime: stat.mtimeMs, hash: crypto.createHash('sha256').update(buffer).digest('hex'), size: stat.size };
    } catch (err) {
      try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (e) {}
      throw err;
    }
  };

  return {
    getConfig,
    setVaultRoot,
    resolveSafePath,
    listVaultFiles,
    readFileWithMeta,
    writeFileAtomic,
    deleteFileSafe,
    writeBinaryAsset
  };
}

function selfTest() {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'obsidian-vault-store-test-'));
  try {
    const store = createObsidianVaultStore(path.join(tempDir, 'config.json'), tempDir);
    store.setVaultRoot(tempDir);

    // Path traversal rejection
    try {
      store.resolveSafePath('../x.md');
      throw new Error('Path traversal should have been rejected');
    } catch (e) {
      if (e.code !== 'PATH_TRAVERSAL') throw e;
    }

    try {
      store.resolveSafePath('.obsidian/a.json');
      throw new Error('Path traversal should have been rejected');
    } catch (e) {
      if (e.code !== 'PATH_TRAVERSAL') throw e;
    }

    // Atomic write
    const result = store.writeFileAtomic('test.md', 'Hello, world!', null);
    if (result.conflict) throw new Error('Atomic write should not have conflicted');

    // Read file with meta
    const fileMeta = store.readFileWithMeta('test.md');
    if (fileMeta.content !== 'Hello, world!') throw new Error('Read file content mismatch');

    // List vault files
    const files = store.listVaultFiles();
    if (!files.markdown.some(f => f.path === 'test.md')) throw new Error('List vault files missing test.md');

    // Mtime conflict
    const conflictResult = store.writeFileAtomic('test.md', 'Hello, world!', fileMeta.mtime - 1000);
    if (!conflictResult.conflict) throw new Error('Mtime conflict should have been detected');

    // Delete file safely
    const deleteResult = store.deleteFileSafe('test.md');
    if (!deleteResult.deleted) throw new Error('Delete file should have succeeded');

    console.log('IC-01 PASS');
    return true;
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

module.exports = { createObsidianVaultStore, selfTest };
