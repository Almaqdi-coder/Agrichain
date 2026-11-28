/* Farmer */

function registerBatch() {
  const name = document.getElementById("bat-name").value.trim();
  const variety = document.getElementById("bat-variety").value;
  const harvest = document.getElementById("bat-harvest").value;
  const location = document.getElementById("bat-location").value.trim();
  const weight = Number(document.getElementById("bat-weight").value);
  const gi = document.getElementById("bat-gi").value.trim();
  const inputText = document.getElementById("bat-inputs").value.trim();

  if (!name || !harvest || !location || !Number.isFinite(weight) || weight <= 0) {
    setAlert("farmer-alert", "error", "Please complete Batch Name, Harvest Date, Farm Location and Weight.");
    return;
  }

  const inputIds = inputText
    ? inputText.split(",").map(x => x.trim().toUpperCase()).filter(Boolean)
    : [];

  const invalidInputs = inputIds.filter(id => !state.inputs.some(i => i.id === id));
  if (invalidInputs.length) {
    setAlert("farmer-alert", "error", `Input record not found: ${invalidInputs.join(", ")}`);
    return;
  }

  const id = `BATCH-${String(state.nextBatchId++).padStart(3, "0")}`;
  const txHash = fakeTxHash();
  const block = fakeBlock();

  state.batches.push({
    id, name, variety, harvest, location, weight, gi,
    inputIds, stage: "Registered", txHash, block,
    createdAt: new Date().toISOString()
  });

  saveState();
  renderBatchesTable();

  ["bat-name", "bat-harvest", "bat-location", "bat-weight", "bat-gi", "bat-inputs"]
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });

  setAlert("farmer-alert", "success", `${id} was registered on the prototype blockchain.`);
  showModal(txHash, block);
  toast("Product batch registered");
}

function fillDemoFarmer() {
  document.getElementById("bat-name").value = "Highland Arabica Lot A";
  document.getElementById("bat-variety").value = "Arabica";
  document.getElementById("bat-harvest").value = "2026-05-28";
  document.getElementById("bat-location").value = "Cameron Highlands, Malaysia";
  document.getElementById("bat-weight").value = "200";
  document.getElementById("bat-gi").value = "Cameron Highlands GI Zone";
  document.getElementById("bat-inputs").value = state.inputs.length ? state.inputs[0].id : "INP-001";
  toast("Demo batch loaded");
}

function renderBatchesTable() {
  const tbody = document.getElementById("batches-tbody");
  const table = document.getElementById("batches-table");
  const empty = document.getElementById("batches-empty");
  if (!tbody || !table || !empty) return;

  if (!state.batches.length) {
    table.style.display = "none";
    empty.style.display = "";
    return;
  }

  table.style.display = "";
  empty.style.display = "none";

  tbody.innerHTML = state.batches.map(b => `
    <tr>
      <td><span class="badge badge-blue">${escapeHtml(b.id)}</span></td>
      <td>${escapeHtml(b.name)}</td>
      <td>${escapeHtml(b.variety)}</td>
      <td>${escapeHtml(b.location)}</td>
      <td><span class="badge ${["Certified","In Transit","Transported","Retail"].includes(b.stage) ? "badge-green" : "badge-amber"}">${escapeHtml(b.stage)}</span></td>
      <td class="hash">${escapeHtml(shortHash(b.txHash))}</td>
    </tr>
  `).join("");
}
