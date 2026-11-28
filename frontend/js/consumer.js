/* Consumer verification */

function loadDemoVerify() {
  ensureDemoData();
  document.getElementById("verify-id").value = state.batches[0].id;
  verifyProduct();
}

function verifyProduct() {
  const input = document.getElementById("verify-id");
  const result = document.getElementById("verify-result");
  const id = input.value.trim().toUpperCase();

  if (!id) {
    result.style.display = "none";
    toast("Enter a Batch ID first");
    return;
  }

  const batch = state.batches.find(b => b.id.toUpperCase() === id);
  if (!batch) {
    result.style.display = "block";
    setTrust("red", "Product record not found", "No matching batch was found in the prototype records.");
    clearVerificationPanels();
    toast("Batch not found");
    return;
  }

  result.style.display = "block";
  const cert = state.certs.find(c => c.batchId === batch.id && c.status === "Active" && c.expiry >= todayISO());

  if (cert) {
    setTrust("green", "Verified product", "The batch has a matching certification record and traceability information in the prototype ledger.");
  } else {
    setTrust("amber", "Record found — certification pending", "The batch exists, but an active certification record was not found.");
  }

  setText("v-id", batch.id);
  setText("v-name", batch.name);
  setText("v-variety", batch.variety || "—");
  setText("v-location", batch.location || "—");
  setText("v-harvest", batch.harvest || "—");
  setText("v-weight", batch.quantityLabel || `${batch.quantityLabel || (batch.weight+" kg")}`);

  renderSteps(batch);
  renderProvenance(batch, cert);
  renderConsumerSensors(batch.id);
  renderConsumerCert(cert);
  toast(`${batch.id} verified`);
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function setTrust(type, title, desc) {
  const bar = document.getElementById("trust-bar");
  const dot = document.getElementById("trust-dot");
  const widths = { green: "100%", amber: "68%", red: "16%" };
  if (bar) {
    bar.className = `trust-fill ${type}`;
    bar.style.width = widths[type] || "0%";
  }
  if (dot) dot.className = `trust-mark ${type}`;
  setText("trust-title", title);
  setText("trust-desc", desc);
}

function clearVerificationPanels() {
  ["v-id", "v-name", "v-variety", "v-location", "v-harvest", "v-weight"].forEach(id => setText(id, "—"));
  document.getElementById("batch-steps").innerHTML = "";
  document.getElementById("provenance-timeline").innerHTML = "";
  document.getElementById("v-sensors").innerHTML = "";
  document.getElementById("v-cert-body").innerHTML = `<div class="empty-state">No certification record available.</div>`;
}

function renderSteps(batch) {
  const container = document.getElementById("batch-steps");
  const stages = ["Input", "Farm", "Certify", "Transport", "Retail", "Verify"];
  const currentMap = { Registered: 2, Certified: 3, "In Transit": 3, Transported: 4, Retail: 5 };
  const current = currentMap[batch.stage] ?? 2;

  container.innerHTML = stages.map((stage, index) => {
    const cls = index < current ? "done" : index === current ? "active" : "";
    return `<div class="step ${cls}"><div class="step-dot"></div><div class="step-label">${stage}</div><div class="step-date">${index < current ? "Recorded" : index === current ? "Current" : "Pending"}</div></div>`;
  }).join("");
}

function renderProvenance(batch, cert) {
  const timeline = document.getElementById("provenance-timeline");
  const shipment = [...state.shipments].reverse().find(s => s.batchId === batch.id);
  const retail = [...state.retailReceipts].reverse().find(r => r.batchId === batch.id);
  const inputText = batch.inputIds?.length ? batch.inputIds.join(", ") : "No input record linked";

  const events = [
    { title: "Agricultural inputs linked", sub: inputText },
    { title: "Product batch registered", sub: `${batch.id} · ${batch.name} · ${batch.quantityLabel || (batch.weight+" kg")}` },
    { title: "Harvest recorded", sub: `${batch.harvest} · ${batch.location}` },
    ...(cert ? [{ title: "Certification issued", sub: `${cert.certType} · ${cert.body} · ${cert.id}` }] : []),
    ...(shipment ? [{ title: `Shipment ${shipment.status.toLowerCase()}`, sub: `${shipment.location} · ${shipment.temperature}°C` }] : []),
    ...(retail ? [{ title: "Retail receipt confirmed", sub: retail.outlet }] : []),
    { title: "Blockchain batch record", sub: `Block ${batch.block} · ${shortHash(batch.txHash, 10)}` }
  ];

  timeline.innerHTML = events.map(e => `<div class="timeline-item"><h4>${escapeHtml(e.title)}</h4><p>${escapeHtml(e.sub)}</p></div>`).join("");
}

function renderConsumerCert(cert) {
  const el = document.getElementById("v-cert-body");
  if (!cert) {
    el.innerHTML = `<div class="empty-state">No active certification found for this batch.</div>`;
    return;
  }

  el.innerHTML = `
    <div class="certificate-data"><span>Certificate ID</span><strong>${escapeHtml(cert.id)}</strong></div>
    <div class="certificate-data"><span>Type</span><strong>${escapeHtml(cert.certType)}</strong></div>
    <div class="certificate-data"><span>Issuing body</span><strong>${escapeHtml(cert.body)}</strong></div>
    <div class="certificate-data"><span>Valid until</span><strong>${escapeHtml(cert.expiry)}</strong></div>
    <div class="certificate-data"><span>IPFS CID</span><code>${escapeHtml(shortHash(cert.cid, 8))}</code></div>
    <div class="certificate-data"><span>Transaction</span><code>${escapeHtml(shortHash(cert.txHash, 8))}</code></div>
    <div class="cert-valid">Active certification record</div>`;
}
