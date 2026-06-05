const STORAGE_KEYS = {
  users: "farmabol_users",
  products: "farmabol_products",
  sales: "farmabol_sales",
  session: "farmabol_current_session"
};

const LOW_STOCK_LIMIT = 5;

const initialUsers = [
  { id: "USR-ADMIN", username: "admin", password: "admin123", role: "ADMIN" },
  { id: "USR-VENDEDOR", username: "vendedor", password: "vend123", role: "VENDEDOR" }
];

const initialProducts = [
  { id: "PRD-MED001", code: "MED001", name: "Paracetamol 500mg", price: 2.5, stock: 30, laboratory: "Inti" },
  { id: "PRD-MED002", code: "MED002", name: "Ibuprofeno 400mg", price: 3, stock: 20, laboratory: "Bagó" },
  { id: "PRD-MED003", code: "MED003", name: "Amoxicilina 500mg", price: 5.5, stock: 10, laboratory: "Vita" },
  { id: "PRD-MED004", code: "MED004", name: "Omeprazol 20mg", price: 4, stock: 4, laboratory: "Cofar" },
  { id: "PRD-MED005", code: "MED005", name: "Loratadina 10mg", price: 2.8, stock: 2, laboratory: "Droguería INTI" }
];

let currentSectionId = "dashboardSection";

document.addEventListener("DOMContentLoaded", initApp);

function initApp() {
  seedInitialData();
  bindEvents();
  restoreSession();
}

function bindEvents() {
  document.getElementById("loginForm").addEventListener("submit", login);
  document.getElementById("logoutButton").addEventListener("click", logout);
  document.getElementById("resetDbButton").addEventListener("click", resetDatabase);
  document.getElementById("productForm").addEventListener("submit", saveProduct);
  document.getElementById("clearProductFormButton").addEventListener("click", clearProductForm);
  document.getElementById("productSearch").addEventListener("input", renderProducts);
  document.getElementById("saleForm").addEventListener("submit", registerSale);
  document.getElementById("saleProduct").addEventListener("change", updateSalePreview);
  document.getElementById("saleQuantity").addEventListener("input", updateSalePreview);
  document.getElementById("salesDateFilter").addEventListener("change", renderSales);
  document.getElementById("clearSalesFilterButton").addEventListener("click", clearSalesFilter);
  document.getElementById("reportDate").addEventListener("change", renderReports);

  document.querySelectorAll(".nav-button").forEach((button) => {
    button.addEventListener("click", () => switchSection(button.dataset.section));
  });
}

// Obtiene datos desde localStorage con un valor por defecto seguro.
function getData(key, fallback = []) {
  const rawValue = localStorage.getItem(key);

  if (!rawValue) {
    return fallback;
  }

  try {
    return JSON.parse(rawValue);
  } catch (error) {
    showMessage("error", "No se pudo leer una sección de la base de datos local.");
    return fallback;
  }
}

// Guarda datos como JSON para mantener la persistencia local.
function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function seedInitialData(force = false) {
  const hasDatabase =
    localStorage.getItem(STORAGE_KEYS.users) ||
    localStorage.getItem(STORAGE_KEYS.products) ||
    localStorage.getItem(STORAGE_KEYS.sales);

  if (!force && hasDatabase) {
    return;
  }

  saveData(STORAGE_KEYS.users, cloneData(initialUsers));
  saveData(STORAGE_KEYS.products, cloneData(initialProducts));
  saveData(STORAGE_KEYS.sales, []);

  if (force) {
    localStorage.removeItem(STORAGE_KEYS.session);
  }
}

function login(event) {
  event.preventDefault();

  const username = document.getElementById("loginUser").value.trim();
  const password = document.getElementById("loginPassword").value;
  const users = getData(STORAGE_KEYS.users);
  const user = users.find((item) => item.username === username && item.password === password);

  if (!user) {
    showMessage("error", "Usuario o contraseña incorrectos.");
    return;
  }

  const session = {
    id: user.id,
    username: user.username,
    role: user.role,
    startedAt: new Date().toISOString()
  };

  saveData(STORAGE_KEYS.session, session);
  showMessage("success", `Bienvenido, ${user.username}.`);
  showApp(session);
}

