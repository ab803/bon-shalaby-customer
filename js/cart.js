/* ===================================================================
   cart.js — إدارة السلة (Local Storage)
=================================================================== */

const Cart = (() => {
  const KEY = "bs_cart";

  function get(){
    try{ return JSON.parse(localStorage.getItem(KEY)) || []; }
    catch(e){ return []; }
  }
  function save(items){
    localStorage.setItem(KEY, JSON.stringify(items));
    document.dispatchEvent(new CustomEvent("cart:changed"));
  }

  function add(product, size){
    const items = get();
    const price = product[size] ?? product.medium ?? product.small ?? product.large;
    const lineId = `${product.id}-${size}`;
    const existing = items.find(i => i.lineId === lineId);
    if(existing){
      existing.qty += 1;
    } else {
      items.push({
        lineId, id: product.id, name: product.name, image: product.image,
        size, price, qty: 1
      });
    }
    save(items);
  }

  function updateQty(lineId, delta){
    let items = get();
    items = items.map(i => i.lineId === lineId ? { ...i, qty: Math.max(1, i.qty + delta) } : i);
    save(items);
  }

  function remove(lineId){
    save(get().filter(i => i.lineId !== lineId));
  }

  function clear(){ save([]); }

  function count(){ return get().reduce((s,i) => s + i.qty, 0); }
  function total(){ return get().reduce((s,i) => s + i.price * i.qty, 0); }

  function sizeLabel(size){
    return { small:"صغير", medium:"وسط", large:"كبير" }[size] || size;
  }

  return { get, add, updateQty, remove, clear, count, total, sizeLabel };
})();

document.addEventListener("cart:changed", () => {
  document.querySelectorAll(".cart-count").forEach(el => el.textContent = Cart.count());
});

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".cart-count").forEach(el => el.textContent = Cart.count());
});
