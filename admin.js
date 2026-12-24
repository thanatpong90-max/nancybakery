const config = window.NANCY_SUPABASE_CONFIG || {};
const loginPanel = document.querySelector("#login-panel");
const loginForm = document.querySelector("#login-form");
const passwordSetupForm = document.querySelector("#password-setup-form");
const dashboard = document.querySelector("#dashboard");
const setupNotice = document.querySelector("#setup-notice");
const loginMessage = document.querySelector("#login-message");
const passwordMessage = document.querySelector("#password-message");
const editorMessage = document.querySelector("#editor-message");
const productForm = document.querySelector("#product-form");
const imageFile = document.querySelector("#product-image-file");
const imageUrl = document.querySelector("#product-image-url");
const imagePreview = document.querySelector("#image-preview");
const productList = document.querySelector("#admin-product-list");
const toast = document.querySelector("#admin-toast");
let supabaseClient;
let currentUser;
let products = [];
let toastTimeout;
const authParams = new URLSearchParams(window.location.search);
const authAction = authParams.get("type") || new URLSearchParams(window.location.hash.slice(1)).get("type");

function setMessage(element, message, success = false) {
  element.textContent = message;
  element.classList.toggle("success", success);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2400);
}

function setLoggedIn(isLoggedIn) {
  loginPanel.hidden = isLoggedIn;
  dashboard.hidden = !isLoggedIn;
}

async function verifyOwner(user) {
  const { data, error } = await supabaseClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`ตรวจสอบสิทธิ์เจ้าของร้านไม่สำเร็จ: ${error.message}`);
  if (!data) throw new Error("บัญชีนี้ยังไม่ได้รับสิทธิ์เจ้าของร้าน กรุณาตั้งค่า user_id ในตาราง admin_users");
}

async function loadProducts() {
  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`โหลดเมนูไม่สำเร็จ: ${error.message}`);
  products = data;
  document.querySelector("#product-count").textContent = `${products.length} รายการ`;
  productList.replaceChildren();
  if (!products.length) {
    const empty = document.createElement("p");
    empty.className = "empty-admin";
    empty.textContent = "ยังไม่มีเมนู ลองเพิ่มเมนูแรกของร้านได้เลย";
    productList.append(empty);
    return;
  }

  for (const product of products) {
    const row = document.createElement("article");
    row.className = "admin-product-row";
    const image = document.createElement("img");
    image.src = product.image_url;
    image.alt = "";
    image.loading = "lazy";
    const info = document.createElement("div");
    info.className = "admin-product-info";
    const name = document.createElement("strong");
    name.textContent = product.name;
    const details = document.createElement("span");
    details.textContent = `${product.category} · ฿${Number(product.price).toLocaleString("th-TH")} / ${product.unit || "ชิ้น"}`;
    const availability = document.createElement("span");
    availability.className = product.is_available ? "" : "unavailable";
    availability.textContent = product.is_available ? "เปิดขาย" : "ซ่อนจากหน้าร้าน";
    info.append(name, details, availability);
    const actions = document.createElement("div");
    actions.className = "admin-row-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "แก้ไข";
    edit.addEventListener("click", () => beginEdit(product));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-product";
    remove.textContent = "ลบ";
    remove.addEventListener("click", () => deleteProduct(product));
    actions.append(edit, remove);
    row.append(image, info, actions);
    productList.append(row);
  }
}

function beginEdit(product) {
  document.querySelector("#editor-title").textContent = "แก้ไขเมนู";
  document.querySelector("#product-id").value = product.id;
  document.querySelector("#product-name").value = product.name;
  document.querySelector("#product-category").value = product.category;
  document.querySelector("#product-price").value = product.price;
  document.querySelector("#product-unit").value = product.unit || "ชิ้น";
  document.querySelector("#product-badge").value = product.badge || "";
  imageUrl.value = product.image_url || "";
  document.querySelector("#product-description").value = product.description || "";
  document.querySelector("#product-available").checked = product.is_available;
  imageFile.value = "";
  setPreview(product.image_url);
  document.querySelector("#save-product").innerHTML = "บันทึกการแก้ไข <span>↗</span>";
  document.querySelector("#cancel-edit").hidden = false;
  setMessage(editorMessage, "");
  document.querySelector("#product-name").focus();
  if (window.innerWidth < 850) document.querySelector(".product-editor").scrollIntoView({ behavior: "smooth" });
}