function logout() {
  localStorage.removeItem(STORAGE_KEYS.session);
  document.getElementById("loginForm").reset();
  document.getElementById("appShell").classList.add("hidden");
  document.getElementById("loginScreen").classList.remove("hidden");
  showMessage("success", "Sesión cerrada correctamente.");
}

function restoreSession() {
  const session = getData(STORAGE_KEYS.session, null);

  if (session && session.username && session.role) {
    showApp(session);
  } else {
    document.getElementById("loginScreen").classList.remove("hidden");
    document.getElementById("appShell").classList.add("hidden");
  }
}

function showApp(session) {
  document.getElementById("currentUserName").textContent = session.username;
  document.getElementById("currentUserRole").textContent = session.role;
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appShell").classList.remove("hidden");

  applyRolePermissions(session.role);
  switchSection(currentSectionId === "productsSection" && session.role !== "ADMIN" ? "dashboardSection" : currentSectionId);
  renderAll();
}

function applyRolePermissions(role) {
  const isAdmin = role === "ADMIN";

  document.querySelectorAll(".admin-only").forEach((element) => {
    element.classList.toggle("hidden", !isAdmin);
  });
}

function switchSection(sectionId) {
  const session = getData(STORAGE_KEYS.session, null);

  if (sectionId === "productsSection" && (!session || session.role !== "ADMIN")) {
    showMessage("error", "Solo ADMIN puede acceder a productos.");
    sectionId = "dashboardSection";
  }

  currentSectionId = sectionId;

  document.querySelectorAll(".content-section").forEach((section) => {
    section.classList.toggle("active-section", section.id === sectionId);
  });

  document.querySelectorAll(".nav-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.section === sectionId);
  });

  const titles = {
    dashboardSection: "Dashboard",
    productsSection: "Productos",
    salesSection: "Ventas",
    reportsSection: "Reportes"
  };

  document.getElementById("sectionTitle").textContent = titles[sectionId] || "Dashboard";
  renderAll();
}

function renderAll() {
  renderDashboard();
  renderProducts();
  renderSaleProductOptions();
  renderSales();
  renderReports();
}

function renderDashboard() {
  const products = getData(STORAGE_KEYS.products);
  const sales = getData(STORAGE_KEYS.sales);
  const todayKey = getDateKey(new Date());
  const todaySales = sales.filter((sale) => getDateKey(sale.date) === todayKey);
  const lowStockProducts = products.filter(validateStock);

  document.getElementById("metricTotalProducts").textContent = products.length;
  document.getElementById("metricTodaySales").textContent = todaySales.length;
  document.getElementById("metricTodayAmount").textContent = formatCurrency(sumSales(todaySales));
  document.getElementById("metricLowStock").textContent = lowStockProducts.length;

  renderLowStockRows(document.getElementById("dashboardLowStockBody"), lowStockProducts);
  renderCompactSalesRows(document.getElementById("dashboardLatestSalesBody"), getLatestSales(sales, 5));
}

function renderProducts() {
  const tbody = document.getElementById("productsTableBody");
  const query = document.getElementById("productSearch").value.trim().toLowerCase();
  const products = getData(STORAGE_KEYS.products);

  const filteredProducts = products.filter((product) => {
    const searchableText = `${product.name} ${product.code} ${product.laboratory}`.toLowerCase();
    return searchableText.includes(query);
  });

  if (!filteredProducts.length) {
    renderEmptyRow(tbody, "No hay productos para mostrar.", 6);
    return;
  }

  tbody.innerHTML = filteredProducts
    .map((product) => {
      const lowClass = validateStock(product) ? "low-stock-row" : "";

      return `
        <tr class="${lowClass}">
          <td>${escapeHTML(product.code)}</td>
          <td>${escapeHTML(product.name)}</td>
          <td>${formatCurrency(product.price)}</td>
          <td>${renderStockBadge(product.stock)}</td>
          <td>${escapeHTML(product.laboratory)}</td>
          <td>
            <div class="table-actions">
              <button class="button secondary" type="button" onclick="editProduct('${product.id}')">Editar</button>
              <button class="button ghost danger" type="button" onclick="deleteProduct('${product.id}')">Eliminar</button>
            </div>
          </td>
        </tr>
      `;
    })
    .join("");
}

