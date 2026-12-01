const STORAGE_KEY = "cuotalibre_comparaciones_v1";

const METHOD_LABELS = {
  "straight-line": "Línea recta",
  "sum-of-years": "Suma de dígitos",
  "declining-balance": "Saldo decreciente",
};

const els = {
  assetName: document.getElementById("assetName"),
  initialCost: document.getElementById("initialCost"),
  usefulLifeRange: document.getElementById("usefulLifeRange"),
  usefulLifeValue: document.getElementById("usefulLifeValue"),
  residualPctRange: document.getElementById("residualPctRange"),
  residualPctValue: document.getElementById("residualPctValue"),
  methodSelect: document.getElementById("methodSelect"),
  saleYearRange: document.getElementById("saleYearRange"),
  saleYearValue: document.getElementById("saleYearValue"),
  salePriceInput: document.getElementById("salePriceInput"),
  btnBookValue: document.getElementById("btnBookValue"),
  btnSaveComparison: document.getElementById("btnSaveComparison"),
  btnClearHistory: document.getElementById("btnClearHistory"),
  btnReset: document.getElementById("btnReset"),

  saleBanner: document.getElementById("saleBanner"),
  saleBadge: document.getElementById("saleBadge"),
  saleTitle: document.getElementById("saleTitle"),
  saleSummary: document.getElementById("saleSummary"),
  saleDelta: document.getElementById("saleDelta"),
  mAccum: document.getElementById("mAccum"),
  mBookValue: document.getElementById("mBookValue"),

  comparisonsBody: document.getElementById("comparisonsBody"),
  scheduleBody: document.getElementById("scheduleBody"),
};

let comparisons = loadComparisons();
let currentSnapshot = null;

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function round2(num) {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

function loadComparisons() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function persistComparisons() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(comparisons));
  } catch {
    // Ignora si el navegador bloquea el almacenamiento local
  }
}

function buildSchedule(cost, life, residual, method) {
  const rows = [];
  let bookValue = cost;
  let accumulated = 0;
  const depreciableBase = Math.max(0, cost - residual);
  const sumOfDigits = (life * (life + 1)) / 2;

  for (let year = 1; year <= life; year++) {
    const startBookValue = bookValue;
    const remainingDepreciable = Math.max(0, startBookValue - residual);
    let depreciation = 0;

    if (remainingDepreciable > 0) {
      if (method === "straight-line") {
        depreciation = depreciableBase / life;
      } else if (method === "sum-of-years") {
        const remainingLife = life - year + 1;
        depreciation = depreciableBase * (remainingLife / sumOfDigits);
      } else if (method === "declining-balance") {
        depreciation = startBookValue * (2 / life);
      }
      depreciation = Math.min(depreciation, remainingDepreciable);
    }

    if (year === life) {
      depreciation = Math.max(0, startBookValue - residual);
    }

    depreciation = round2(depreciation);
    accumulated = round2(accumulated + depreciation);
    bookValue = round2(Math.max(residual, startBookValue - depreciation));

    rows.push({
      year,
      startBookValue: round2(startBookValue),
      depreciation,
      accumulated,
      endBookValue: bookValue,
    });
  }

  return rows;
}

function updateDashboard() {
  const assetName = els.assetName.value.trim() || "Bien";
  const cost = Math.max(0, Number(els.initialCost.value) || 0);
  const life = Math.max(1, parseInt(els.usefulLifeRange.value, 10) || 1);
  const residualPct = Math.max(0, Number(els.residualPctRange.value) || 0);
  const residual = round2(cost * (residualPct / 100));
  const method = els.methodSelect.value;

  els.saleYearRange.max = String(life);
  let saleYear = parseInt(els.saleYearRange.value, 10) || 1;
  if (saleYear > life) {
    saleYear = life;
    els.saleYearRange.value = String(saleYear);
  }

  const salePrice = Math.max(0, Number(els.salePriceInput.value) || 0);

  els.usefulLifeValue.textContent = `${life} ${life === 1 ? "año" : "años"}`;
  els.residualPctValue.textContent = `${residualPct}% (${formatCurrency(residual)})`;
  els.saleYearValue.textContent = `Año ${saleYear}`;

  const schedule = buildSchedule(cost, life, residual, method);
  const saleRow = schedule[saleYear - 1];
  const accumAtSale = saleRow ? saleRow.accumulated : 0;
  const bookValueAtSale = saleRow ? saleRow.endBookValue : cost;
  const diff = round2(salePrice - bookValueAtSale);

  els.mAccum.textContent = formatCurrency(accumAtSale);
  els.mBookValue.textContent = formatCurrency(bookValueAtSale);

  els.saleBanner.classList.remove("gain", "loss", "neutral");
  let statusType = "neutral";

  if (diff > 0) {
    statusType = "gain";
    els.saleBanner.classList.add("gain");
    els.saleBadge.textContent = "GANANCIA EN VENTA";
    els.saleTitle.textContent = `Ganancia de ${formatCurrency(diff)}`;
    els.saleDelta.textContent = `+${formatCurrency(diff)}`;
    els.saleSummary.textContent = `Vender "${assetName}" en el año ${saleYear} por ${formatCurrency(salePrice)} está por encima de su valor en libros (${formatCurrency(bookValueAtSale)}).`;
  } else if (diff < 0) {
    statusType = "loss";
    els.saleBanner.classList.add("loss");
    els.saleBadge.textContent = "PÉRDIDA EN VENTA";
    els.saleTitle.textContent = `Pérdida de ${formatCurrency(Math.abs(diff))}`;
    els.saleDelta.textContent = `-${formatCurrency(Math.abs(diff))}`;
    els.saleSummary.textContent = `Vender "${assetName}" en el año ${saleYear} por ${formatCurrency(salePrice)} está por debajo de su valor en libros (${formatCurrency(bookValueAtSale)}).`;
  } else {
    statusType = "neutral";
    els.saleBanner.classList.add("neutral");
    els.saleBadge.textContent = "SIN GANANCIA NI PÉRDIDA";
    els.saleTitle.textContent = "Venta al valor en libros";
    els.saleDelta.textContent = formatCurrency(0);
    els.saleSummary.textContent = `El precio de venta (${formatCurrency(salePrice)}) es igual al valor en libros del año ${saleYear} (${formatCurrency(bookValueAtSale)}).`;
  }

  currentSnapshot = {
    assetName,
    cost,
    life,
    residualPct,
    residual,
    method,
    saleYear,
    salePrice,
    bookValueAtSale,
    diff,
    statusType,
  };

  renderSchedule(schedule, saleYear);
}