function resetForm() {
  productForm.reset();
  document.querySelector("#product-id").value = "";
  document.querySelector("#product-unit").value = "ชิ้น";
  document.querySelector("#product-available").checked = true;
  document.querySelector("#editor-title").textContent = "เพิ่มเมนูใหม่";
  document.querySelector("#save-product").innerHTML = "บันทึกเมนู <span>↗</span>";
  document.querySelector("#cancel-edit").hidden = true;
  imageFile.value = "";
  imagePreview.hidden = true;
  imagePreview.removeAttribute("src");
  setMessage(editorMessage, "");
}

function setPreview(url) {
  if (!url) {
    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");
    return;
  }
  imagePreview.src = url;
  imagePreview.hidden = false;
}

async function uploadProductImage(file) {
  if (file.size > 5 * 1024 * 1024) throw new Error("ไฟล์รูปต้องมีขนาดไม่เกิน 5 MB");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("รองรับไฟล์ JPG, PNG หรือ WebP เท่านั้น");
  }
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${currentUser.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabaseClient.storage.from("product-images").upload(path, file, {
    contentType: file.type,
    upsert: false
  });
  if (error) throw new Error(`อัปโหลดรูปไม่สำเร็จ: ${error.message}`);
  return supabaseClient.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

productForm.addEventListener("submit", async event => {
  event.preventDefault();
  const saveButton = document.querySelector("#save-product");
  saveButton.disabled = true;
  setMessage(editorMessage, "กำลังบันทึกเมนู…");
  try {
    let finalImageUrl = imageUrl.value.trim();
    if (imageFile.files[0]) finalImageUrl = await uploadProductImage(imageFile.files[0]);
    if (!finalImageUrl) throw new Error("กรุณาใส่ลิงก์รูปหรือเลือกรูปจากเครื่อง");

    const product = {
      name: document.querySelector("#product-name").value.trim(),
      category: document.querySelector("#product-category").value,
      price: Number(document.querySelector("#product-price").value),
      unit: document.querySelector("#product-unit").value.trim() || "ชิ้น",
      badge: document.querySelector("#product-badge").value.trim(),
      image_url: finalImageUrl,
      description: document.querySelector("#product-description").value.trim(),
      is_available: document.querySelector("#product-available").checked
    };
    const id = document.querySelector("#product-id").value;
    const query = id
      ? supabaseClient.from("products").update(product).eq("id", id)
      : supabaseClient.from("products").insert(product);
    const { error } = await query;
    if (error) throw new Error(`บันทึกไม่สำเร็จ: ${error.message}`);
    resetForm();
    await loadProducts();
    showToast(id ? "บันทึกการแก้ไขแล้ว ♡" : "เพิ่มเมนูแล้ว ♡");
  } catch (error) {
    setMessage(editorMessage, error.message);
  } finally {
    saveButton.disabled = false;
  }
});

async function deleteProduct(product) {
  if (!confirm(`ยืนยันลบเมนู “${product.name}” หรือไม่?`)) return;
  const { error } = await supabaseClient.from("products").delete().eq("id", product.id);
  if (error) {
    showToast(`ลบเมนูไม่สำเร็จ: ${error.message}`);
    return;
  }
  if (document.querySelector("#product-id").value === product.id) resetForm();
  await loadProducts();
  showToast("ลบเมนูแล้ว");
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type=submit]");
  button.disabled = true;
  setMessage(loginMessage, "กำลังเข้าสู่ระบบ…");
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: document.querySelector("#login-email").value.trim(),
      password: document.querySelector("#login-password").value
    });
    if (error) throw error;
    await verifyOwner(data.user);
    currentUser = data.user;
    setLoggedIn(true);
    setMessage(loginMessage, "");
    await loadProducts();
  } catch (error) {
    await supabaseClient.auth.signOut();
    setLoggedIn(false);
    setMessage(loginMessage, error.message || "เข้าสู่ระบบไม่สำเร็จ");
  } finally {
    button.disabled = false;
  }
});