function saveProduct(event) {
  event.preventDefault();

  const session = getData(STORAGE_KEYS.session, null);

  if (!session || session.role !== "ADMIN") {
    showMessage("error", "Solo ADMIN puede guardar productos.");
    return;
  }

  const id = document.getElementById("productId").value;
  const code = document.getElementById("productCode").value.trim().toUpperCase();
  const name = document.getElementById("productName").value.trim();
  const price = Number(document.getElementById("productPrice").value);
  const stock = Number(document.getElementById("productStock").value);
  const laboratory = document.getElementById("productLab").value.trim();
  const products = getData(STORAGE_KEYS.products);

  if (!code || !name || !laboratory) {
    showMessage("error", "Complete todos los campos del producto.");
    return;
  }

  if (!Number.isFinite(price) || price <= 0) {
    showMessage("error", "El precio debe ser un número mayor a 0.");
    return;
  }

  if (!Number.isInteger(stock) || stock < 0) {
    showMessage("error", "El stock debe ser un número entero válido.");
    return;
  }

  const codeExists = products.some((product) => product.code.toLowerCase() === code.toLowerCase() && product.id !== id);

  if (codeExists) {
    showMessage("error", "El código del producto ya existe.");
    return;
  }

  if (id) {
    const updatedProducts = products.map((product) => {
      if (product.id !== id) {
        return product;
      }

      return { ...product, code, name, price, stock, laboratory };
    });

    saveData(STORAGE_KEYS.products, updatedProducts);
    showMessage("success", "Producto actualizado correctamente.");
  } else {
    const newProduct = {
      id: createId("PRD"),
      code,
      name,
      price,
      stock,
      laboratory
    };

    saveData(STORAGE_KEYS.products, [...products, newProduct]);
    showMessage("success", "Producto creado correctamente.");
  }

  clearProductForm();
  renderAll();
}

function editProduct(id) {
  const product = getData(STORAGE_KEYS.products).find((item) => item.id === id);

  if (!product) {
    showMessage("error", "Producto no encontrado.");
    return;
  }

  document.getElementById("productId").value = product.id;
  document.getElementById("productCode").value = product.code;
  document.getElementById("productName").value = product.name;
  document.getElementById("productPrice").value = product.price;
  document.getElementById("productStock").value = product.stock;
  document.getElementById("productLab").value = product.laboratory;
  document.getElementById("productFormTitle").textContent = "Editar producto";
  switchSection("productsSection");
}

function deleteProduct(id) {
  const session = getData(STORAGE_KEYS.session, null);

  if (!session || session.role !== "ADMIN") {
    showMessage("error", "Solo ADMIN puede eliminar productos.");
    return;
  }

  const products = getData(STORAGE_KEYS.products);
  const sales = getData(STORAGE_KEYS.sales);
  const product = products.find((item) => item.id === id);

  if (!product) {
    showMessage("error", "Producto no encontrado.");
    return;
  }

  const hasSales = sales.some((sale) => sale.productId === id);
  const confirmationText = hasSales
    ? "Este producto tiene ventas registradas. Se eliminará del inventario, pero el historial conservará el nombre vendido. ¿Desea continuar?"
    : "¿Desea eliminar este producto?";

  if (!confirm(confirmationText)) {
    return;
  }

  saveData(STORAGE_KEYS.products, products.filter((item) => item.id !== id));
  clearProductForm();
  renderAll();
  showMessage("success", "Producto eliminado correctamente.");
}

function clearProductForm() {
  document.getElementById("productForm").reset();
  document.getElementById("productId").value = "";
  document.getElementById("productFormTitle").textContent = "Nuevo producto";
}

