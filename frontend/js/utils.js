/* Shared UI and demo helpers */

function setAlert(id, type = "", message = "") {
  const el = document.getElementById(id);
  if (!el) return;
  if (!message) {
    el.innerHTML = "";
    return;
  }

  el.innerHTML = `<div class="alert alert-${type || "info"}">${escapeHtml(message)}</div>`;
}

function fakeTxHash() {
  const bytes = Array.from({ length: 64 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join("");
  return "0x" + bytes;
}

function fakeBlock() {
  state.lastBlock = Math.max(state.lastBlock || 8754200, ...[state.users,state.inputs,state.batches,state.certs,state.shipments,state.retailReceipts].flat().map(r => Number(r.block) || 0)) + 1;
  return String(state.lastBlock);
}

function fakeCid() {
  const chars = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  let out = "Qm";
  for (let i = 0; i < 44; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function shortHash(hash, size = 12) {
  if (!hash) return "—";
  return hash.length > size * 2
    ? `${hash.slice(0, size)}…${hash.slice(-size)}`
    : hash;
}

function toast(message) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("show"), 3000);
}

function showModal(hash, block) {
  document.getElementById("modal-hash").textContent = hash || "—";
  document.getElementById("modal-block").textContent = block || "—";
  document.getElementById("modal-tx").classList.add("show");
}

function closeModal() {
  document.getElementById("modal-tx")?.classList.remove("show");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[ch]));
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function ensureDemoData() {
  if (state.batches.length) return;

  const inputTx = fakeTxHash();
  const batchTx = fakeTxHash();

  if (!state.inputs.some(i => i.id === "INP-001")) state.inputs.push({
    id: "INP-001",
    type: "Organic Fertiliser",
    product: "BioGrow NPK 5-5-5",
    qty: 50,
    date: "2026-05-18",
    compliance: "Compliant",
    field: "PLOT-07",
    cid: fakeCid(),
    notes: "Organic input record for demonstration.",
    txHash: inputTx,
    block: fakeBlock()
  });

  state.batches.push({
    id: "BATCH-001",
    name: "Highland Arabica Lot A",
    variety: "Arabica",
    harvest: "2026-05-28",
    location: "Cameron Highlands, Malaysia",
    weight: 200,
    gi: "Cameron Highlands GI Zone",
    inputIds: ["INP-001"],
    stage: "Retail",
    txHash: batchTx,
    block: fakeBlock(),
    createdAt: new Date().toISOString()
  });

  state.certs.push({
    id: "CERT-001",
    batchId: "BATCH-001",
    certType: "Organic",
    body: "Malaysian Organic Alliance",
    expiry: "2027-04-30",
    cid: fakeCid(),
    txHash: fakeTxHash(),
    block: fakeBlock(),
    status: "Active",
    notes: "Demonstration certification record."
  });


  state.shipments.push({
    batchId: "BATCH-001",
    location: "Kedah Distribution Hub",
    temperature: "24.6",
    status: "Delivered",
    timestamp: new Date().toISOString(),
    txHash: fakeTxHash(),
    block: fakeBlock()
  });

  state.retailReceipts.push({
    batchId: "BATCH-001",
    outlet: "AgriChain Coffee Retail — Kedah",
    timestamp: new Date().toISOString(),
    txHash: fakeTxHash(),
    block: fakeBlock()
  });

  synchronizeRecords();
  saveState();
}