passwordSetupForm.addEventListener("submit", async event => {
  event.preventDefault();
  const button = document.querySelector("#save-password");
  button.disabled = true;
  setMessage(passwordMessage, "กำลังบันทึกรหัสผ่าน…");
  try {
    const password = document.querySelector("#new-password").value;
    const confirmation = document.querySelector("#confirm-password").value;
    if (password !== confirmation) throw new Error("รหัสผ่านทั้งสองช่องไม่ตรงกัน");

    const { data, error } = await supabaseClient.auth.updateUser({ password });
    if (error) throw error;
    if (!data.user) throw new Error("ไม่พบข้อมูลบัญชีเจ้าของร้าน");
    await verifyOwner(data.user);
    currentUser = data.user;
    passwordSetupForm.hidden = true;
    setLoggedIn(true);
    setMessage(passwordMessage, "");
    await loadProducts();
  } catch (error) {
    setMessage(passwordMessage, error.message || "บันทึกรหัสผ่านไม่สำเร็จ");
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#sign-out").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    showToast(`ออกจากระบบไม่สำเร็จ: ${error.message}`);
    return;
  }
  currentUser = null;
  setLoggedIn(false);
});
document.querySelector("#cancel-edit").addEventListener("click", resetForm);
document.querySelector("#refresh-products").addEventListener("click", () => {
  loadProducts().catch(error => showToast(error.message));
});
imageFile.addEventListener("change", () => {
  const file = imageFile.files[0];
  if (file) setPreview(URL.createObjectURL(file));
});
imageUrl.addEventListener("input", () => {
  if (!imageFile.files[0]) setPreview(imageUrl.value.trim());
});

if (!config.url || !config.anonKey || !window.supabase?.createClient) {
  loginPanel.hidden = true;
  setupNotice.hidden = false;
} else {
  supabaseClient = window.supabase.createClient(config.url, config.anonKey);
  supabaseClient.auth.getSession().then(async ({ data, error }) => {
    if (error) {
      setMessage(loginMessage, `ตรวจสอบเซสชันไม่สำเร็จ: ${error.message}`);
      return;
    }
    if (!data.session) return;
    try {
      await verifyOwner(data.session.user);
      if (["invite", "recovery", "signup"].includes(authAction)) {
        loginForm.hidden = true;
        passwordSetupForm.hidden = false;
        setMessage(passwordMessage, "ตั้งรหัสผ่านใหม่เพื่อเข้าใช้งานหลังบ้าน");
        return;
      }
      currentUser = data.session.user;
      setLoggedIn(true);
      await loadProducts();
    } catch (verificationError) {
      await supabaseClient.auth.signOut();
      setMessage(loginMessage, verificationError.message);
    }
  });
}
const config = window.NANCY_SUPABASE_CONFIG || {};
const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const setupNotice = document.querySelector("#setup-notice");
const loginMessage = document.querySelector("#login-message");
const editorMessage = document.querySelector("#editor-message");
const productForm = document.querySelector("#product-form");
const imageFile = document.querySelector("#product-image-file");
const imageUrl = document.querySelector("#product-image-url");
const imagePreview = document.querySelector("#image-preview");
const productList = document.querySelector("#admin-product-list");
const toast = document.querySelector("#admin-toast");
let supabaseClient;
let currentUser;
let products = [];
let toastTimeout;

function setMessage(element, message, success = false) {
  element.textContent = message;
  element.classList.toggle("success", success);
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("show"), 2400);
}

function setLoggedIn(isLoggedIn) {
  loginPanel.hidden = isLoggedIn;
  dashboard.hidden = !isLoggedIn;
}

async function verifyOwner(user) {
  const { data, error } = await supabaseClient
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(`ตรวจสอบสิทธิ์เจ้าของร้านไม่สำเร็จ: ${error.message}`);
  if (!data) throw new Error("บัญชีนี้ยังไม่ได้รับสิทธิ์เจ้าของร้าน กรุณาตั้งค่า user_id ในตาราง admin_users");
}