function renderSaleProductOptions() {
  const select = document.getElementById("saleProduct");
  const products = getData(STORAGE_KEYS.products);
  const availableProducts = products.filter((product) => product.stock > 0);
  const currentValue = select.value;

  if (!availableProducts.length) {
    select.innerHTML = '<option value="">No hay productos con stock disponible</option>';
    updateSalePreview();
    return;
  }

  select.innerHTML = '<option value="">Seleccione un producto</option>' +
    availableProducts
      .map((product) => `
        <option value="${product.id}">
          ${escapeHTML(product.code)} - ${escapeHTML(product.name)} | Stock: ${product.stock} | ${formatCurrency(product.price)}
        </option>
      `)
      .join("");

  if (availableProducts.some((product) => product.id === currentValue)) {
    select.value = currentValue;
  }

  updateSalePreview();
}

function updateSalePreview() {
  const productId = document.getElementById("saleProduct").value;
  const quantity = Number(document.getElementById("saleQuantity").value || 0);
  const product = getData(STORAGE_KEYS.products).find((item) => item.id === productId);
  const preview = document.getElementById("salePreview");

  if (!product) {
    preview.textContent = "Seleccione un producto disponible.";
    return;
  }

  const total = quantity > 0 ? product.price * quantity : 0;
  preview.textContent = `Stock disponible: ${product.stock}. Precio unitario: ${formatCurrency(product.price)}. Total estimado: ${formatCurrency(total)}.`;
}

function registerSale(event) {
  event.preventDefault();

  const session = getData(STORAGE_KEYS.session, null);
  const productId = document.getElementById("saleProduct").value;
  const quantity = Number(document.getElementById("saleQuantity").value);
  const products = getData(STORAGE_KEYS.products);
  const product = products.find((item) => item.id === productId);

  if (!session) {
    showMessage("error", "Debe iniciar sesión para registrar ventas.");
    return;
  }

  if (!product) {
    showMessage("error", "Seleccione un producto válido.");
    return;
  }

  if (!Number.isInteger(quantity) || quantity <= 0) {
    showMessage("error", "La cantidad debe ser un número entero mayor a 0.");
    return;
  }

  if (!validateSaleStock(product, quantity)) {
    return;
  }

  const sale = {
    id: createId("SAL"),
    date: new Date().toISOString(),
    productId: product.id,
    productCode: product.code,
    productName: product.name,
    quantity,
    unitPrice: product.price,
    total: roundMoney(product.price * quantity),
    user: session.username
  };

  const updatedProducts = products.map((item) => {
    if (item.id !== product.id) {
      return item;
    }

    return { ...item, stock: item.stock - quantity };
  });

  saveData(STORAGE_KEYS.products, updatedProducts);
  saveData(STORAGE_KEYS.sales, [sale, ...getData(STORAGE_KEYS.sales)]);

  document.getElementById("saleForm").reset();
  renderAll();
  showMessage("success", "Venta registrada y stock actualizado.");
}

function validateSaleStock(product, quantity) {
  if (product.stock === 0) {
    showMessage("error", "No se puede vender un producto sin stock.");
    return false;
  }

  if (quantity > product.stock) {
    showMessage("error", `Stock insuficiente. Disponible: ${product.stock}.`);
    return false;
  }

  return true;
}

function renderSales() {
  const tbody = document.getElementById("salesTableBody");
  const filterDate = document.getElementById("salesDateFilter").value;
  const sales = filterSalesByDate(getData(STORAGE_KEYS.sales), filterDate);

  if (!sales.length) {
    renderEmptyRow(tbody, "No hay ventas para mostrar.", 6);
    return;
  }

  tbody.innerHTML = sales
    .map((sale) => `
      <tr>
        <td>${formatDateTime(sale.date)}</td>
        <td>${escapeHTML(sale.productName)}</td>
        <td>${sale.quantity}</td>
        <td>${formatCurrency(sale.unitPrice)}</td>
        <td>${formatCurrency(sale.total)}</td>
        <td>${escapeHTML(sale.user)}</td>
      </tr>
    `)
    .join("");
}

