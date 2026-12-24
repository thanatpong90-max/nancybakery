const cart = new Map();
const cartCount = document.querySelector("#cart-count");
const cartTotal = document.querySelector("#cart-total");
const cartItems = document.querySelector("#cart-items");
const cartOverlay = document.querySelector("#cart-overlay");
const toast = document.querySelector("#toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2100);
}

function addToCart(card) {
  const { id, name, price } = card.dataset;
  const current = cart.get(id);
  cart.set(id, { name, price: Number(price), quantity: current ? current.quantity + 1 : 1 });
  renderCart();
  showToast(`เพิ่ม${name}ลงตะกร้าแล้ว ♡`);
}

function changeQuantity(id, amount) {
  const item = cart.get(id);
  if (!item) return;
  item.quantity += amount;
  if (item.quantity <= 0) cart.delete(id);
  renderCart();
}

function renderCart() {
  const count = [...cart.values()].reduce((sum, item) => sum + item.quantity, 0);
  const total = [...cart.values()].reduce((sum, item) => sum + item.price * item.quantity, 0);
  cartCount.textContent = count;
  cartTotal.textContent = `฿${total.toLocaleString("th-TH")}`;

  if (!cart.size) {
    cartItems.innerHTML = '<div class="empty-cart"><span>♡</span><p>ยังไม่มีขนมในตะกร้าเลย</p><small>เลือกขนมชิ้นโปรด แล้วกลับมาหาเรานะ</small></div>';
    return;
  }
  cartItems.innerHTML = [...cart.entries()].map(([id, item]) => `
    <div class="cart-row">
      <div><h3>${item.name}</h3><span class="row-price">฿${item.price.toLocaleString("th-TH")} / ชิ้น</span></div>
      <div class="quantity">
        <button data-change="-1" data-id="${id}" aria-label="ลดจำนวน${item.name}">−</button>
        <span>${item.quantity}</span>
        <button data-change="1" data-id="${id}" aria-label="เพิ่มจำนวน${item.name}">+</button>
      </div>
    </div>`).join("");
}

function setCartOpen(open) {
  if (!open && cartOverlay.classList.contains("open")) {
    document.querySelector("#open-cart").focus();
  }
  cartOverlay.classList.toggle("open", open);
  cartOverlay.setAttribute("aria-hidden", String(!open));
  document.body.classList.toggle("cart-open", open);
  if (open) document.querySelector(".close-cart").focus();
}

document.querySelectorAll(".quick-add").forEach(button => {
  button.addEventListener("click", () => addToCart(button.closest(".product-card")));
});

cartItems.addEventListener("click", event => {
  const button = event.target.closest("[data-change]");
  if (button) changeQuantity(button.dataset.id, Number(button.dataset.change));
});

document.querySelector("#open-cart").addEventListener("click", () => setCartOpen(true));
document.querySelector(".close-cart").addEventListener("click", () => setCartOpen(false));
cartOverlay.addEventListener("click", event => {
  if (event.target === cartOverlay) setCartOpen(false);
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && cartOverlay.classList.contains("open")) setCartOpen(false);
});

document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelector(".filter.active").classList.remove("active");
    button.classList.add("active");
    document.querySelectorAll(".product-card").forEach(card => {
      card.hidden = button.dataset.category !== "all" && card.dataset.category !== button.dataset.category;
    });
  });
});

const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");
menuToggle.addEventListener("click", () => {
  const open = menuToggle.getAttribute("aria-expanded") !== "true";
  menuToggle.setAttribute("aria-expanded", String(open));
  navLinks.classList.toggle("open", open);
});
navLinks.addEventListener("click", event => {
  if (event.target.closest("a")) {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
});

document.querySelector("#checkout-button").addEventListener("click", () => {
  if (!cart.size) {
    showToast("เลือกขนมใส่ตะกร้าก่อนนะ ♡");
    return;
  }
  const lines = [...cart.values()].map(item => `• ${item.name} x${item.quantity} = ฿${(item.price * item.quantity).toLocaleString("th-TH")}`);
  const total = [...cart.values()].reduce((sum, item) => sum + item.price * item.quantity, 0);
  const message = `สวัสดีค่ะ NanCy Bakery ขอออเดอร์ขนมค่ะ\n${lines.join("\n")}\nรวม ฿${total.toLocaleString("th-TH")}`;
  window.open(`https://line.me/R/msg/text/?${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
});
