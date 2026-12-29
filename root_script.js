"use strict";

const STORAGE_KEY = "nigeria-import-landing-cost-v1";
const CURRENCY_SYMBOLS = { USD: "$", CNY: "¥", NGN: "₦" };
const form = document.getElementById("calculator-form");
const inputs = [...form.querySelectorAll("input, select")];
const currencyInput = document.getElementById("currency");
const exchangeRateInput = document.getElementById("exchange-rate");
const freightMethodInputs = [...form.querySelectorAll('input[name="freightMethod"]')];
const helperToggle = document.getElementById("helper-toggle");
const helperPanel = document.getElementById("freight-helper-panel");
const toast = document.getElementById("toast");
let toastTimer;
let hasInteracted = false;

function getValue(name) {
  return document.getElementById(name).value.trim();
}

function numericValue(name) {
  const raw = getValue(name);
  return raw === "" ? 0 : Number(raw);
}

function setOutput(id, value, className = "") {
  const element = document.getElementById(id);
  element.textContent = value;
  element.classList.remove("is-positive", "is-negative");
  if (className) element.classList.add(className);
}

function formatNaira(value) {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
}

function getFreightMethod() {
  return freightMethodInputs.find((input) => input.checked)?.value || "sea";
}

function updateCurrencyFields() {
  const currency = currencyInput.value;
  const symbol = CURRENCY_SYMBOLS[currency];
  document.getElementById("supplier-currency-symbol").textContent = symbol;
  document.getElementById("freight-currency-symbol").textContent = symbol;
  const isNaira = currency === "NGN";
  exchangeRateInput.disabled = isNaira;
  exchangeRateInput.required = !isNaira;
  if (isNaira) {
    exchangeRateInput.value = "1";
    document.getElementById("exchange-hint").textContent = "NGN selected; conversion rate is 1";
  } else {
    document.getElementById("exchange-hint").textContent = `NGN value for 1 ${currency}`;
  }
  updateCalculation();
}

function updateFreightHelper() {
  const method = getFreightMethod();
  const unit = method === "sea" ? "CBM" : "kg";
  const unitName = method === "sea" ? "Volume" : "Weight";
  document.getElementById("freight-unit-label").textContent = unit;
  document.getElementById("freight-amount-label").textContent = `${unitName} (${unit})`;
  document.getElementById("freight-helper-note").textContent =
    `Calculated total = rate × ${unit}, in your selected currency.`;
}

function readFormValues() {
  const currency = currencyInput.value;
  return {
    productName: getValue("product-name"),
    quantity: numericValue("quantity"),
    unitPrice: numericValue("unit-price"),
    currency,
    exchangeRate: currency === "NGN" ? 1 : numericValue("exchange-rate"),
    supplierShipping: numericValue("supplier-shipping"),
    freightCost: numericValue("freight-cost"),
    freightRate: numericValue("freight-rate"),
    freightAmount: numericValue("freight-amount"),
    freightMethod: getFreightMethod(),
    dutyRate: numericValue("duty-rate"),
    levyRate: numericValue("levy-rate"),
    clearingCost: numericValue("clearing-cost"),
    deliveryCost: numericValue("delivery-cost"),
    otherCosts: numericValue("other-costs"),
    sellingPrice: numericValue("selling-price")
  };
}

