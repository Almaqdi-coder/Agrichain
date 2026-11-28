/* Input Supplier */

function recordInput() {
  const type = document.getElementById("inp-type").value;
  const product = document.getElementById("inp-product").value.trim();
  const qty = Number(document.getElementById("inp-qty").value);
  const date = document.getElementById("inp-date").value;
  const compliance = document.getElementById("inp-compliance").value;
  const field = document.getElementById("inp-field").value.trim();
  const cid = document.getElementById("inp-cid").value.trim();
  const notes = document.getElementById("inp-notes").value.trim();

  if (!type || !product || !Number.isFinite(qty) || qty <= 0 || !date || !field || !compliance) {
    setAlert("supplier-alert", "error", "Complete the input type, product, positive quantity, date, field and compliance status.");
    return;
  }

  const id = `INP-${String(state.nextInputId++).padStart(3, "0")}`;
  const txHash = fakeTxHash();
  const block = fakeBlock();

  state.inputs.push({
    id, type, product, qty, date, compliance, field,
    cid: cid || fakeCid(),
    notes, txHash, block, createdAt: new Date().toISOString()
  });

  saveState();
  renderInputsTable();

  ["inp-type", "inp-product", "inp-qty", "inp-date", "inp-field", "inp-cid", "inp-notes"]
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });

  setAlert("supplier-alert", "success", `${id} was recorded successfully.`);
  showModal(txHash, block);
  toast("Input record saved");
}

function fillDemoSupplier() {
  document.getElementById("inp-type").value = "Organic Fertilizer";
  document.getElementById("inp-product").value = "BioGrow NPK 5-5-5";
  document.getElementById("inp-qty").value = "50";
  document.getElementById("inp-date").value = "2026-05-18";
  document.getElementById("inp-compliance").value = "Compliant";
  document.getElementById("inp-field").value = "PLOT-07";
  document.getElementById("inp-cid").value = fakeCid();
  document.getElementById("inp-notes").value = "Organic input used for demonstration.";
  toast("Demo input loaded");
}

function renderInputsTable() {
  const tbody = document.getElementById("inputs-tbody");
  const table = document.getElementById("inputs-table");
  const empty = document.getElementById("inputs-empty");
  if (!tbody || !table || !empty) return;

  if (!state.inputs.length) {
    table.style.display = "none";
    empty.style.display = "";
    return;
  }

  table.style.display = "";
  empty.style.display = "none";
  tbody.innerHTML = state.inputs.map(i => `
    <tr>
      <td><span class="badge badge-blue">${escapeHtml(i.id)}</span></td>
      <td>${escapeHtml(i.type)}</td>
      <td>${escapeHtml(i.product)}</td>
      <td>${escapeHtml(i.qty)}</td>
      <td>${escapeHtml(i.date)}</td>
      <td><span class="badge ${i.compliance === "Compliant" ? "badge-green" : "badge-red"}">${escapeHtml(i.compliance)}</span></td>
      <td class="hash">${escapeHtml(shortHash(i.txHash))}</td>
    </tr>
  `).join("");
}
