const $ = s => document.querySelector(s);
const catalog = window.AURA_CATALOG;
let category = "diamonds";
let selectedProduct = catalog.diamonds[0];
let currentPage = 1;
let trackingTimer = null;
const names = { diamonds: "DIAMOND PACKAGES", membership: "MEMBERSHIP PACKAGES", likes: "PROFILE LIKES" };
const money = n => Number.isFinite(Number(n)) && n !== null ? `৳${Number(n).toLocaleString("en-BD")}` : "Price setup pending";

function showPage(page) {
  currentPage = page;
  document.querySelectorAll(".wizard-page").forEach(el => el.classList.toggle("active", Number(el.dataset.page) === page));
  document.querySelectorAll(".wizard-progress-step").forEach(el => {
    const n = Number(el.dataset.progress);
    el.classList.toggle("active", n === page);
    el.classList.toggle("complete", n < page);
  });
  if (page === 3) updateSummary();
  if (page === 4) updatePaymentSummary();
  const target = $("#topup");
  window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 18, behavior: "smooth" });
}

function renderProducts() {
  const grid = $("#productGrid");
  grid.innerHTML = "";
  $("#catalogTitle").textContent = names[category];
  catalog[category].forEach(product => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "product-card" + (selectedProduct.id === product.id ? " selected" : "");
    const gem = document.createElement("span");
    gem.className = "product-gem";
    gem.textContent = category === "likes" ? "♥" : category === "membership" ? "✧" : "◆";
    const info = document.createElement("span");
    info.className = "product-info";
    const title = document.createElement("b"); title.textContent = product.name;
    const sub = document.createElement("small");
    sub.textContent = product.custom ? "Custom amount · quote in Discord" : `${product.amount} ${category === "diamonds" ? "diamonds" : category === "likes" ? "likes" : "membership"}`;
    info.append(title, sub);
    const price = document.createElement("span");
    price.className = "product-price" + (product.price == null ? " pending" : "");
    price.textContent = product.price == null ? "PRICE SETUP PENDING" : money(product.price);
    button.append(gem, info, price);
    button.addEventListener("click", () => { selectedProduct = product; renderProducts(); updateSummary(); });
    grid.append(button);
  });
}

function updateSummary() {
  const qty = Math.max(1, Math.min(10, Number($("#quantity").value) || 1));
  $("#quantity").value = qty;
  $("#summaryProduct").textContent = selectedProduct.name;
  $("#selectedProduct").value = selectedProduct.name;
  $("#summaryUnit").textContent = money(selectedProduct.price);
  $("#summaryQty").textContent = qty;
  $("#summaryTotal").textContent = selectedProduct.price == null ? "Price setup pending" : money(selectedProduct.price * qty);
}

function updatePaymentSummary() {
  const qty = Math.max(1, Math.min(10, Number($("#quantity").value) || 1));
  $("#paymentProduct").textContent = selectedProduct.name;
  $("#paymentUid").textContent = $("#playerId").value.trim() || "Not entered";
  $("#paymentQty").textContent = qty;
  $("#paymentTotal").textContent = selectedProduct.price == null ? "Price setup pending" : money(selectedProduct.price * qty);
}

function setMessage(message, error = false) {
  const el = $("#formMessage");
  el.textContent = message;
  el.className = "form-message" + (error ? " error" : "");
}

document.querySelectorAll(".category").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".category").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  category = button.dataset.category;
  selectedProduct = catalog[category][0];
  renderProducts(); updateSummary();
}));

$("#categoryNext").addEventListener("click", () => showPage(2));
$("#productNext").addEventListener("click", () => showPage(3));
document.querySelectorAll("[data-back]").forEach(button => button.addEventListener("click", () => showPage(Number(button.dataset.back))));
$("#qtyMinus").onclick = () => { $("#quantity").value = Math.max(1, Number($("#quantity").value) - 1); updateSummary(); };
$("#qtyPlus").onclick = () => { $("#quantity").value = Math.min(10, Number($("#quantity").value) + 1); updateSummary(); };
$("#quantity").addEventListener("input", updateSummary);
$("#year").textContent = new Date().getFullYear();
$("#menuBtn").onclick = () => $("#mainNav").classList.toggle("open");

document.querySelectorAll('#mainNav a, .nav-cta, .brand[href="#home"]').forEach(link => link.addEventListener("click", () => $("#mainNav").classList.remove("open")));

