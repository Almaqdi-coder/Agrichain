/* Administrator */

function registerStakeholder() {
  const address = document.getElementById("reg-address").value.trim();
  const name = document.getElementById("reg-name").value.trim();
  const role = document.getElementById("reg-role").value;

  if (!address || !name || !role) {
    setAlert("admin-alert", "error", "Please fill in all fields before submitting.");
    return;
  }

  if (!/^0x[0-9a-fA-F]{40}$/.test(address)) {
    setAlert("admin-alert", "error", "Invalid Ethereum address — use 0x followed by 40 hexadecimal characters.");
    return;
  }

  if (state.users.some(u => u.address.toLowerCase() === address.toLowerCase())) {
    setAlert("admin-alert", "error", "This wallet address is already registered.");
    return;
  }

  const txHash = fakeTxHash();
  const block = fakeBlock();

  state.users.push({ name, address, role, txHash, block, status: "Active", createdAt: new Date().toISOString() });
  saveState();

  document.getElementById("reg-address").value = "";
  document.getElementById("reg-name").value = "";
  document.getElementById("reg-role").value = "";

  renderAdminTable();
  setAlert("admin-alert", "success", `${name} was registered as ${role}.`);
  showModal(txHash, block);
  toast("Stakeholder registered");
}

function fillDemoAdmin() {
  const hex = "0123456789abcdef";
  const addr = "0x" + Array.from({ length: 40 }, () =>
    hex[Math.floor(Math.random() * 16)]
  ).join("");

  document.getElementById("reg-address").value = addr;
  document.getElementById("reg-name").value = "Ahmad Al-Rashidi";
  document.getElementById("reg-role").value = "Farmer";
  toast("Demo stakeholder loaded");
}

function renderAdminTable() {
  const tbody = document.getElementById("admin-table-body");
  if (!tbody) return;

  if (!state.users.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty">No users registered yet.</td></tr>';
    return;
  }

  tbody.innerHTML = state.users.map(u => `
    <tr>
      <td>${escapeHtml(u.name)}</td>
      <td class="hash" style="max-width:160px;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(u.address)}</td>
      <td><span class="badge badge-blue">${escapeHtml(u.role)}</span></td>
      <td>${escapeHtml(u.block)}</td>
      <td class="hash">${escapeHtml(shortHash(u.txHash))}</td>
    </tr>
  `).join("");
}