function validate(values) {
  const errors = [];
  const requiredIds = ["quantity", "unit-price", "freight-cost", "duty-rate", "selling-price"];
  for (const id of requiredIds) {
    const element = document.getElementById(id);
    if (element.value.trim() === "") errors.push({ element, message: `${element.labels[0].textContent.trim()} is required.` });
  }

  for (const element of inputs) {
    if (element.type !== "number" || element.disabled || element.value.trim() === "") continue;
    const value = Number(element.value);
    if (element.id === "quantity" && (!Number.isFinite(value) || !Number.isInteger(value) || value < 1)) {
      errors.push({ element, message: "Quantity must be a whole number greater than zero." });
    } else if (!Number.isFinite(value) || value < 0) {
      const label = element.labels?.[0]?.querySelector(":scope > span")?.textContent
        .replace(/\s+/g, " ").replace(/\s*\*$/, "").trim() || "This value";
      errors.push({ element, message: `${label} must be zero or more.` });
    } else if ((element.id === "duty-rate" || element.id === "levy-rate") && value > 100) {
      errors.push({ element, message: "Tax rates must be between 0 and 100%." });
    }
  }

  if (values.currency !== "NGN" && (values.exchangeRate <= 0 || !Number.isFinite(values.exchangeRate))) {
    errors.push({ element: exchangeRateInput, message: "Enter an exchange rate greater than zero." });
  }
  return errors;
}

function clearValidation() {
  for (const element of inputs) {
    element.removeAttribute("aria-invalid");
    element.removeAttribute("aria-describedby");
  }
  const prior = form.querySelector(".validation-message");
  if (prior) prior.remove();
}

function showValidation(errors) {
  clearValidation();
  if (errors.length === 0) return;
  for (const { element } of errors) element.setAttribute("aria-invalid", "true");
  const message = document.createElement("p");
  message.className = "validation-message";
  message.setAttribute("role", "alert");
  message.textContent = errors[0].message;
  message.style.cssText = "margin:0;padding:10px 12px;border:1px solid rgba(230,57,70,.35);border-radius:7px;background:rgba(230,57,70,.08);color:#ff9aa1;font-size:11px";
  form.prepend(message);
}

function saveInputs() {
  const data = {};
  for (const input of inputs) {
    if (input.type === "radio") {
      if (input.checked) data.freightMethod = input.value;
    } else {
      data[input.name] = input.value;
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.warn("Could not save calculator inputs in this browser.", error);
  }
}

function restoreInputs() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return;
    const data = JSON.parse(saved);
    if (!data || typeof data !== "object" || Array.isArray(data)) return;
    for (const input of inputs) {
      if (input.type === "radio") {
        input.checked = data.freightMethod === input.value;
      } else if (Object.hasOwn(data, input.name) && typeof data[input.name] === "string") {
        input.value = data[input.name];
      }
    }
  } catch (error) {
    console.warn("Could not restore calculator inputs in this browser.", error);
  }
}

function buildBreakdown(items, total) {
  const body = document.getElementById("breakdown-body");
  body.replaceChildren();
  const activeItems = items.filter((item) => item.amount > 0);
  document.getElementById("breakdown-count").textContent = `${activeItems.length} ${activeItems.length === 1 ? "cost" : "costs"}`;
  if (activeItems.length === 0) {
    const row = body.insertRow();
    row.className = "empty-row";
    const cell = row.insertCell();
    cell.colSpan = 3;
    cell.textContent = "Your cost breakdown will appear here.";
    return;
  }
  for (const item of activeItems) {
    const row = body.insertRow();
    row.insertCell().textContent = item.label;
    row.insertCell().textContent = formatNaira(item.amount);
    row.insertCell().textContent = `${total > 0 ? (item.amount / total * 100).toFixed(1) : "0.0"}%`;
  }
}

function clearResults() {
  for (const id of ["total-landed", "cost-per-item", "profit-per-item", "profit-margin", "markup", "break-even", "total-profit"]) {
    setOutput(id, "—");
  }
  document.getElementById("order-quantity").textContent = "Enter your order details to begin";
  document.getElementById("result-product").textContent = "Your product";
  document.getElementById("breakdown-total").textContent = "—";
  document.getElementById("profit-status").textContent = "Add your costs and selling price to see your estimate.";
  document.getElementById("profit-status").className = "profit-status";
  document.getElementById("copy-button").disabled = true;
  buildBreakdown([], 0);
}

