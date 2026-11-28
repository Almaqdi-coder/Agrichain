/* AgriChain prototype state */
const IS_LIVE = true; // The public app is live-only; old demo URLs open the live registry.
const STORAGE_KEY = "agrichain_demo_state_v1";

const defaultState = {
  users: [],
  inputs: [],
  batches: [],
  certs: [],
  sensorHistory: [],
  shipments: [],
  retailReceipts: [],
  nextInputId: 1,
  nextBatchId: 1,
  nextCertId: 1
};

function loadState() {
  if (IS_LIVE) return structuredClone(defaultState);
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved ? { ...structuredClone(defaultState), ...saved } : structuredClone(defaultState);
  } catch (e) {
    console.warn("Could not load saved prototype state.", e);
    return structuredClone(defaultState);
  }
}

const state = loadState();

function saveState() {
  if (IS_LIVE) return;
  synchronizeRecords();
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  catch (error) { toast("Browser storage is unavailable or full. Export your data before closing this page."); }
  document.dispatchEvent(new Event("agrichain:change"));
}

function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY);
  location.reload();
}