async function loadProducts() {
  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`โหลดเมนูไม่สำเร็จ: ${error.message}`);
  products = data;
  document.querySelector("#product-count").textContent = `${products.length} รายการ`;
  productList.replaceChildren();
  if (!products.length) {
    const empty = document.createElement("p");
    empty.className = "empty-admin";
    empty.textContent = "ยังไม่มีเมนู ลองเพิ่มเมนูแรกของร้านได้เลย";
    productList.append(empty);
    return;
  }

  for (const product of products) {
    const row = document.createElement("article");
    row.className = "admin-product-row";
    const image = document.createElement("img");
    image.src = product.image_url;
    image.alt = "";
    image.loading = "lazy";
    const info = document.createElement("div");
    info.className = "admin-product-info";
    const name = document.createElement("strong");
    name.textContent = product.name;
    const details = document.createElement("span");
    details.textContent = `${product.category} · ฿${Number(product.price).toLocaleString("th-TH")} / ${product.unit || "ชิ้น"}`;
    const availability = document.createElement("span");
    availability.className = product.is_available ? "" : "unavailable";
    availability.textContent = product.is_available ? "เปิดขาย" : "ซ่อนจากหน้าร้าน";
    info.append(name, details, availability);
    const actions = document.createElement("div");
    actions.className = "admin-row-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "แก้ไข";
    edit.addEventListener("click", () => beginEdit(product));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-product";
    remove.textContent = "ลบ";
    remove.addEventListener("click", () => deleteProduct(product));
    actions.append(edit, remove);
    row.append(image, info, actions);
    productList.append(row);
  }
}

function beginEdit(product) {
  document.querySelector("#editor-title").textContent = "แก้ไขเมนู";
  document.querySelector("#product-id").value = product.id;
  document.querySelector("#product-name").value = product.name;
  document.querySelector("#product-category").value = product.category;
  document.querySelector("#product-price").value = product.price;
  document.querySelector("#product-unit").value = product.unit || "ชิ้น";
  document.querySelector("#product-badge").value = product.badge || "";
  imageUrl.value = product.image_url || "";
  document.querySelector("#product-description").value = product.description || "";
  document.querySelector("#product-available").checked = product.is_available;
  imageFile.value = "";
  setPreview(product.image_url);
  document.querySelector("#save-product").innerHTML = "บันทึกการแก้ไข <span>↗</span>";
  document.querySelector("#cancel-edit").hidden = false;
  setMessage(editorMessage, "");
  document.querySelector("#product-name").focus();
  if (window.innerWidth < 850) document.querySelector(".product-editor").scrollIntoView({ behavior: "smooth" });
}

function resetForm() {
  productForm.reset();
  document.querySelector("#product-id").value = "";
  document.querySelector("#product-unit").value = "ชิ้น";
  document.querySelector("#product-available").checked = true;
  document.querySelector("#editor-title").textContent = "เพิ่มเมนูใหม่";
  document.querySelector("#save-product").innerHTML = "บันทึกเมนู <span>↗</span>";
  document.querySelector("#cancel-edit").hidden = true;
  imageFile.value = "";
  imagePreview.hidden = true;
  imagePreview.removeAttribute("src");
  setMessage(editorMessage, "");
}

function setPreview(url) {
  if (!url) {
    imagePreview.hidden = true;
    imagePreview.removeAttribute("src");
    return;
  }
  imagePreview.src = url;
  imagePreview.hidden = false;
}

async function uploadProductImage(file) {
  if (file.size > 5 * 1024 * 1024) throw new Error("ไฟล์รูปต้องมีขนาดไม่เกิน 5 MB");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("รองรับไฟล์ JPG, PNG หรือ WebP เท่านั้น");
  }
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${currentUser.id}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabaseClient.storage.from("product-images").upload(path, file, {
    contentType: file.type,
    upsert: false
  });
  if (error) throw new Error(`อัปโหลดรูปไม่สำเร็จ: ${error.message}`);
  return supabaseClient.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

