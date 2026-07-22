/* ===================================================================
   app.js — منطق الموقع الرئيسي (المنتجات، السلة، الطلب)
=================================================================== */

let ALL_PRODUCTS = [];
const selectedSize = {}; // productId -> size

// ---------- Toast ----------
function toast(message, type = "success"){
  const wrap = document.querySelector(".toast-wrap");
  if(!wrap) return;
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = message;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// ---------- Skeleton ----------
function skeletonCards(container, count = 6){
  container.innerHTML = Array.from({length:count}).map(() => `
    <div class="skeleton-card">
      <div class="skeleton-block skel-img"></div>
      <div class="skeleton-block skel-line"></div>
      <div class="skeleton-block skel-line short"></div>
    </div>
  `).join("");
}

// ---------- Product Card ----------
function productCard(p){
  const sizes = ["small","medium","large"].filter(s => p[s] !== undefined && p[s] !== null && p[s] !== "");
  const current = selectedSize[p.id] || sizes[0];
  const price = p[current];
  const hasMultiSize = sizes.length > 1;

  return `
    <div class="product-card ${p.available === false ? "unavailable" : ""}" data-id="${p.id}">
      <div class="product-media"><img src="${p.image}" alt="${p.name}" loading="lazy"></div>
      <div class="product-body">
        <span class="product-badge">${p.category || "قهوة"}</span>
        <h3>${p.name}</h3>
        <p class="desc">${p.description || ""}</p>
        ${hasMultiSize ? `
        <div class="size-row" data-product="${p.id}">
          ${sizes.map(s => `<button type="button" class="size-chip ${s===current?"active":""}" data-size="${s}">${Cart.sizeLabel(s)}</button>`).join("")}
        </div>` : ""}
        <div class="product-footer">
          <span class="price" data-price>${price} ج.م</span>
          <button class="add-btn" type="button" data-add="${p.id}" ${p.available===false?"disabled":""} aria-label="إضافة إلى السلة">+</button>
        </div>
      </div>
    </div>
  `;
}

function renderProducts(container, products){
  if(!products.length){
    container.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
      <div class="icon">☕</div><h3>لا توجد منتجات حالياً</h3><p>سيتم إضافة المنتجات قريباً.</p>
    </div>`;
    return;
  }
  container.innerHTML = products.map(productCard).join("");
}

function wireProductEvents(container){
  container.addEventListener("click", (e) => {
    const chip = e.target.closest(".size-chip");
    if(chip){
      const row = chip.closest(".size-row");
      const productId = row.dataset.product;
      selectedSize[productId] = chip.dataset.size;
      row.querySelectorAll(".size-chip").forEach(c => c.classList.toggle("active", c === chip));
      const product = ALL_PRODUCTS.find(p => p.id === productId);
      const card = chip.closest(".product-card");
      card.querySelector("[data-price]").textContent = `${product[chip.dataset.size]} ج.م`;
      return;
    }
    const addBtn = e.target.closest("[data-add]");
    if(addBtn){
      const product = ALL_PRODUCTS.find(p => p.id === addBtn.dataset.add);
      const size = selectedSize[product.id] || (product.medium !== undefined ? "medium" : "small");
      Cart.add(product, size);
      toast(`تمت إضافة "${product.name}" إلى السلة ☕`, "success");
      addBtn.animate([{transform:"scale(1)"},{transform:"scale(1.25)"},{transform:"scale(1)"}], {duration:300});
    }
  });
}

async function loadProducts({ container, featuredOnly = false, categoryFilterEl = null }){
  skeletonCards(container, featuredOnly ? 4 : 8);
  const res = await API.getProducts();
  if(!res.success){
    container.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="icon">⚠️</div><h3>تعذر تحميل المنتجات</h3><p>حاول تحديث الصفحة.</p></div>`;
    return;
  }
  ALL_PRODUCTS = res.data;
  let list = featuredOnly ? ALL_PRODUCTS.slice(0, 4) : ALL_PRODUCTS;

  if(categoryFilterEl){
    const cats = ["الكل", ...new Set(ALL_PRODUCTS.map(p => p.category).filter(Boolean))];
    categoryFilterEl.innerHTML = cats.map((c,i) => `<button class="cat-btn ${i===0?"active":""}" data-cat="${c}">${c}</button>`).join("");
    categoryFilterEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".cat-btn");
      if(!btn) return;
      categoryFilterEl.querySelectorAll(".cat-btn").forEach(b => b.classList.toggle("active", b===btn));
      const cat = btn.dataset.cat;
      const filtered = cat === "الكل" ? ALL_PRODUCTS : ALL_PRODUCTS.filter(p => p.category === cat);
      renderProducts(container, filtered);
    });
  }

  renderProducts(container, list);
  wireProductEvents(container);
}

// ---------- Cart Drawer ----------
function renderCartDrawer(){
  const itemsEl = document.querySelector(".cart-items");
  const summaryTotal = document.querySelector("[data-cart-total]");
  if(!itemsEl) return;
  const items = Cart.get();

  if(!items.length){
    itemsEl.innerHTML = `<div class="empty-state"><div class="icon">🛒</div><h3>السلة فارغة</h3><p>أضف بعض المشروبات الرائعة!</p></div>`;
  } else {
    itemsEl.innerHTML = items.map(i => `
      <div class="cart-item" data-line="${i.lineId}">
        <img src="${i.image}" alt="${i.name}">
        <div class="ci-info">
          <h4>${i.name}</h4>
          <small>${Cart.sizeLabel(i.size)} · ${i.price} ج.م</small>
          <div class="qty-row">
            <button class="qty-btn" data-qty="-1">−</button>
            <span>${i.qty}</span>
            <button class="qty-btn" data-qty="1">+</button>
            <a class="ci-remove" data-remove>حذف</a>
          </div>
        </div>
      </div>
    `).join("");
  }
  if(summaryTotal) summaryTotal.textContent = `${Cart.total()} ج.م`;
}

