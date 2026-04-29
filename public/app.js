const loginView = document.querySelector("#loginView");
const appView = document.querySelector("#appView");
const loginForm = document.querySelector("#loginForm");
const productForm = document.querySelector("#productForm");
const logoutButton = document.querySelector("#logoutButton");
const cancelEditButton = document.querySelector("#cancelEditButton");
const productsTable = document.querySelector("#productsTable");
const emptyState = document.querySelector("#emptyState");
const loginMessage = document.querySelector("#loginMessage");
const productMessage = document.querySelector("#productMessage");
const userLabel = document.querySelector("#userLabel");
const backendLabel = document.querySelector("#backendLabel");
const formTitle = document.querySelector("#formTitle");

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.errors ? data.errors.join(" ") : data.message || "Ocurrio un error.");
  }

  return data;
}

function showMessage(element, text, ok = false) {
  element.textContent = text;
  element.classList.toggle("ok", ok);
}

function showApp(user) {
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  userLabel.textContent = `Sesion iniciada como ${user.name} (${user.email})`;
}

function showBackend(backend) {
  backendLabel.textContent = backend ? `Atendido por ${backend}` : "";
}

function showLogin() {
  appView.classList.add("hidden");
  loginView.classList.remove("hidden");
}

function productFormData() {
  const formData = new FormData(productForm);

  return {
    id: formData.get("id"),
    name: formData.get("name"),
    description: formData.get("description"),
    price: formData.get("price"),
    stock: formData.get("stock")
  };
}

function resetProductForm() {
  productForm.reset();
  productForm.elements.id.value = "";
  formTitle.textContent = "Nuevo producto";
  cancelEditButton.classList.add("hidden");
}

function editProduct(product) {
  productForm.elements.id.value = product.id;
  productForm.elements.name.value = product.name;
  productForm.elements.description.value = product.description;
  productForm.elements.price.value = product.price;
  productForm.elements.stock.value = product.stock;
  formTitle.textContent = "Editar producto";
  cancelEditButton.classList.remove("hidden");
  productForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function deleteProduct(id) {
  const confirmed = confirm("Deseas eliminar este producto?");
  if (!confirmed) return;

  await api(`/api/products/${id}`, { method: "DELETE" });
  showMessage(productMessage, "Producto eliminado.", true);
  await loadProducts();
}

function renderProducts(products) {
  productsTable.innerHTML = "";
  emptyState.classList.toggle("hidden", products.length > 0);

  products.forEach((product) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${escapeHtml(product.name)}</td>
      <td>${escapeHtml(product.description || "-")}</td>
      <td>S/ ${Number(product.price).toFixed(2)}</td>
      <td>${product.stock}</td>
      <td>
        <div class="row-actions">
          <button class="secondary" type="button" data-action="edit">Editar</button>
          <button class="danger" type="button" data-action="delete">Borrar</button>
        </div>
      </td>
    `;

    row.querySelector('[data-action="edit"]').addEventListener("click", () => editProduct(product));
    row.querySelector('[data-action="delete"]').addEventListener("click", () => deleteProduct(product.id));
    productsTable.appendChild(row);
  });
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function loadProducts() {
  const data = await api("/api/products");
  showBackend(data.backend);
  renderProducts(data.products);
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage(loginMessage, "");

  const formData = new FormData(loginForm);

  try {
    const data = await api("/api/login", {
      method: "POST",
      body: JSON.stringify({
        email: formData.get("email"),
        password: formData.get("password")
      })
    });
    showApp(data.user);
    showBackend("");
    await loadProducts();
  } catch (error) {
    showMessage(loginMessage, error.message);
  }
});

productForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  showMessage(productMessage, "");

  const product = productFormData();
  const isEditing = Boolean(product.id);
  const url = isEditing ? `/api/products/${product.id}` : "/api/products";
  const method = isEditing ? "PUT" : "POST";

  try {
    await api(url, {
      method,
      body: JSON.stringify(product)
    });
    showMessage(productMessage, isEditing ? "Producto actualizado." : "Producto creado.", true);
    resetProductForm();
    await loadProducts();
  } catch (error) {
    showMessage(productMessage, error.message);
  }
});

logoutButton.addEventListener("click", async () => {
  await api("/api/logout", { method: "POST" });
  resetProductForm();
  productsTable.innerHTML = "";
  showLogin();
});

cancelEditButton.addEventListener("click", () => {
  resetProductForm();
  showMessage(productMessage, "");
});

async function boot() {
  try {
    const data = await api("/api/me");
    showApp(data.user);
    showBackend(data.backend);
    await loadProducts();
  } catch {
    showLogin();
  }
}

boot();
