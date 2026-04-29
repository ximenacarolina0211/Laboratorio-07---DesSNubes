const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const express = require("express");

const app = express();
const PORT = process.env.PORT || 3000;
const BACKEND_NAME = process.env.BACKEND_NAME || `backend-${PORT}`;
const SESSION_SECRET = process.env.SESSION_SECRET || "dev-secret-change-me";
const DATA_DIR = path.join(__dirname, "..", "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  res.setHeader("X-Backend-Server", BACKEND_NAME);
  next();
});
app.use(express.static(path.join(__dirname, "..", "public")));

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, "sha512").toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, savedPassword) {
  const [salt, originalHash] = savedPassword.split(":");
  const hash = hashPassword(password, salt).split(":")[1];
  return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(originalHash, "hex"));
}

function parseCookies(cookieHeader = "") {
  return cookieHeader.split(";").reduce((cookies, cookie) => {
    const [name, ...valueParts] = cookie.trim().split("=");
    if (!name) return cookies;
    cookies[name] = decodeURIComponent(valueParts.join("="));
    return cookies;
  }, {});
}

function sign(value) {
  return crypto.createHmac("sha256", SESSION_SECRET).update(value).digest("base64url");
}

function createSessionToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      name: user.name,
      email: user.email,
      exp: Date.now() + 1000 * 60 * 60 * 8
    })
  ).toString("base64url");

  return `${payload}.${sign(payload)}`;
}

function verifySessionToken(token) {
  const [payload, signature] = String(token || "").split(".");
  if (!payload || !signature) return null;

  const expectedSignature = sign(payload);
  const received = Buffer.from(signature);
  const expected = Buffer.from(expectedSignature);

  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
    return null;
  }

  try {
    const session = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!session.exp || session.exp < Date.now()) return null;
    return { id: session.id, name: session.name, email: session.email };
  } catch {
    return null;
  }
}

async function readDb() {
  const content = await fs.readFile(DB_FILE, "utf8");
  return JSON.parse(content);
}

async function writeDb(db) {
  await fs.writeFile(DB_FILE, JSON.stringify(db, null, 2));
}

async function ensureDb() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const demoUsers = [
    {
      name: "Administrador",
      email: "admin@example.com",
      password: "admin123"
    },
    {
      name: "Ximena",
      email: "ximena@gmail.com",
      password: "ximenita"
    }
  ];

  try {
    await fs.access(DB_FILE);
    const db = await readDb();
    const now = new Date().toISOString();
    let changed = false;

    demoUsers.forEach((demoUser) => {
      const exists = db.users.some((user) => user.email.toLowerCase() === demoUser.email.toLowerCase());

      if (!exists) {
        db.users.push({
          id: crypto.randomUUID(),
          name: demoUser.name,
          email: demoUser.email,
          password: hashPassword(demoUser.password),
          createdAt: now,
          updatedAt: now
        });
        changed = true;
      }
    });

    if (changed) {
      await writeDb(db);
    }
  } catch {
    const now = new Date().toISOString();
    const db = {
      users: demoUsers.map((demoUser) => ({
        id: crypto.randomUUID(),
        name: demoUser.name,
        email: demoUser.email,
        password: hashPassword(demoUser.password),
        createdAt: now,
        updatedAt: now
      })),
      products: [
        {
          id: crypto.randomUUID(),
          name: "Laptop",
          description: "Equipo de trabajo",
          price: 2500,
          stock: 8,
          createdAt: now,
          updatedAt: now
        }
      ]
    };

    await writeDb(db);
  }
}

function getCurrentUser(req) {
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies.sessionToken);
}

function requireAuth(req, res, next) {
  const user = getCurrentUser(req);

  if (!user) {
    return res.status(401).json({ message: "Debes iniciar sesion." });
  }

  req.user = user;
  return next();
}

function serializeProduct(input) {
  return {
    name: String(input.name || "").trim(),
    description: String(input.description || "").trim(),
    price: Number(input.price),
    stock: Number.parseInt(input.stock, 10)
  };
}

function validateProduct(product) {
  const errors = [];

  if (!product.name) errors.push("El nombre es obligatorio.");
  if (!Number.isFinite(product.price) || product.price < 0) errors.push("El precio debe ser mayor o igual a 0.");
  if (!Number.isInteger(product.stock) || product.stock < 0) errors.push("El stock debe ser un entero mayor o igual a 0.");

  return errors;
}

app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  const db = await readDb();
  const user = db.users.find((item) => item.email.toLowerCase() === String(email || "").toLowerCase());

  if (!user || !verifyPassword(String(password || ""), user.password)) {
    return res.status(401).json({ message: "Credenciales incorrectas." });
  }

  const publicUser = { id: user.id, name: user.name, email: user.email };

  res.cookie("sessionToken", createSessionToken(publicUser), {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 8
  });

  return res.json({ user: publicUser, backend: BACKEND_NAME });
});

app.post("/api/logout", (req, res) => {
  res.clearCookie("sessionToken");
  return res.json({ message: "Sesion cerrada." });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", backend: BACKEND_NAME });
});

app.get("/api/me", requireAuth, (req, res) => {
  res.json({ user: req.user, backend: BACKEND_NAME });
});

app.get("/api/products", requireAuth, async (req, res) => {
  const db = await readDb();
  res.json({ products: db.products, backend: BACKEND_NAME });
});

app.post("/api/products", requireAuth, async (req, res) => {
  const db = await readDb();
  const productData = serializeProduct(req.body);
  const errors = validateProduct(productData);

  if (errors.length > 0) {
    return res.status(400).json({ message: "Datos invalidos.", errors });
  }

  const now = new Date().toISOString();
  const product = {
    id: crypto.randomUUID(),
    ...productData,
    createdAt: now,
    updatedAt: now
  };

  db.products.push(product);
  await writeDb(db);

  return res.status(201).json({ product });
});

app.get("/api/products/:id", requireAuth, async (req, res) => {
  const db = await readDb();
  const product = db.products.find((item) => item.id === req.params.id);

  if (!product) {
    return res.status(404).json({ message: "Producto no encontrado." });
  }

  return res.json({ product });
});

app.put("/api/products/:id", requireAuth, async (req, res) => {
  const db = await readDb();
  const productIndex = db.products.findIndex((item) => item.id === req.params.id);

  if (productIndex === -1) {
    return res.status(404).json({ message: "Producto no encontrado." });
  }

  const productData = serializeProduct(req.body);
  const errors = validateProduct(productData);

  if (errors.length > 0) {
    return res.status(400).json({ message: "Datos invalidos.", errors });
  }

  db.products[productIndex] = {
    ...db.products[productIndex],
    ...productData,
    updatedAt: new Date().toISOString()
  };

  await writeDb(db);

  return res.json({ product: db.products[productIndex] });
});

app.delete("/api/products/:id", requireAuth, async (req, res) => {
  const db = await readDb();
  const productIndex = db.products.findIndex((item) => item.id === req.params.id);

  if (productIndex === -1) {
    return res.status(404).json({ message: "Producto no encontrado." });
  }

  const [product] = db.products.splice(productIndex, 1);
  await writeDb(db);

  return res.json({ product });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "Error interno del servidor." });
});

ensureDb().then(() => {
  app.listen(PORT, () => {
    console.log(`${BACKEND_NAME} listo en http://localhost:${PORT}`);
    console.log("Usuario demo: admin@example.com / admin123");
  });
});