function initCartDrawer(){
  const drawer = document.querySelector(".cart-drawer");
  const overlay = document.querySelector(".overlay");
  if(!drawer) return;

  const open = () => { drawer.classList.add("open"); overlay.classList.add("open"); renderCartDrawer(); };
  const close = () => { drawer.classList.remove("open"); overlay.classList.remove("open"); };

  document.querySelectorAll("[data-open-cart]").forEach(b => b.addEventListener("click", open));
  document.querySelector(".cart-close")?.addEventListener("click", close);
  overlay?.addEventListener("click", () => { close(); closeModal(); });

  document.querySelector(".cart-items").addEventListener("click", (e) => {
    const item = e.target.closest(".cart-item");
    if(!item) return;
    const lineId = item.dataset.line;
    if(e.target.dataset.qty) Cart.updateQty(lineId, Number(e.target.dataset.qty));
    if(e.target.dataset.remove !== undefined) Cart.remove(lineId);
  });

  document.addEventListener("cart:changed", renderCartDrawer);

  document.querySelector("[data-checkout]")?.addEventListener("click", () => {
    if(!Cart.get().length){ toast("السلة فارغة، أضف منتجات أولاً", "error"); return; }
    close();
    openModal();
  });
}

// ---------- Checkout Modal ----------
function openModal(){
  document.querySelector(".modal-overlay")?.classList.add("open");
  document.querySelector(".overlay")?.classList.add("open");
  renderOrderSummary();
}
function closeModal(){
  document.querySelector(".modal-overlay")?.classList.remove("open");
}

function renderOrderSummary(){
  const el = document.querySelector("[data-order-summary]");
  if(!el) return;
  const items = Cart.get();
  el.innerHTML = items.map(i => `<div class="summary-row"><span>${i.name} (${Cart.sizeLabel(i.size)}) × ${i.qty}</span><span>${i.price*i.qty} ج.م</span></div>`).join("")
    + `<div class="summary-row total"><span>الإجمالي</span><span>${Cart.total()} ج.م</span></div>`;
}

function initCheckoutForm(){
  const form = document.querySelector("#checkout-form");
  if(!form) return;

  form.querySelectorAll('input[name="deliveryType"]').forEach(radio => {
    radio.addEventListener("change", () => {
      form.querySelectorAll(".radio-chip").forEach(c => c.classList.toggle("active", c.querySelector("input").checked));
      document.querySelector("#address-group").classList.toggle("hidden", radio.value === "pickup" && radio.checked);
    });
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const submitBtn = form.querySelector(".submit-btn");
    const fd = new FormData(form);
    const deliveryType = fd.get("deliveryType");

    if(deliveryType === "delivery" && !fd.get("address").trim()){
      toast("برجاء إدخال العنوان للتوصيل", "error");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span class="spinner"></span> جاري الإرسال...`;

    const items = Cart.get();
    const order = {
      customerName: fd.get("customerName"),
      phone: fd.get("phone"),
      address: deliveryType === "delivery" ? fd.get("address") : "استلام من المقهى",
      deliveryType,
      products: items.map(i => `${i.name} (${Cart.sizeLabel(i.size)}) ×${i.qty}`).join(" | "),
      quantity: items.reduce((s,i)=>s+i.qty,0),
      total: Cart.total(),
      notes: fd.get("notes") || "",
    };

    const res = await API.addOrder(order);
    submitBtn.disabled = false;
    submitBtn.innerHTML = "إرسال الطلب";

    if(res.success){
      Cart.clear();
      showSuccessScreen();
    } else {
      toast(res.error || "حدث خطأ، حاول مرة أخرى", "error");
    }
  });
}

function showSuccessScreen(){
  const modal = document.querySelector(".modal");
  modal.innerHTML = `
    <div class="success-box">
      <div class="circle">☕</div>
      <h3>تم إرسال طلبك بنجاح</h3>
      <p>وسيتم التواصل معك قريباً لتأكيد الطلب.</p>
      <button class="btn btn-primary" style="margin-top:26px; justify-content:center; width:100%;" data-close-success>حسناً، شكراً</button>
    </div>
  `;
  modal.querySelector("[data-close-success]").addEventListener("click", () => {
    closeModal();
    document.querySelector(".overlay")?.classList.remove("open");
    location.reload();
  });
}

// ---------- Mobile Nav ----------
function initMobileNav(){
  const toggle = document.querySelector(".menu-toggle");
  const links = document.querySelector(".nav-links");
  toggle?.addEventListener("click", () => links.classList.toggle("open"));
}

// ---------- Init ----------
document.addEventListener("DOMContentLoaded", () => {
  initMobileNav();
  initCartDrawer();
  initCheckoutForm();

  const featuredGrid = document.querySelector("[data-featured-products]");
  if(featuredGrid) loadProducts({ container: featuredGrid, featuredOnly: true });

  const menuGrid = document.querySelector("[data-menu-products]");
  if(menuGrid) loadProducts({ container: menuGrid, categoryFilterEl: document.querySelector("[data-cat-filter]") });
});
