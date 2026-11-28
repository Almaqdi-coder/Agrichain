/* Application startup */

document.addEventListener("DOMContentLoaded", () => {
  renderAdminTable();
  renderInputsTable();
  renderBatchesTable();
  renderCertsTable();

  // Initialize role workspaces and their shared record views.
  initializeDashboards();

  // Make modal close when clicking outside it.
  const modal = document.getElementById("modal-tx");
  if (modal) {
    modal.addEventListener("click", event => {
      if (event.target === modal) closeModal();
    });
  }

  // Allow Enter in the consumer field to verify.
  const verifyInput = document.getElementById("verify-id");
  if (verifyInput) {
    verifyInput.addEventListener("keydown", event => {
      if (event.key === "Enter") verifyProduct();
    });
  }

  // Make navigation anchors behave like normal same-page links.
  document.querySelectorAll('.main-nav a[href^="#"]').forEach(link => {
    link.addEventListener("click", () => {
      const href = link.getAttribute("href");
      const target = href === "#" ? null : document.querySelector(href);
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: "smooth" }), 0);
      }
    });
  });
});
