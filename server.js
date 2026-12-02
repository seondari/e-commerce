const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.static(__dirname));

function readJson(filename) {
  const filePath = path.join(DATA_DIR, filename);
  if (!fs.existsSync(filePath)) return [];
  try { return JSON.parse(fs.readFileSync(filePath, "utf8")); }
  catch { return []; }
}

function writeJson(filename, data) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(data, null, 2), "utf8");
}

function isAdmin(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Basic ")) return false;
  try {
    const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
    const separator = decoded.indexOf(":");
    if (separator === -1) return false;
    return decoded.slice(0, separator) === ADMIN_USERNAME && decoded.slice(separator + 1) === ADMIN_PASSWORD;
  } catch { return false; }
}

function requireAdmin(req, res, next) {
  if (!isAdmin(req)) return res.status(401).json({ message: "Login admin diperlukan." });
  next();
}

function validateProduct(product) {
  const name = String(product.name || "").trim();
  const category = String(product.category || "").trim();
  const image = String(product.image || "").trim();
  const description = String(product.description || "").trim();
  const price = Number(product.price);
  const stock = Number(product.stock ?? 0);
  if (!name || !category || !description) return "Nama, kategori, dan deskripsi wajib diisi.";
  if (!image) return "URL atau lokasi gambar wajib diisi.";
  if (!Number.isFinite(price) || price < 0) return "Harga tidak valid.";
  if (!Number.isInteger(stock) || stock < 0) return "Stok tidak valid.";
  return null;
}

app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body;
  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ message: "Username atau password admin salah." });
  }
  res.json({ message: "Login admin berhasil.", username: ADMIN_USERNAME });
});

app.get("/api/products", (req, res) => res.json(readJson("products.json")));

app.post("/api/products", requireAdmin, (req, res) => {
  const error = validateProduct(req.body);
  if (error) return res.status(400).json({ message: error });
  const products = readJson("products.json");
  const nextId = products.length ? Math.max(...products.map(p => Number(p.id) || 0)) + 1 : 1;
  const product = {
    id: nextId,
    name: String(req.body.name).trim(),
    price: Number(req.body.price),
    category: String(req.body.category).trim(),
    image: String(req.body.image).trim(),
    description: String(req.body.description).trim(),
    stock: Number(req.body.stock ?? 0)
  };
  products.push(product);
  writeJson("products.json", products);
  res.status(201).json({ message: "Produk berhasil ditambahkan.", product });
});

app.put("/api/products/:id", requireAdmin, (req, res) => {
  const error = validateProduct(req.body);
  if (error) return res.status(400).json({ message: error });
  const id = Number(req.params.id);
  const products = readJson("products.json");
  const index = products.findIndex(p => Number(p.id) === id);
  if (index === -1) return res.status(404).json({ message: "Produk tidak ditemukan." });
  products[index] = {
    id,
    name: String(req.body.name).trim(),
    price: Number(req.body.price),
    category: String(req.body.category).trim(),
    image: String(req.body.image).trim(),
    description: String(req.body.description).trim(),
    stock: Number(req.body.stock ?? 0)
  };
  writeJson("products.json", products);
  res.json({ message: "Produk berhasil diperbarui.", product: products[index] });
});

app.delete("/api/products/:id", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  let products = readJson("products.json");
  if (!products.some(p => Number(p.id) === id)) {
    return res.status(404).json({ message: "Produk tidak ditemukan." });
  }
  products = products.filter(p => Number(p.id) !== id);
  writeJson("products.json", products);
  res.json({ message: "Produk berhasil dihapus." });
});

app.post("/api/register", (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: "Semua kolom wajib diisi." });
  const cleanEmail = email.trim().toLowerCase();
  const users = readJson("users.json");
  if (users.some(u => u.email === cleanEmail)) return res.status(400).json({ message: "Email sudah terdaftar." });
  users.push({ name: name.trim(), email: cleanEmail, password });
  writeJson("users.json", users);
  res.json({ message: "Registrasi berhasil!" });
});

app.post("/api/login", (req, res) => {
  const cleanEmail = (req.body.email || "").trim().toLowerEmail();
  const users = readJson("users.json");
  const user = users.find(u => u.email === cleanEmail && u.password === req.body.password);
  if (!user) return res.status(401).json({ message: "Email atau password salah." });
  res.json({ user: { name: user.name, email: user.email } });
});

app.post("/api/orders", (req, res) => {
  const order = req.body;
  const orders = readJson("orders.json");
  orders.push(order);
  writeJson("orders.json", orders);
  res.json({ message: "Pesanan berhasil disimpan di server!", order });
});

app.get("/api/orders/:email", (req, res) => {
  const email = req.params.email.trim().toLowerCase();
  const orders = readJson("orders.json");
  res.json(orders.filter(o => (o.email || "").toLowerCase() === email));
});

app.delete("/api/orders/:id", (req, res) => {
  let orders = readJson("orders.json");
  orders = orders.filter(o => o.id !== req.params.id);
  writeJson("orders.json", orders);
  res.json({ message: "Pesanan berhasil dibatalkan." });
});

app.listen(PORT, () => console.log(`Server Toko Kita aktif di http://localhost:${PORT}`));
