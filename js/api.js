/* ===================================================================
   api.js — Google Apps Script API
=================================================================== */

const API = (() => {

  // ضع رابط الـ Web App بعد عمل Deploy
  const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzNmJ9XMy_FHtQeEZyGd8vZyVPJFfqhkmIG8GpVWOzap6SUImqdP_c1RIaNM59k_6MllQ/exec";

  // false = استخدام Google Sheets
  // true = استخدام LocalStorage (Demo)
  const DEMO_MODE = false;

  const DEMO_PRODUCTS = [];

  function loadLocal(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v ?? fallback;
    } catch {
      return fallback;
    }
  }

  function saveLocal(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  if (DEMO_MODE && !localStorage.getItem("bs_products")) {
    saveLocal("bs_products", DEMO_PRODUCTS);
  }

  if (DEMO_MODE && !localStorage.getItem("bs_orders")) {
    saveLocal("bs_orders", []);
  }

  async function callScript(action, params = {}, method = "GET") {

    if (DEMO_MODE) {
      return demoRouter(action, params);
    }

    try {

      if (method === "GET") {

        let url = `${SCRIPT_URL}?action=${encodeURIComponent(action)}`;

        Object.entries(params).forEach(([key, value]) => {
          url += `&${encodeURIComponent(key)}=${encodeURIComponent(value)}`;
        });

        const response = await fetch(url);

        return await response.json();

      } else {

        const response = await fetch(SCRIPT_URL, {
          method: "POST",
          headers: {
            "Content-Type": "text/plain;charset=utf-8"
          },
          body: JSON.stringify({
            action,
            ...params
          })
        });

        return await response.json();
      }

    } catch (err) {

      console.error(err);

      return {
        success: false,
        error: err.message
      };
    }
  }

  /* ===========================
      DEMO MODE
  ============================ */

  function demoRouter(action, params) {

    return new Promise(resolve => {

      setTimeout(() => {

        let products = loadLocal("bs_products", DEMO_PRODUCTS);
        let orders = loadLocal("bs_orders", []);

        switch (action) {

          case "getProducts":

            resolve({
              success: true,
              data: products
            });

            break;

          case "getOrders":

            resolve({
              success: true,
              data: orders
            });

            break;

          case "addOrder":

            const order = {
              id: "ORD" + Date.now(),
              date: new Date().toISOString(),
              status: "Pending",
              ...params
            };

            orders.unshift(order);

            saveLocal("bs_orders", orders);

            resolve({
              success: true,
              data: order
            });

            break;

          case "addProduct":

            const product = {
              id: "P" + Date.now(),
              available: true,
              ...params
            };

            products.unshift(product);

            saveLocal("bs_products", products);

            resolve({
              success: true,
              data: product
            });

            break;

          case "updateProduct":

            products = products.map(p =>
              p.id === params.id ? { ...p, ...params } : p
            );

            saveLocal("bs_products", products);

            resolve({
              success: true
            });

            break;

          case "deleteProduct":

            products = products.filter(p => p.id !== params.id);

            saveLocal("bs_products", products);

            resolve({
              success: true
            });

            break;

          case "updateOrderStatus":

            orders = orders.map(o =>
              o.id === params.id
                ? {
                    ...o,
                    status: params.status
                  }
                : o
            );

            saveLocal("bs_orders", orders);

            resolve({
              success: true
            });

            break;

          default:

            resolve({
              success: false,
              error: "Unknown action"
            });

        }

      }, 300);

    });

  }

  return {

    isDemo: DEMO_MODE,

    getProducts() {
      return callScript("getProducts");
    },

    getOrders() {
      return callScript("getOrders");
    },

    addOrder(order) {
      return callScript("addOrder", order, "POST");
    },

    addProduct(product) {
      return callScript("addProduct", product, "POST");
    },

    updateProduct(product) {
      return callScript("updateProduct", product, "POST");
    },

    deleteProduct(id) {
      return callScript("deleteProduct", { id }, "POST");
    },

    updateOrderStatus(id, status) {
      return callScript("updateOrderStatus", {
        id,
        status
      }, "POST");
    }

  };

})();