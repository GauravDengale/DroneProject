// Service layer for DroneForge persistence
// Automatically integrates FastAPI backend with seamless LocalStorage fallback

const API_BASE = 'http://localhost:8000/api';
const LOCAL_STORAGE_KEY = 'droneforge_saved_designs';
const CURRENT_BUILD_KEY = 'droneforge_current_build_v2';

/**
 * Check if the FastAPI backend is running
 */
export async function checkBackendStatus() {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (res.ok) {
      const data = await res.json();
      return { online: true, details: data };
    }
  } catch (err) {
    // Backend offline
  }
  return { online: false, details: null };
}

/**
 * Get current build from LocalStorage
 */
export function getLocalCurrentBuild() {
  try {
    const saved = localStorage.getItem(CURRENT_BUILD_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (e) {
    return null;
  }
}

/**
 * Auto-save current build to LocalStorage
 */
export function setLocalCurrentBuild(components) {
  try {
    localStorage.setItem(CURRENT_BUILD_KEY, JSON.stringify(components));
  } catch (e) {
    console.error('Failed to auto-save to LocalStorage:', e);
  }
}

/**
 * Save a design to Cloud (FastAPI) and LocalStorage
 */
export async function saveDesign(name, components, metrics = {}) {
  const timestamp = new Date().toISOString();
  const localRecord = {
    id: `local-${Date.now()}`,
    name,
    components,
    metrics,
    createdAt: timestamp,
    source: 'local',
  };

  // Always save to LocalStorage
  let localList = [];
  try {
    const existing = localStorage.getItem(LOCAL_STORAGE_KEY);
    localList = existing ? JSON.parse(existing) : [];
    localList.unshift(localRecord);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localList));
  } catch (e) {
    console.error('LocalStorage write error:', e);
  }

  // Attempt to save to FastAPI backend
  try {
    const res = await fetch(`${API_BASE}/drone/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, components, metrics }),
    });
    if (res.ok) {
      const cloudData = await res.json();
      return { success: true, mode: 'cloud', id: cloudData.id };
    }
  } catch (err) {
    // Cloud offline, but saved locally
  }

  return { success: true, mode: 'local', id: localRecord.id };
}

/**
 * Retrieve all saved designs (combines Cloud + LocalStorage)
 */
export async function getSavedDesigns() {
  let cloudDesigns = [];
  try {
    const res = await fetch(`${API_BASE}/drone/list`);
    if (res.ok) {
      const data = await res.json();
      cloudDesigns = data.map((d) => ({ ...d, source: 'cloud' }));
    }
  } catch (err) {
    // Cloud unavailable
  }

  let localDesigns = [];
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      localDesigns = JSON.parse(raw).map((d) => ({ ...d, source: 'local' }));
    }
  } catch (err) {
    console.error('LocalStorage read error:', err);
  }

  return [...cloudDesigns, ...localDesigns];
}

/**
 * Load a specific design by ID
 */
export async function getDesignById(id, source = 'local') {
  if (source === 'cloud') {
    try {
      const res = await fetch(`${API_BASE}/drone/${id}`);
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      console.error('Failed to fetch from cloud:', err);
    }
  }

  // Fallback to local
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const list = JSON.parse(raw);
      const found = list.find((d) => String(d.id) === String(id));
      if (found) return found;
    }
  } catch (err) {
    console.error('LocalStorage lookup error:', err);
  }
  return null;
}

/**
 * Delete a design
 */
export async function deleteDesign(id, source = 'local') {
  if (source === 'cloud') {
    try {
      await fetch(`${API_BASE}/drone/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error('Failed to delete cloud design:', err);
    }
  }

  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const list = JSON.parse(raw).filter((d) => String(d.id) !== String(id));
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
    }
  } catch (err) {
    console.error('Failed to delete local design:', err);
  }
}
