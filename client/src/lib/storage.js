// Storage can be blocked (private mode, strict settings); the app must still work without it.
export const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
export const write = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* not saved */ } };
