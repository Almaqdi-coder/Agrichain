/* Navigation */

function showScreen(name) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  const target = document.getElementById(`screen-${name}`);
  if (!target) {
    console.warn(`Screen not found: screen-${name}`);
    return;
  }

  target.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });

  const navRole = document.getElementById("navRole");
  const navBack = document.getElementById("navBack");

  if (name === "home") {
    history.replaceState(null, "", "#home-overview");
    if (navRole) navRole.style.display = "none";
    if (navBack) navBack.style.display = "none";
  } else {
    if (navRole) {
      navRole.textContent = roleLabel(name);
      navRole.style.display = "";
    }
    if (navBack) navBack.style.display = "";
  }

  if (typeof refreshDashboard === "function") refreshDashboard();
  if (name === "admin") renderAdminTable();
  if (name === "supplier") renderInputsTable();
  if (name === "farmer") renderBatchesTable();
  if (name === "certifier") renderCertsTable();
  if (name === "consumer") {
    const result = document.getElementById("verify-result");
    if (result && !document.getElementById("verify-id").value) {
      result.style.display = "none";
    }
  }
}

function roleLabel(name) {
  return {
    admin: "Administrator",
    supplier: "Input Supplier",
    farmer: "Producer",
    packager: "Packager",
    certifier: "Certifier",
    transporter: "Transporter",
    retailer: "Retailer",
    consumer: "Consumer Verification"
  }[name] || name;
}

function selectRole(role) {
  if (typeof dashboardsReady !== "undefined" && dashboardsReady && dashboardViews[role]) {
    openDashboard(role, currentViews[role] || dashboardViews[role][0][0]);
  } else {
    showScreen(role);
  }
}

function switchTab(tabElement, tabName) {
  const card = tabElement.closest(".card");
  if (!card) return;

  card.querySelectorAll(".tab").forEach(tab => tab.classList.remove("active"));
  tabElement.classList.add("active");

  card.querySelectorAll('[id^="tab-"]').forEach(panel => {
    panel.style.display = "none";
  });

  const target = document.getElementById(`tab-${tabName}`);
  if (target) target.style.display = "";
}
