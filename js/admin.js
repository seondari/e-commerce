(function () {
  const SESSION_KEY = "adminSession";
  const isDashboard = location.pathname.endsWith("/admin.html");

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function rupiah(value) {
    return "Rp " + Number(value || 0).toLocaleString("id-ID");
  }

  function session() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
  }

  function authHeaders() {
    const current = session();
    if (!current) return {};
    return { Authorization: "Basic " + btoa(`${current.username}:${current.password}`) };
  }

  async function readApi(url, options = {}) {
    const res = await fetch(url, options);
    let data = {};
    try { data = await res.json(); } catch {}
    if (!res.ok) throw new Error(data.message || `Permintaan gagal (${res.status})`);
    return data;
  }

  const loginForm = document.getElementById("admin-login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async event => {
      event.preventEvent();
      const username = document.getElementById("admin-username").value.trim();
      const password = document.getElementById("admin-password").value;
      const message = document.getElementById("admin-login-msg");
      message.textContent = "Memproses...";
      try {
        await readApi("/api/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password })
        });
        localStorage.setItem(SESSION_KEY, JSON.stringify({ username, password }));
        location.href = "admin.html";
      } catch (error) { message.textContent = error.message; }
    });
  }

  if (!isDashboard) return;

  const current = session();
  if (!current) {
    location.href = "admin-login.html";
    return;
  }

  let products = [];
  const form = document.getElementById("product-form");
  const tableBody = document.getElementById("admin-product-list");
  const status = document.getElementById("admin-status");

  document.getElementById("admin-logout").addEventListener("click", () => {
    localStorage.removeItem(SESSION_KEY);
    location.href = "admin-login.html";
  });

  function renderProducts(query = "") {
    const normalized = query.trim().toLowerCase();
    const filtered = products.filter(p =>
      `${p.name} ${p.category} ${p.description}`.toLowerCase().includes(normalized)
    );
    status.textContent = `${filtered.length} produk`;
    if (!filtered.length) {
      tableBody.innerHTML = '<tr><td colspan="5"><div class="admin-empty">Tidak ada produk.</div></td></tr>';
      return;
    }
    tableBody.innerHTML = filtered.map(product => `
      <tr>
        <td><div class="admin-product">
          <img src="${esc(product.image)}" alt="${esc(product.name)}" onerror="this.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2260%22 height=%2260%22%3E%3Crect width=%22100%25%22 height=%22100%25%22 fill=%22%23e2e8f0%22/%3E%3C/svg%3E'">
          <div><div class="admin-product-name">${esc(product.name)}</div><small class="muted">ID ${Number(product.id)}</small></div>
        </div></td>
        <td>${esc(product.category)}</td>
        <td>${rupiah(product.price)}</td>
        <td class="${Number(product.stock) <= 5 ? "stock-low" : ""}">${Number(product.stock || 0)}</td>
        <td><div class="admin-actions">
          <button class="admin-action edit" type="button" data-edit="${Number(product.id)}" title="Edit"><i class="fa-solid fa-pencil"></i></button>
          <button class="admin-action delete" type="button" data-delete="${Number(product.id)}" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </div></td>
      </tr>`).join("");
  }

  async function loadProducts() {
    status.textContent = "Memuat produk...";
    try {
      products = await readApi("/api/products");
      renderProducts(document.getElementById("admin-search").value);
    } catch (error) {
      status.textContent = error.message;
      tableBody.innerHTML = '<tr><td colspan="5"><div class="admin-empty">Gagal memuat produk.</div></td></tr>';
    }
  }

  function resetForm() {
    form.reset();
    document.getElementById("product-id").value = "";
    document.getElementById("product-stock").value = "0";
    document.getElementById("form-title").textContent = "Tambah Produk";
    document.getElementById("cancel-edit").hidden = true;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const id = document.getElementById("product-id").value;
    const body = {
      name: document.getElementById("product-name").value,
      category: document.getElementById("product-category").value,
      price: document.getElementById("product-price").value,
      stock: document.getElementById("product-stock").value,
      image: document.getElementById("product-image").value,
      description: document.getElementById("product-description").value
    };
    const message = document.getElementById("product-form-msg");
    message.textContent = "Menyimpan...";
    try {
      const data = await readApi(id ? `/api/products/${encodeURIComponent(id)}` : "/api/products", {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(body)
      });
      message.textContent = data.message;
      resetForm();
      await loadProducts();
    } catch (error) { message.textContent = error.message; }
  });

  document.getElementById("cancel-edit").addEventListener("click", resetForm);
  document.getElementById("admin-search").addEventListener("input", event => renderProducts(event.target.value));

  tableBody.addEventListener("click", async event => {
    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");

    if (editButton) {
      const product = products.find(p => Number(p.id) === Number(editButton.dataset.edit));
      if (!product) return;
      document.getElementById("product-id").value = product.id;
      document.getElementById("product-name").value = product.name;
      document.getElementById("product-category").value = product.category;
      document.getElementById("product-price").value = product.price;
      document.getElementById("product-stock").value = product.stock ?? 0;
      document.getElementById("product-image").value = product.image;
      document.getElementById("product-description").value = product.description;
      document.getElementById("form-title").textContent = "Edit Produk";
      document.getElementById("cancel-edit").hidden = false;
      document.querySelector(".admin-form").scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (deleteButton) {
      const id = deleteButton.dataset.delete;
      const product = products.find(p => Number(p.id) === Number(id));
      if (!product || !confirm(`Hapus "${product.name}"?`)) return;
      try {
        await readApi(`/api/products/${encodeURIComponent(id)}`, {
          method: "DELETE", headers: authHeaders()
        });
        await loadProducts();
      } catch (error) { alert(error.message); }
    }
  });

  loadProducts();
})();
