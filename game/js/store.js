// Progress is kept in this browser. Some windows do not allow it, and the game copes.
const K = 'jedediah-island.';
export const store = {
  read(k, other) { try { const v = localStorage.getItem(K + k); return v ? JSON.parse(v) : other; } catch { return other; } },
  write(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); return true; } catch { return false; } },
  drop(k) { try { localStorage.removeItem(K + k); } catch { } },
};