productForm.addEventListener("submit", async event => {
  event.preventDefault();
  const saveButton = document.querySelector("#save-product");
  saveButton.disabled = true;
  setMessage(editorMessage, "กำลังบันทึกเมนู…");
  try {
    let finalImageUrl = imageUrl.value.trim();
    if (imageFile.files[0]) finalImageUrl = await uploadProductImage(imageFile.files[0]);
    if (!finalImageUrl) throw new Error("กรุณาใส่ลิงก์รูปหรือเลือกรูปจากเครื่อง");

    const product = {
      name: document.querySelector("#product-name").value.trim(),
      category: document.querySelector("#product-category").value,
      price: Number(document.querySelector("#product-price").value),
      unit: document.querySelector("#product-unit").value.trim() || "ชิ้น",
      badge: document.querySelector("#product-badge").value.trim(),
      image_url: finalImageUrl,
      description: document.querySelector("#product-description").value.trim(),
      is_available: document.querySelector("#product-available").checked
    };
    const id = document.querySelector("#product-id").value;
    const query = id
      ? supabaseClient.from("products").update(product).eq("id", id)
      : supabaseClient.from("products").insert(product);
    const { error } = await query;
    if (error) throw new Error(`บันทึกไม่สำเร็จ: ${error.message}`);
    resetForm();
    await loadProducts();
    showToast(id ? "บันทึกการแก้ไขแล้ว ♡" : "เพิ่มเมนูแล้ว ♡");
  } catch (error) {
    setMessage(editorMessage, error.message);
  } finally {
    saveButton.disabled = false;
  }
});

async function deleteProduct(product) {
  if (!confirm(`ยืนยันลบเมนู “${product.name}” หรือไม่?`)) return;
  const { error } = await supabaseClient.from("products").delete().eq("id", product.id);
  if (error) {
    showToast(`ลบเมนูไม่สำเร็จ: ${error.message}`);
    return;
  }
  if (document.querySelector("#product-id").value === product.id) resetForm();
  await loadProducts();
  showToast("ลบเมนูแล้ว");
}

document.querySelector("#login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button[type=submit]");
  button.disabled = true;
  setMessage(loginMessage, "กำลังเข้าสู่ระบบ…");
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: document.querySelector("#login-email").value.trim(),
      password: document.querySelector("#login-password").value
    });
    if (error) throw error;
    await verifyOwner(data.user);
    currentUser = data.user;
    setLoggedIn(true);
    setMessage(loginMessage, "");
    await loadProducts();
  } catch (error) {
    await supabaseClient.auth.signOut();
    setLoggedIn(false);
    setMessage(loginMessage, error.message || "เข้าสู่ระบบไม่สำเร็จ");
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#sign-out").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    showToast(`ออกจากระบบไม่สำเร็จ: ${error.message}`);
    return;
  }
  currentUser = null;
  setLoggedIn(false);
});
document.querySelector("#cancel-edit").addEventListener("click", resetForm);
document.querySelector("#refresh-products").addEventListener("click", () => {
  loadProducts().catch(error => showToast(error.message));
});
imageFile.addEventListener("change", () => {
  const file = imageFile.files[0];
  if (file) setPreview(URL.createObjectURL(file));
});
imageUrl.addEventListener("input", () => {
  if (!imageFile.files[0]) setPreview(imageUrl.value.trim());
});

if (!config.url || !config.anonKey || !window.supabase?.createClient) {
  loginPanel.hidden = true;
  setupNotice.hidden = false;
} else {
  supabaseClient = window.supabase.createClient(config.url, config.anonKey);
  supabaseClient.auth.getSession().then(async ({ data, error }) => {
    if (error) {
      setMessage(loginMessage, `ตรวจสอบเซสชันไม่สำเร็จ: ${error.message}`);
      return;
    }
    if (!data.session) return;
    try {
      await verifyOwner(data.session.user);
      currentUser = data.session.user;
      setLoggedIn(true);
      await loadProducts();
    } catch (verificationError) {
      await supabaseClient.auth.signOut();
      setMessage(loginMessage, verificationError.message);
    }
  });
}