function renderReports() {
  const reportDate = document.getElementById("reportDate");
  const products = getData(STORAGE_KEYS.products);
  const lowStockProducts = products.filter(validateStock);

  if (!reportDate.value) {
    reportDate.value = getDateKey(new Date());
  }

  const filteredSales = filterSalesByDate(getData(STORAGE_KEYS.sales), reportDate.value);

  document.getElementById("reportSalesCount").textContent = filteredSales.length;
  document.getElementById("reportSalesAmount").textContent = formatCurrency(sumSales(filteredSales));
  document.getElementById("reportLowStockCount").textContent = lowStockProducts.length;

  renderLowStockRows(document.getElementById("reportLowStockBody"), lowStockProducts);
  renderCompactSalesRows(document.getElementById("reportSalesBody"), filteredSales);
}

function clearSalesFilter() {
  document.getElementById("salesDateFilter").value = "";
  renderSales();
}

// Valida el criterio de alerta visual: stock menor a 5 unidades.
function validateStock(product) {
  return Number(product.stock) < LOW_STOCK_LIMIT;
}

function resetDatabase() {
  const confirmed = confirm("¿Desea borrar los datos actuales y cargar nuevamente los datos iniciales?");

  if (!confirmed) {
    return;
  }

  seedInitialData(true);
  currentSectionId = "dashboardSection";
  document.getElementById("productSearch").value = "";
  document.getElementById("salesDateFilter").value = "";
  document.getElementById("reportDate").value = getDateKey(new Date());
  showMessage("success", "Base de datos reiniciada. Inicie sesión nuevamente.");
  restoreSession();
}

function renderLowStockRows(tbody, products) {
  if (!products.length) {
    renderEmptyRow(tbody, "No hay productos con stock bajo.", 4);
    return;
  }

  tbody.innerHTML = products
    .map((product) => `
      <tr class="low-stock-row">
        <td>${escapeHTML(product.code)}</td>
        <td>${escapeHTML(product.name)}</td>
        <td>${renderStockBadge(product.stock)}</td>
        <td>${escapeHTML(product.laboratory)}</td>
      </tr>
    `)
    .join("");
}

function renderCompactSalesRows(tbody, sales) {
  if (!sales.length) {
    renderEmptyRow(tbody, "No hay ventas registradas.", 4);
    return;
  }

  tbody.innerHTML = sales
    .map((sale) => `
      <tr>
        <td>${formatDateTime(sale.date)}</td>
        <td>${escapeHTML(sale.productName)}</td>
        <td>${sale.quantity}</td>
        <td>${formatCurrency(sale.total)}</td>
      </tr>
    `)
    .join("");
}

function renderEmptyRow(tbody, message, colspan) {
  tbody.innerHTML = `
    <tr>
      <td class="empty-state" colspan="${colspan}">${message}</td>
    </tr>
  `;
}

function renderStockBadge(stock) {
  const numericStock = Number(stock);
  let className = "stock-badge";

  if (numericStock === 0) {
    className += " empty";
  } else if (numericStock < LOW_STOCK_LIMIT) {
    className += " low";
  }

  return `<span class="${className}">${numericStock}</span>`;
}

function showMessage(type, message) {
  const container = document.getElementById("notifications");
  const notification = document.createElement("div");

  notification.className = `notification ${type}`;
  notification.textContent = message;
  container.appendChild(notification);

  setTimeout(() => {
    notification.remove();
  }, 3600);
}

function filterSalesByDate(sales, dateKey) {
  if (!dateKey) {
    return [...sales];
  }

  return sales.filter((sale) => getDateKey(sale.date) === dateKey);
}

function getLatestSales(sales, limit) {
  return [...sales]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, limit);
}

function sumSales(sales) {
  return sales.reduce((total, sale) => total + Number(sale.total), 0);
}

function getDateKey(dateValue) {
  const date = dateValue instanceof Date ? dateValue : new Date(dateValue);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDateTime(dateValue) {
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(dateValue));
}

function formatCurrency(value) {
  return `Bs ${Number(value).toFixed(2)}`;
}

function roundMoney(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function cloneData(data) {
  return JSON.parse(JSON.stringify(data));
}

// Evita que texto guardado en localStorage se interprete como HTML.
function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
