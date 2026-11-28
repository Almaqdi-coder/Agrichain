function confirmShipment() {
  const batchId = document.getElementById("tr-batch")?.value.trim().toUpperCase();
  const location = document.getElementById("tr-location")?.value.trim();
  const temperature = document.getElementById("tr-temp")?.value.trim();
  const status = document.getElementById("tr-status")?.value;

  if (!batchId || !location || !status) {
    setAlert("tr-alert", "error", "Please complete the batch, location and shipment status fields.");
    return;
  }

  const batch = state.batches.find(b => b.id.toUpperCase() === batchId);
  if (!batch) {
    setAlert("tr-alert", "error", `Batch ${batchId} was not found.`);
    return;
  }

  if (!temperature || !Number.isFinite(Number(temperature)) || Number(temperature) < -50 || Number(temperature) > 80) {
    setAlert("tr-alert", "error", "Enter a valid temperature from -50 to 80°C."); return;
  }
  const humidityText = document.getElementById("tr-humidity").value;
  if (!humidityText || !Number.isFinite(Number(humidityText)) || Number(humidityText) < 0 || Number(humidityText) > 100) {
    setAlert("tr-alert", "error", "Enter humidity from 0 to 100%."); return;
  }
  if (batch.stage === "Retail") { setAlert("tr-alert", "error", "This batch has already been received by the retailer."); return; }
  if (state.shipments.some(s => s.batchId === batch.id && s.status === "Delivered") && status !== "Delivered") { setAlert("tr-alert", "error", "A delivered shipment cannot move backwards."); return; }
  const txHash = fakeTxHash();
  const block = fakeBlock();
  state.shipments.push({
    batchId: batch.id,
    location,
    temperature: Number(temperature),
    humidity: Number(document.getElementById("tr-humidity").value),
    status,
    timestamp: new Date().toISOString(),
    txHash,
    block
  });
  batch.stage = status === "Delivered" ? "Transported" : "In Transit";
  saveState();

  setAlert("tr-alert", "success", `Shipment update recorded for ${batch.id}.`);
  toast("Shipment checkpoint recorded");
  showModal(txHash, block);
}

function fillDemoTransporter() {
  const batch = prepareLogisticsDemo(false);
  document.getElementById("tr-batch").value = batch.id;
  document.getElementById("tr-location").value = "Jitra Distribution Hub, Kedah";
  document.getElementById("tr-temp").value = "24.6";
  document.getElementById("tr-humidity").value = "68";
  document.getElementById("tr-status").value = "In Transit";
}

function confirmRetailReceipt() {
  const batchId = document.getElementById("rt-batch")?.value.trim().toUpperCase();
  const outlet = document.getElementById("rt-outlet")?.value.trim();

  if (!batchId || !outlet) {
    setAlert("rt-alert", "error", "Please enter a batch ID and retail outlet.");
    return;
  }

  const batch = state.batches.find(b => b.id.toUpperCase() === batchId);
  if (!batch) {
    setAlert("rt-alert", "error", `Batch ${batchId} was not found.`);
    return;
  }

  if (!state.shipments.some(s => s.batchId === batch.id && s.status === "Delivered")) { setAlert("rt-alert", "error", "Record a Delivered shipment checkpoint before confirming receipt."); return; }
  if (state.retailReceipts.some(r => r.batchId === batch.id)) { setAlert("rt-alert", "error", "This batch already has a retail receipt."); return; }
  const txHash = fakeTxHash();
  const block = fakeBlock();
  state.retailReceipts.push({
    batchId: batch.id,
    outlet,
    timestamp: new Date().toISOString(),
    txHash,
    block
  });
  batch.stage = "Retail";
  saveState();

  setAlert("rt-alert", "success", `${batch.id} is marked as received and ready for consumer verification.`);
  toast("Retail receipt recorded");
  showModal(txHash, block);
}

function fillDemoRetailer() {
  const batch = prepareLogisticsDemo(true);
  document.getElementById("rt-batch").value = batch.id;
  document.getElementById("rt-outlet").value = "AgriChain Coffee Retail — Kedah";
}

// Demo buttons select an actionable batch without rolling back existing custody.
function prepareLogisticsDemo(delivered) {
  ensureDemoData();
  const candidate = state.batches.find(b => b.stage !== "Retail" &&
    !state.retailReceipts.some(r => r.batchId === b.id) &&
    state.shipments.some(s => s.batchId === b.id && s.status === "Delivered") === delivered);
  if (candidate) return candidate;
  const batch = {
    ...state.batches[0], id: `BATCH-${String(state.nextBatchId++).padStart(3, "0")}`,
    name: "Logistics demonstration batch", stage: delivered ? "Transported" : "Registered",
    txHash: fakeTxHash(), block: fakeBlock(), createdAt: new Date().toISOString()
  };
  state.batches.push(batch);
  if (delivered) state.shipments.push({batchId: batch.id, location: "Demo Distribution Hub", temperature: 24.6,
    humidity: 68, status: "Delivered", timestamp: new Date().toISOString(), txHash: fakeTxHash(), block: fakeBlock()});
  saveState();
  toast(`Demo prerequisites prepared for ${batch.id}`);
  return batch;
}