$("#lookupBtn").onclick = async () => {
  const uid = $("#playerId").value.trim();
  const status = $("#playerLookup");
  $("#playerName").value = "";
  if (!/^\d{6,15}$/.test(uid)) { status.textContent = "Enter a valid numeric UID before checking."; status.className = "lookup-status error"; return; }
  status.textContent = "Checking player profile…"; status.className = "lookup-status";
  try {
    const response = await fetch("/api/player-lookup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ uid, server: "BD" }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Player lookup is not available in this preview.");
    $("#playerName").value = data.playerName || "";
    status.textContent = data.playerName ? `Player found: ${data.playerName}` : "Player lookup returned no name.";
  } catch (error) {
    status.textContent = "UID lookup is not connected in this frontend preview. Please verify your UID in-game.";
    status.className = "lookup-status error";
  }
};

$("#orderForm").addEventListener("submit", event => {
  event.preventDefault();
  const uid = $("#playerId").value.trim();
  if (!/^\d{6,15}$/.test(uid)) { setMessage("Enter a valid numeric Free Fire UID.", true); return; }
  if (!$("#confirmDetails").checked) { setMessage("Please confirm your UID and order details.", true); return; }
  updatePaymentSummary();
  setMessage("Details saved for this preview. Continue to the payment screen.");
  showPage(4);
});

$("#demoPayBtn").addEventListener("click", () => {
  const method = document.querySelector('input[name="payment"]:checked');
  if (!method) { $("#paymentInfo").textContent = "Please select bKash, Nagad or Rocket to preview the checkout."; return; }
  $("#paymentInfo").textContent = `${method.value} selected. DEMO ONLY — no payment has been made or verified.`;
  $("#successOverlay").classList.add("show");
  $("#successOverlay").setAttribute("aria-hidden", "false");
});

$("#successClose").onclick = () => {
  $("#successOverlay").classList.remove("show");
  $("#successOverlay").setAttribute("aria-hidden", "true");
  showPage(1);
};

function renderTracking(data) {
  const out = $("#trackResult");
  const status = String(data.orderStatus || "PENDING").toUpperCase();
  const stages = ["PENDING", "PROCESSING", "DELIVERED"];
  const current = stages.indexOf(status);
  out.innerHTML = "";
  const box = document.createElement("div"); box.className = "track-data";
  const top = document.createElement("div"); top.className = "track-data-top";
  const serial = document.createElement("b"); serial.textContent = data.serial;
  const pill = document.createElement("span"); pill.className = "status-pill"; pill.textContent = `${status} · PAYMENT ${String(data.paymentStatus || "UNVERIFIED").toUpperCase()}`;
  top.append(serial, pill); box.append(top);
  const timeline = document.createElement("div"); timeline.className = "timeline";
  ["Order received", "Payment verified", "Processing", "Delivered"].forEach((label, index) => {
    const step = document.createElement("div"); step.className = "timeline-step";
    if ((index === 0 && current >= 0) || (index === 1 && data.paymentStatus === "VERIFIED") || (index === 2 && current >= 1) || (index === 3 && current >= 2)) step.classList.add("done");
    const title = document.createElement("b"); title.textContent = `0${index + 1} / ${label}`;
    const small = document.createElement("small"); small.textContent = step.classList.contains("done") ? "COMPLETED" : "WAITING";
    step.append(title, small); timeline.append(step);
  });
  box.append(timeline);
  const updated = document.createElement("div"); updated.className = "track-updated"; updated.textContent = `Last server update: ${data.updatedAt || "Not provided"}`;
  box.append(updated); out.append(box);
}

async function checkTracking(id) {
  const response = await fetch("/api/orders/" + encodeURIComponent(id), { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Order not found");
  renderTracking(data); return data;
}
function startTracking(id) {
  if (trackingTimer) clearInterval(trackingTimer);
  checkTracking(id).catch(() => {});
  trackingTimer = setInterval(() => checkTracking(id).catch(() => {}), 7000);
}
$("#trackBtn").onclick = () => {
  const id = $("#trackId").value.trim();
  if (!id) { $("#trackResult").textContent = "Enter your AURA order ID."; return; }
  startTracking(id);
  checkTracking(id).catch(() => { $("#trackResult").textContent = "Order tracking is unavailable in this frontend-only preview. Connect the order API and database to enable it."; });
};

renderProducts();
updateSummary();
