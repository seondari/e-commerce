let allProducts = [];

function rupiah(n) {
  return "Rp " + Number(n).toLocaleString("id-ID");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function getWishLocal() {
  try { return JSON.parse(localStorage.getItem("wishlist")) || []; }
  catch { return []; }
}

function checkWish(id) { return getWishLocal().includes(Number(id)); }

function handleWish(id, btn) {
  const numId = Number(id);
  let list = getWishLocal();
  const exists = list.includes(numId);
  if (exists) {
    list = list.filter(item => item !== numId);
    if (window.showToast) showToast("Dihapus dari wishlist");
  } else {
    list.push(numId);
    if (window.showToast) showToast("Ditambahkan ke wishlist");
  }
  localStorage.setItem("wishlist", JSON.stringify(list));
  if (window.updateWishlistBadge) updateWishlistBadge();
  const active = !exists;
  const icon = btn.querySelector("i");
  if (icon) {
    icon.className = (active ? "fa-solid" : "fa-regular") + " fa-heart";
    icon.style.color = active ? "var(--danger)" : "";
  }
  btn.setAttribute("aria-pressed", String(active));
}

function cardHTML(p, index) {
  const wished = checkWish(p.id);
  const name = escapeHTML(p.name);
  const category = escapeHTML(p.category);
  const image = escapeHTML(p.image);
  const description = escapeHTML(p.description);
  const id = Number(p.id);
  return `
    <article class="product-card" style="animation: slideIn .28s ease both; animation-delay:${Math.min(index, 8) * 35}ms">
      <a href="product-detail.html?id=${encodeURIComponent(id)}" class="card-link" aria-label="Lihat ${name}">
        <img src="${image}" alt="${name}" loading="lazy">
        <div class="info">
          <span class="tag">${category}</span>
          <h3>${name}</h3>
          <p class="price">${rupiah(p.price)}</p>
        </div>
      </a>
      <div class="product-actions" style="display:flex; border-top:1px solid var(--border);">
        <button class="btn" style="flex:1;" onclick="addToCart(${id})" aria-label="Tambah ${name} ke keranjang">
          <i class="fa-solid fa-cart-plus"></i> Tambah
        </button>
        <button type="button" class="icon-btn" style="margin:0; border:none; border-radius:0; width:46px; height:auto;" onclick="handleWish(${id}, this)" title="Tambah ke Wishlist" aria-label="Tambah ${name} ke wishlist" aria-pressed="${wished}">
          <i class="${wished ? "fa-solid" : "fa-regular"} fa-heart" style="${wished ? "color:var(--danger);" : ""}"></i>
        </button>
      </div>
    </article>`;
}

function applyFilters() {
  const list = document.getElementById("product-list");
  if (!list) return;
  const q = document.getElementById("search").value.trim().toLowerCase();
  const cat = document.getElementById("category").value;
  const sort = document.getElementById("sort").value;
  const result = allProducts.filter(p =>
    (cat === "all" || p.category === cat) &&
    (`${p.name} ${p.description} ${p.category}`).toLowerCase().includes(q)
  );
  if (sort === "low") result.sort((a, b) => a.price - b.price);
  if (sort === "high") result.sort((a, b) => b.price - a.price);
  if (sort === "az") result.sort((a, b) => a.name.localeCompare(b.name, "id"));

  document.getElementById("result-count").textContent = `${result.length} produk ditemukan`;
  list.innerHTML = result.length
    ? result.map(cardHTML).join("")
    : '<div class="empty" role="status"><i class="fa-solid fa-magnifying-glass"></i><strong>Produk tidak ditemukan</strong><p>Coba ubah kata kunci atau pilih kategori lain.</p></div>';
}

function showProductSkeletons(list) {
  list.setAttribute("aria-busy", "true");
  list.innerHTML = Array.from({ length: 6 }, () => `
    <div class="skeleton-card" aria-hidden="true">
      <div class="skeleton skeleton-image"></div>
      <div class="skeleton skeleton-line"></div>
      <div class="skeleton skeleton-line short"></div>
    </div>`).join("");
}

async function loadProducts() {
  const list = document.getElementById("product-list");
  if (!list) return;
  showProductSkeletons(list);
  try {
    const res = await fetch("../data/products.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error("Format data produk tidak valid");
    allProducts = data;
    const cats = [...new Set(allProducts.map(p => p.category).filter(Boolean))];
    document.getElementById("category").innerHTML =
      '<option value="all">Semua kategori</option>' +
      cats.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
    ["search", "category", "sort"].forEach(id =>
      document.getElementById(id).addEventListener("input", applyFilters));
    list.setAttribute("aria-busy", "false");
    applyFilters();
  } catch (err) {
    console.error("Gagal memuat produk:", err);
    list.setAttribute("aria-busy", "false");
    list.innerHTML = `<div class="load-error" role="alert"><i class="fa-solid fa-triangle-exclamation"></i><strong>Produk belum bisa dimuat.</strong><p>Periksa koneksi atau coba lagi sebentar.</p><button class="btn" type="button" onclick="loadProducts()"><i class="fa-solid fa-rotate-right"></i> Coba lagi</button></div>`;
  }
}

async function loadDetail() {
  const box = document.getElementById("product-detail");
  if (!box) return;
  const id = Number(new URLSearchParams(location.search).get("id"));
  box.setAttribute("aria-busy", "true");
  box.innerHTML = '<div class="load-error" role="status"><i class="fa-solid fa-spinner fa-spin"></i><p>Memuat detail produk...</p></div>';
  try {
    const res = await fetch("../data/products.json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const products = await res.json();
    const p = products.find(x => x.id === id);
    box.setAttribute("aria-busy", "false");
    if (!p) {
      box.innerHTML = '<div class="empty" role="status"><i class="fa-regular fa-face-frown"></i><strong>Produk tidak ditemukan.</strong><p>Produk mungkin sudah tidak tersedia.</p><a href="products.html" class="btn">Lihat semua produk</a></div>';
      return;
    }
    const wished = checkWish(p.id);
    const name = escapeHTML(p.name);
    box.innerHTML = `
      <div>
        <a href="products.html" class="back"><i class="fa-solid fa-arrow-left"></i> Kembali ke produk</a><br>
        <img src="${escapeHTML(p.image)}" alt="${name}">
      </div>
      <div class="detail-info">
        <span class="tag">${escapeHTML(p.category)}</span>
        <h2>${name}</h2>
        <p class="price">${rupiah(p.price)}</p>
        <p>${escapeHTML(p.description)}</p>
        <div style="display:flex; gap:10px; align-items:center; margin-top:16px;">
          <button class="btn" style="margin-top:0;" onclick="addToCart(${Number(p.id)})">
            <i class="fa-solid fa-cart-plus"></i> Tambah ke Keranjang
          </button>
          <button type="button" class="icon-btn" style="width:44px; height:44px; border-radius:10px; margin:0;" onclick="handleWish(${Number(p.id)}, this)" title="Tambah ke Wishlist" aria-label="Tambah ${name} ke wishlist" aria-pressed="${wished}">
            <i class="${wished ? "fa-solid" : "fa-regular"} fa-heart" style="${wished ? "color:var(--danger);" : ""}"></i>
          </button>
        </div>
      </div>`;
  } catch (err) {
    console.error("Gagal memuat detail produk:", err);
    box.setAttribute("aria-busy", "false");
    box.innerHTML = '<div class="load-error" role="alert"><i class="fa-solid fa-triangle-exclamation"></i><strong>Detail produk gagal dimuat.</strong><p>Periksa koneksi lalu muat ulang halaman.</p></div>';
  }
}

loadProducts();
loadDetail();
