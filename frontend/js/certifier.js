/* Certifier */

function issueCert() {
  const batchId = document.getElementById("cert-batch").value.trim().toUpperCase();
  const certType = document.getElementById("cert-type").value;
  const body = document.getElementById("cert-body").value.trim();
  const expiry = document.getElementById("cert-expiry").value;
  const notes = document.getElementById("cert-notes").value.trim();

  if (!batchId || !certType || !body || !expiry || expiry < todayISO()) {
    setAlert("cert-alert", "error", "Please supply a batch, certificate type, issuing body and a non-expired validity date.");
    return;
  }

  const batch = state.batches.find(b => b.id.toUpperCase() === batchId);
  if (!batch) {
    setAlert("cert-alert", "error", `Batch ${batchId} was not found. Register the batch first or use Fill Demo.`);
    return;
  }

  if (state.reviews[batch.id]?.status === "Changes requested") {
    setAlert("cert-alert", "error", "Resolve the compliance review before issuing a certificate."); return;
  }
  const txHash = fakeTxHash();
  const block = fakeBlock();
  const id = `CERT-${String(state.nextCertId++).padStart(3, "0")}`;
  const cid = fakeCid();

  state.certs.push({
    id, batchId: batch.id, certType, body, expiry, cid,
    txHash, block, status: "Active", notes, createdAt: new Date().toISOString(),
    evidenceName: document.getElementById("cert-file").files[0]?.name || "No file supplied"
  });

  if (batch.stage === "Registered") batch.stage = "Certified";
  saveState();

  ["cert-batch", "cert-body", "cert-expiry", "cert-notes"]
    .forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });

  const file = document.getElementById("cert-file");
  if (file) file.value = "";

  renderCertsTable();
  renderBatchesTable();

  setAlert("cert-alert", "success", `${id} was issued for ${batch.id}.`);
  showModal(txHash, block);
  toast("Certification issued · document CID generated");
}

function fillDemoCert() {
  ensureDemoData();
  document.getElementById("cert-batch").value = state.batches[0].id;
  document.getElementById("cert-type").value = "Organic";
  document.getElementById("cert-body").value = "Malaysian Organic Alliance";
  document.getElementById("cert-expiry").value = "2027-04-30";
  document.getElementById("cert-notes").value = "All input records verified compliant on-chain.";
  toast("Demo certification loaded");
}

function renderCertsTable() {
  const tbody = document.getElementById("certs-tbody");
  const table = document.getElementById("certs-table");
  const empty = document.getElementById("certs-empty");
  if (!tbody || !table || !empty) return;

  if (!state.certs.length) {
    table.style.display = "none";
    empty.style.display = "";
    return;
  }

  table.style.display = "";
  empty.style.display = "none";

  tbody.innerHTML = state.certs.map(c => `
    <tr>
      <td><span class="badge badge-blue">${escapeHtml(c.id)}</span></td>
      <td>${escapeHtml(c.batchId)}</td>
      <td>${escapeHtml(c.certType)}</td>
      <td>${escapeHtml(c.body)}</td>
      <td><span class="badge badge-green">${escapeHtml(c.expiry < todayISO() ? "Expired" : c.status)}</span></td>
      <td class="hash">${escapeHtml(shortHash(c.txHash))}</td>
    </tr>
  `).join("");
}
