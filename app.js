
const SUPABASE_URL = "https://inrqvnddcjaarjrwqbei.supabase.co";
const SUPABASE_KEY = "sb_publishable_OuYXRM31Ih71RVCswfTOsw_S9zXTXMU";

const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const CART_KEY = "prescott_cart_v1";

const readCart = () => {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY) || "[]");
  } catch {
    return [];
  }
};

const saveCart = cart => {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCount();
};

const money = n => "$" + Number(n).toFixed(2);

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function updateCount() {
  const el = document.getElementById("cart-count");
  if (el) {
    el.textContent = readCart().reduce((s, x) => s + x.qty, 0);
  }
}

function toast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.style.display = "block";
  setTimeout(() => el.style.display = "none", 2200);
}

document.querySelectorAll(".menu-toggle").forEach(b => {
  b.addEventListener("click", () => {
    document.querySelector(".site-header nav")?.classList.toggle("open");
  });
});

/* TIENDA */

async function loadShop() {
  const container = document.getElementById("products-container");
  if (!container) return;

  const { data, error } = await sb
    .from("products")
    .select("*")
    .eq("active", true);

  if (error) {
    container.innerHTML = "<p>No se pudo cargar la tienda.</p>";
    console.error(error);
    return;
  }

  if (!data || !data.length) {
    container.innerHTML = "<p>Próximamente nuevas piezas.</p>";
    return;
  }

  // Orden de categorías
  const categoryOrder = ["Camisas", "Camisetas", "Pantalones", "Accesorios", "Otros"];

  data.sort((a, b) => {
    const ai = categoryOrder.indexOf(a.category);
    const bi = categoryOrder.indexOf(b.category);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  const categories = [...new Set(data.map(p => p.category || "Otros"))];

  // Dibujar los productos en la tienda
  container.innerHTML = categories.map(category => {
    const products = data.filter(p => (p.category || "Otros") === category);

    return `
      <h2>${esc(category)}</h2>
      <div class="product-grid">
        ${products.map(p => {
          const sizes = Array.isArray(p.sizes) ? p.sizes : [];
          const colors = Array.isArray(p.colors) ? p.colors : [];
          const firstColor = colors[0] || "Único";
          const firstImage = colorImage(p, firstColor);

          return `
            <article class="product-card" data-product="${esc(p.id)}">
              <div class="product-image">
                ${firstImage
                  ? `<img class="product-photo" src="${esc(firstImage)}" alt="${esc(p.name)}">`
                  : `<div class="product-placeholder"></div>`
                }
              </div>
              <div class="product-info">
                <div>
                  <h3>${esc(p.name)}</h3>
                  <p>${esc(p.description || "")}</p>
                </div>
                <strong>${money(p.price)}</strong>
${Number(p.stock) <= 0 ? '<span class="stock-badge">AGOTADO</span>' : ''}
              </div>
              ${colors.length ? `
                <label>Color
                  <select class="color-select">
                    ${colors.map(c => `<option>${esc(c)}</option>`).join("")}
                  </select>
                </label>` : ""}
              ${sizes.length ? `
                <label>Talla
                  <select class="size-select">
                    ${sizes.map(s => `<option>${esc(s)}</option>`).join("")}
                  </select>
                </label>` : ""}
              <button class="button dynamic-add" type="button" ${Number(p.stock) <= 0 ? "disabled" : ""}>
  ${Number(p.stock) <= 0 ? "AGOTADO" : "Añadir al carrito"}
</button>
            </article>
          `;
        }).join("")}
      </div>
    `;
  }).join("");

  // Imágenes específicas por color
 function colorImage(product, color) {
  const colorImages = product.color_images || {};

  if (colorImages[color]) {
    return colorImages[color];
  }

  const name = product.name.toUpperCase();

  if (name === "SIENNA") {
    if (color === "Gris oscuro") return "assets/sienna-gris-oscuro.jpeg";
    if (color === "Verde olivo") return "assets/sienna-verde-olivo.jpeg";
  }

  if (name === "MILANO") {
    if (color === "Blanco") return "assets/milano-blanco.jpeg";
    if (color === "Celeste") return "assets/milano-celeste.jpeg";
  }

  return product.image_url || "";
}

  // Cambiar imagen al seleccionar color
  container.querySelectorAll(".product-card").forEach(card => {
    const product = data.find(p => String(p.id) === card.dataset.product);
    const colorSelect = card.querySelector(".color-select");
    const image = card.querySelector(".product-photo");

    if (colorSelect && image && product) {
      colorSelect.addEventListener("change", () => {
        const newImage = colorImage(product, colorSelect.value);

if (newImage) {
  image.src = newImage;
}
      });
    }
  });

  // Añadir al carrito
  container.querySelectorAll(".dynamic-add").forEach(button => {
    button.addEventListener("click", () => {
      const card = button.closest(".product-card");
      const product = data.find(p => String(p.id) === card.dataset.product);

      const color = card.querySelector(".color-select")?.value || "Único";
      const size = card.querySelector(".size-select")?.value || "Única";

      addToCart(product, color, size);
    });
  });
}

function addToCart(product, color, size) {
  if (!product || Number(product.stock) <= 0) {
    toast("Producto agotado");
    return;
  }

  const cart = readCart();

  const found = cart.find(x =>
    x.product_id === product.id &&
    x.color === color &&
    x.size === size
  );

  const currentQty = found ? Number(found.qty) : 0;

  if (currentQty >= Number(product.stock)) {
    toast("No hay más unidades disponibles");
    return;
  }

  if (found) {
    found.qty++;
  } else {
    cart.push({
      product_id: product.id,
      product: product.name,
      color,
      size,
      price: Number(product.price),
      qty: 1,
      stock: Number(product.stock),
      image: (product.color_images || {})[color] || product.image_url || ""
    });
  }

  saveCart(cart);
  toast(product.name + " añadido a tu bolsa");
}

  const found = cart.find(x =>
    x.product === product.name &&
    x.color === color &&
    x.size === size
  );

  if (found) {
    found.qty++;
  } else {
    cart.push({
      product: product.name,
      color,
      size,
      price: Number(product.price),
      qty: 1,
      image: (product.color_images || {})[color] || product.image_url || ""
    });
  }

  saveCart(cart);
  toast(product.name + " añadido a tu bolsa");
}

/* CARRITO */

function renderCart() {
  const wrap = document.getElementById("cart-items");
  const totalEl = document.getElementById("cart-total");

  if (!wrap) return;

  let cart = readCart();

  if (!cart.length) {
    wrap.innerHTML = `
      <div class="empty">
        <p>Tu bolsa está vacía.</p>
        <a class="text-link" href="tienda.html">Explorar tienda ↗</a>
      </div>
    `;

    if (totalEl) totalEl.textContent = money(0);
    updateCount();
    return;
  }

  wrap.innerHTML = `
    ${cart.map((x, i) => `
      <div class="cart-row">
        <div class="cart-product">
          <h3>${esc(x.product || "Producto")}</h3>
          <p>Color: ${esc(x.color || "Único")}</p>
          <p>Talla: ${esc(x.size || "Única")}</p>
          <p>Precio: ${money(x.price || 0)}</p>
        </div>

        <div class="qty-controls">
          <button type="button" data-action="minus" data-i="${i}">−</button>
          <span>${Number(x.qty) || 1}</span>
          <button type="button" data-action="plus" data-i="${i}">+</button>

          <p><strong>${money((Number(x.price) || 0) * (Number(x.qty) || 1))}</strong></p>

          <button type="button" data-action="remove" data-i="${i}">
            Eliminar
          </button>
        </div>
      </div>
    `).join("")}

    <button type="button" id="clear-cart" class="button">
      Vaciar carrito
    </button>
  `;

  const total = cart.reduce(
    (sum, x) => sum + (Number(x.price) || 0) * (Number(x.qty) || 1),
    0
  );

  if (totalEl) totalEl.textContent = money(total);

  wrap.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
      const index = Number(button.dataset.i);
      const action = button.dataset.action;
      const currentCart = readCart();

      if (!currentCart[index]) return;

      if (action === "plus") {
  if (currentCart[index].qty >= Number(currentCart[index].stock || 0)) {
    toast("No hay más unidades disponibles");
    return;
  }

  currentCart[index].qty++;
}

      if (action === "minus") {
        currentCart[index].qty--;

        if (currentCart[index].qty <= 0) {
          currentCart.splice(index, 1);
        }
      }

      if (action === "remove") {
        currentCart.splice(index, 1);
      }

      saveCart(currentCart);
      renderCart();
    });
  });

  document.getElementById("clear-cart")?.addEventListener("click", () => {
    localStorage.removeItem(CART_KEY);
    saveCart([]);
    renderCart();
  });

  updateCount();
}


/* ENVIAR PEDIDO A SUPABASE */

const form = document.getElementById("order-form");

if (form) {
  form.addEventListener("submit", async e => {
    e.preventDefault();

    const cart = readCart();

    if (!cart.length) {
      alert("Tu carrito está vacío.");
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "Enviando pedido...";

    const formData = new FormData(form);

    try {
      const { data: orderId, error } = await sb.rpc("create_order", {
        p_customer_name: formData.get("name"),
        p_phone: formData.get("phone"),
        p_address: formData.get("address"),
        p_notes: formData.get("notes") || "",
        p_items: cart.map(x => ({
          product_name: x.product,
          color: x.color,
          size: x.size,
          quantity: x.qty,
          unit_price: x.price
        }))
      });

      if (error) throw error;

      alert("¡Pedido enviado correctamente! Prescott Club se pondrá en contacto contigo.");

      saveCart([]);
      form.reset();
      renderCart();

    } catch (error) {
      console.error(error);
      alert("Error al enviar el pedido: " + (error.message || "Inténtalo nuevamente."));
    } finally {
      button.disabled = false;
      button.textContent = originalText;
    }
  });
}




updateCount();
loadShop();
renderCart();