function updateCalculation() {
  const values = readFormValues();
  const errors = validate(values);
  if (hasInteracted) showValidation(errors);
  else clearValidation();
  saveInputs();
  document.getElementById("result-product").textContent = values.productName || "Your product";
  if (errors.length > 0) {
    clearResults();
    document.getElementById("result-product").textContent = values.productName || "Your product";
    return;
  }

  const conversionRate = values.exchangeRate;
  const supplierGoods = values.quantity * values.unitPrice * conversionRate;
  const supplierShipping = values.supplierShipping * conversionRate;
  const freightCost = values.freightCost * conversionRate;
  // Customs duty is estimated on goods plus supplier and international freight.
  const cif = supplierGoods + supplierShipping + freightCost;
  const duty = cif * values.dutyRate / 100;
  // The entered levy rate is applied to CIF plus customs duty.
  const levy = (cif + duty) * values.levyRate / 100;
  const costs = [
    { label: "Supplier goods", amount: supplierGoods },
    { label: "Supplier / China shipping", amount: supplierShipping },
    { label: `${values.freightMethod === "sea" ? "Sea" : "Air"} freight`, amount: freightCost },
    { label: `Customs duty (${values.dutyRate}%)`, amount: duty },
    { label: `Other levies / taxes (${values.levyRate}%)`, amount: levy },
    { label: "Clearing agent / port charges", amount: values.clearingCost },
    { label: "Local delivery", amount: values.deliveryCost },
    { label: "Other costs", amount: values.otherCosts }
  ];
  const total = costs.reduce((sum, item) => sum + item.amount, 0);
  if (!Number.isFinite(total) || costs.some((item) => !Number.isFinite(item.amount))) {
    showValidation([{ element: document.getElementById("unit-price"), message: "These values are too large to calculate. Please enter smaller amounts." }]);
    clearResults();
    document.getElementById("result-product").textContent = values.productName || "Your product";
    return;
  }
  const perItem = total / values.quantity;
  const profitPerItem = values.sellingPrice - perItem;
  const totalProfit = profitPerItem * values.quantity;
  const margin = values.sellingPrice > 0 ? profitPerItem / values.sellingPrice * 100 : null;
  const markup = perItem > 0 ? profitPerItem / perItem * 100 : null;
  const derivedValues = [perItem, profitPerItem, totalProfit, margin, markup].filter((value) => value !== null);
  if (!derivedValues.every(Number.isFinite)) {
    showValidation([{ element: document.getElementById("unit-price"), message: "These values are too large to calculate. Please enter smaller amounts." }]);
    clearResults();
    document.getElementById("result-product").textContent = values.productName || "Your product";
    return;
  }

  setOutput("total-landed", formatNaira(total));
  setOutput("cost-per-item", formatNaira(perItem));
  setOutput("profit-per-item", formatNaira(profitPerItem), profitPerItem >= 0 ? "is-positive" : "is-negative");
  setOutput("profit-margin", margin === null ? "—" : `${margin.toFixed(1)}%`);
  setOutput("markup", markup === null ? "—" : `${markup.toFixed(1)}%`);
  setOutput("break-even", formatNaira(perItem));
  setOutput("total-profit", formatNaira(totalProfit), totalProfit >= 0 ? "is-positive" : "is-negative");
  document.getElementById("order-quantity").textContent = `For ${new Intl.NumberFormat("en-NG").format(values.quantity)} item${values.quantity === 1 ? "" : "s"}`;
  document.getElementById("breakdown-total").textContent = formatNaira(total);
  buildBreakdown(costs, total);
  const status = document.getElementById("profit-status");
  status.className = `profit-status ${profitPerItem >= 0 ? "positive" : "negative"}`;
  status.textContent = profitPerItem >= 0
    ? `At this price, you make ${formatNaira(profitPerItem)} per item before any costs not included above.`
    : `Your selling price is ${formatNaira(Math.abs(profitPerItem))} below your landed cost per item.`;
  document.getElementById("copy-button").disabled = false;
}

