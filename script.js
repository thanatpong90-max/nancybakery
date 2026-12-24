const cart = new Map();
const cartCount = document.querySelector("#cart-count");
const cartTotal = document.querySelector("#cart-total");
const cartItems = document.querySelector("#cart-items");
const cartOverlay = document.querySelector("#cart-overlay");
const toast = document.querySelector("#toast");
let toastTimer;
const CATEGORY_LABELS = {
  cake: "CAKE · เค้ก",
  bread: "BAKERY · ขนมอบ",
  cookie: "COOKIE · คุกกี้"
};
const CATEGORY_NAMES = {
  all: "ทั้งหมด",
  cake: "เค้ก",
  bread: "ขนมปัง & ครัวซองต์",
  cookie: "คุกกี้ & ขนมชิ้นเล็ก"
};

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
  cartItems.replaceChildren();
  for (const [id, item] of cart) {
    const row = document.createElement("div");
    row.className = "cart-row";
    const details = document.createElement("div");
    const name = document.createElement("h3");
    name.textContent = item.name;
    const price = document.createElement("span");
    price.className = "row-price";
    price.textContent = `฿${item.price.toLocaleString("th-TH")} / ชิ้น`;
    details.append(name, price);
    const quantity = document.createElement("div");
    quantity.className = "quantity";
    for (const [amount, label] of [[-1, "ลดจำนวน"], [1, "เพิ่มจำนวน"]]) {
      const button = document.createElement("button");
      button.dataset.change = String(amount);
      button.dataset.id = id;
      button.setAttribute("aria-label", `${label}${item.name}`);
      button.textContent = amount < 0 ? "−" : "+";
      quantity.append(button);
      if (amount < 0) {
        const countLabel = document.createElement("span");
        countLabel.textContent = String(item.quantity);
        quantity.append(countLabel);
      }
    }
    row.append(details, quantity);
    cartItems.append(row);
  }
}

function createProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";
  card.dataset.category = product.category;
  card.dataset.id = product.id;
  card.dataset.name = product.name;
  card.dataset.price = String(product.price);

  const imageWrap = document.createElement("div");
  imageWrap.className = "product-image";
  const image = document.createElement("img");
  image.src = product.image_url;
  image.alt = product.name;
  image.loading = "lazy";
  const badge = document.createElement("span");
  badge.className = `product-tag${product.badge ? "" : " tag-new"}`;
  badge.textContent = product.badge || "โฮมเมด";
  const addButton = document.createElement("button");
  addButton.className = "quick-add";
  addButton.setAttribute("aria-label", `เพิ่ม${product.name}ลงตะกร้า`);
  addButton.textContent = "+";
  addButton.addEventListener("click", () => addToCart(card));
  imageWrap.append(image, badge, addButton);

  const info = document.createElement("div");
  info.className = "product-info";
  const type = document.createElement("span");
  type.className = "product-type";
  type.textContent = CATEGORY_LABELS[product.category] || "BAKERY · ขนมอบ";
  const name = document.createElement("h3");
  name.textContent = product.name;
  const bottom = document.createElement("div");
  bottom.className = "product-bottom";
  const price = document.createElement("span");
  price.append(document.createTextNode(`฿${Number(product.price).toLocaleString("th-TH")} `));
  const unit = document.createElement("small");
  unit.textContent = `/ ${product.unit || "ชิ้น"}`;
  price.append(unit);
  const rating = document.createElement("span");
  rating.className = "product-rating";
  rating.textContent = "♡ โฮมเมด";
  bottom.append(price, rating);
  info.append(type, name, bottom);
  card.append(imageWrap, info);
  return card;
}

function renderProductFilters(activeCategory = "all") {
  const filters = document.querySelector(".filters");
  filters.replaceChildren();
  for (const [category, label] of Object.entries(CATEGORY_NAMES)) {
    const button = document.createElement("button");
    button.className = `filter${category === activeCategory ? " active" : ""}`;
    button.dataset.category = category;
    button.textContent = label;
    if (category === "all") {
      const count = document.createElement("span");
      count.textContent = String(document.querySelectorAll(".product-card").length).padStart(2, "0");
      button.append(" ", count);
    }
    button.addEventListener("click", () => {
      filters.querySelector(".filter.active")?.classList.remove("active");
      button.classList.add("active");
      document.querySelectorAll(".product-card").forEach(card => {
        card.hidden = category !== "all" && card.dataset.category !== category;
      });
    });
    filters.append(button);
  }
}

async function loadPublishedProducts() {
  const { url, anonKey } = window.NANCY_SUPABASE_CONFIG || {};
  if (!url || !anonKey || !window.supabase?.createClient) return;
  const client = window.supabase.createClient(url, anonKey);
  const { data, error } = await client
    .from("products")
    .select("id,name,category,price,unit,image_url,badge")
    .eq("is_available", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Could not load products from Supabase:", error.message);
    return;
  }
  const grid = document.querySelector("#product-grid");
  grid.replaceChildren(...data.map(createProductCard));
  renderProductFilters();
}

loadPublishedProducts().catch(error => {
  console.error("Could not load products from Supabase:", error);
});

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
  window.open(`https://line.me/R/msg/text/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
});
