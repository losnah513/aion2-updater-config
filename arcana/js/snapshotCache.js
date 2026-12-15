window.ArcanaApp = window.ArcanaApp || {};

// Store only the official fields consumed by the simulator. IndexedDB clones
// on both read and write, so edits to simulator state never modify a snapshot.
ArcanaApp.snapshotCache = {
  ttl: 86400000,
  async run(mode, operation) {
    // Storage may be blocked or unavailable in a private browser.
    try { if (!window.indexedDB) return null; } catch { return null; }
    let timer, cancelled = false;
    const task = new Promise(resolve => {
      const open = indexedDB.open('kinojo-arcana-v1', 1);
      open.onupgradeneeded = () => {
        const store = open.result.createObjectStore('snapshots', {keyPath:'key'});
        store.createIndex('expiry', 'expires');
      };
      open.onerror = () => resolve(null);
      open.onsuccess = () => {
        const db = open.result;
        if (cancelled) { db.close(); return; }
        try {
          const tx = db.transaction('snapshots', mode);
          tx.onabort = () => resolve(null);
          const request = operation(tx.objectStore('snapshots'));
          tx.oncomplete = () => resolve(request?.result ?? null);
        } catch { resolve(null); }
        finally { db.close(); }
      };
    });
    try {
      return await Promise.race([task, new Promise(resolve => {
        timer = setTimeout(() => { cancelled = true; resolve(null); }, 1200);
      })]);
    } catch { return null; }
    finally { clearTimeout(timer); }
  },

  async prune() {
    const next = await this.run('readwrite', store => {
      const cursor = store.index('expiry').openCursor();
      cursor.onsuccess = () => {
        const row = cursor.result;
        if (!row || row.key > Date.now()) return;
        row.delete();
        row.continue();
      };
      return cursor;
    });
    clearTimeout(this.timer);
    if (next) this.timer = setTimeout(() => this.prune(), Math.max(100, next.key - Date.now()));
  },

  async read(key) {
    const row = await this.run('readonly', store => store.get(key));
    if (!row || !(row.expires > Date.now())) {
      if (row) this.prune();
      return null;
    }
    return row.snapshot;
  },

  async write(key, data) {
    const {profile, skills, skillSources, detailRefresh} = data;
    const expires = Date.parse(detailRefresh?.refreshedAt) + this.ttl;
    if (!(expires > Date.now()) || expires > Date.now()+this.ttl+60000 ||
        (detailRefresh.status && detailRefresh.status !== 'completed') ||
        !Array.isArray(skillSources?.parts) || !skills?.length) return;
    const snapshot = {
      profile: {characterName:profile.characterName, className:profile.className, serverId:profile.serverId},
      skills: skills.map(({name,category,level}) => ({name,category,level})),
      skillSources: {parts:skillSources.parts, effects:skillSources.effects, options:skillSources.options},
      detailRefresh: {refreshedAt:detailRefresh.refreshedAt, cooldownUntil:detailRefresh.cooldownUntil}
    };
    await this.run('readwrite', store => {
      const check = store.get(key);
      check.onsuccess = () => {
        if (!(check.result?.expires > expires)) store.put({key, expires, snapshot});
      };
    });
    this.prune();
  }
};