function makeSummary() {
  const quantity = numericValue("quantity");
  const product = getValue("product-name") || "Import order";
  const rows = [...document.querySelectorAll("#breakdown-body tr:not(.empty-row)")];
  const breakdown = rows.map((row) => {
    const cells = row.querySelectorAll("td");
    return `- ${cells[0].textContent}: ${cells[1].textContent} (${cells[2].textContent})`;
  }).join("\n");
  return [
    `Nigeria Import Landing Cost Estimate — ${product}`,
    `Quantity: ${new Intl.NumberFormat("en-NG").format(quantity)}`,
    `Total landed cost: ${document.getElementById("total-landed").textContent}`,
    `Landed cost per item: ${document.getElementById("cost-per-item").textContent}`,
    `Selling price per item: ${formatNaira(numericValue("selling-price"))}`,
    `Profit per item: ${document.getElementById("profit-per-item").textContent}`,
    `Profit margin: ${document.getElementById("profit-margin").textContent}`,
    `Markup: ${document.getElementById("markup").textContent}`,
    `Break-even selling price: ${document.getElementById("break-even").textContent}`,
    `Total order profit: ${document.getElementById("total-profit").textContent}`,
    "Cost breakdown:",
    breakdown,
    "",
    "Estimates only. Confirm current duties, taxes and freight rates with your clearing agent."
  ].join("\n");
}

async function copySummary() {
  try {
    await navigator.clipboard.writeText(makeSummary());
    showToast("Summary copied to clipboard.");
  } catch (error) {
    const helper = document.createElement("textarea");
    helper.value = makeSummary();
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.append(helper);
    helper.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } finally {
      helper.remove();
    }
    if (copied) showToast("Summary copied to clipboard.");
    else {
      showToast("Clipboard access is unavailable in this browser.");
      console.warn("Could not copy calculator summary.", error);
    }
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

function resetCalculator() {
  window.setTimeout(() => {
    hasInteracted = false;
    currencyInput.value = "USD";
    exchangeRateInput.value = "";
    helperPanel.hidden = true;
    helperToggle.setAttribute("aria-expanded", "false");
    helperToggle.querySelector("span").textContent = "＋";
    updateCurrencyFields();
    updateFreightHelper();
    clearValidation();
    clearResults();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.warn("Could not clear saved calculator inputs.", error);
    }
  }, 0);
}

for (const input of inputs) {
  input.addEventListener("input", () => { hasInteracted = true; updateCalculation(); });
  input.addEventListener("change", () => {
    hasInteracted = true;
    if (input === currencyInput) updateCurrencyFields();
    else updateCalculation();
  });
}
for (const input of freightMethodInputs) input.addEventListener("change", () => { hasInteracted = true; updateFreightHelper(); updateCalculation(); });
helperToggle.addEventListener("click", () => {
  helperPanel.hidden = !helperPanel.hidden;
  helperToggle.setAttribute("aria-expanded", String(!helperPanel.hidden));
  helperToggle.querySelector("span").textContent = helperPanel.hidden ? "＋" : "−";
});
document.getElementById("freight-rate").addEventListener("input", calculateFreightFromHelper);
document.getElementById("freight-amount").addEventListener("input", calculateFreightFromHelper);
function calculateFreightFromHelper() {
  const rate = numericValue("freight-rate");
  const amount = numericValue("freight-amount");
  if (getValue("freight-rate") !== "" && getValue("freight-amount") !== "") {
    hasInteracted = true;
    document.getElementById("freight-cost").value = String(rate * amount);
    updateCalculation();
  }
}
document.getElementById("copy-button").addEventListener("click", copySummary);
form.addEventListener("reset", resetCalculator);

restoreInputs();
updateCurrencyFields();
updateFreightHelper();
updateCalculation();