function renderSchedule(schedule, saleYear) {
  els.scheduleBody.innerHTML = "";
  schedule.forEach((row) => {
    const tr = document.createElement("tr");
    if (row.year === saleYear) {
      tr.classList.add("selected-year");
    }
    tr.innerHTML = `
      <td>${row.year}</td>
      <td>${formatCurrency(row.startBookValue)}</td>
      <td>${formatCurrency(row.depreciation)}</td>
      <td>${formatCurrency(row.accumulated)}</td>
      <td>${formatCurrency(row.endBookValue)}</td>
    `;
    els.scheduleBody.appendChild(tr);
  });
}

function renderComparisons() {
  els.comparisonsBody.innerHTML = "";

  if (comparisons.length === 0) {
    els.comparisonsBody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          Todavía no guardaste comparaciones. Ajusta valores y pulsa "Guardar en registro".
        </td>
      </tr>
    `;
    return;
  }

  comparisons.forEach((item, index) => {
    const tr = document.createElement("tr");
    const deltaText =
      item.diff > 0
        ? `+${formatCurrency(item.diff)}`
        : item.diff < 0
        ? `-${formatCurrency(Math.abs(item.diff))}`
        : formatCurrency(0);

    const deltaClass =
      item.statusType === "gain"
        ? "tag-gain"
        : item.statusType === "loss"
        ? "tag-loss"
        : "tag-neutral";

    tr.innerHTML = `
      <td>${index + 1}</td>
      <td>
        <strong>${escapeHtml(item.assetName)}</strong><br />
        <span style="color: var(--muted); font-size: 0.78rem;">${METHOD_LABELS[item.method] || item.method} · ${item.life}a · Res. ${item.residualPct}%</span>
      </td>
      <td>Año ${item.saleYear}</td>
      <td>${formatCurrency(item.salePrice)}</td>
      <td>${formatCurrency(item.bookValueAtSale)}</td>
      <td class="${deltaClass}">${deltaText}</td>
      <td>
        <button type="button" class="btn-mini" data-action="load" data-index="${index}">Cargar</button>
        <button type="button" class="btn-mini btn-mini-del" data-action="delete" data-index="${index}">×</button>
      </td>
    `;
    els.comparisonsBody.appendChild(tr);
  });
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

els.btnSaveComparison.addEventListener("click", () => {
  if (!currentSnapshot) return;
  comparisons.unshift({ ...currentSnapshot });
  if (comparisons.length > 25) {
    comparisons = comparisons.slice(0, 25);
  }
  persistComparisons();
  renderComparisons();
});

els.comparisonsBody.addEventListener("click", (event) => {
  const btn = event.target.closest("button[data-action]");
  if (!btn) return;

  const idx = Number(btn.dataset.index);
  const action = btn.dataset.action;
  const target = comparisons[idx];
  if (!target) return;

  if (action === "load") {
    els.assetName.value = target.assetName;
    els.initialCost.value = String(target.cost);
    els.usefulLifeRange.value = String(target.life);
    els.residualPctRange.value = String(target.residualPct);
    els.methodSelect.value = target.method;
    els.saleYearRange.max = String(target.life);
    els.saleYearRange.value = String(target.saleYear);
    els.salePriceInput.value = String(target.salePrice);
    updateDashboard();
  } else if (action === "delete") {
    comparisons.splice(idx, 1);
    persistComparisons();
    renderComparisons();
  }
});

els.btnClearHistory.addEventListener("click", () => {
  comparisons = [];
  persistComparisons();
  renderComparisons();
});

els.btnBookValue.addEventListener("click", () => {
  if (!currentSnapshot) return;
  els.salePriceInput.value = currentSnapshot.bookValueAtSale.toFixed(2);
  updateDashboard();
});

els.btnReset.addEventListener("click", () => {
  els.assetName.value = "Vehículo de reparto";
  els.initialCost.value = "25000";
  els.usefulLifeRange.value = "5";
  els.residualPctRange.value = "15";
  els.methodSelect.value = "straight-line";
  els.saleYearRange.value = "3";
  els.salePriceInput.value = "14000";
  updateDashboard();
});

[
  els.assetName,
  els.initialCost,
  els.usefulLifeRange,
  els.residualPctRange,
  els.methodSelect,
  els.saleYearRange,
  els.salePriceInput,
].forEach((input) => {
  input.addEventListener("input", updateDashboard);
  input.addEventListener("change", updateDashboard);
});

updateDashboard();
renderComparisons();