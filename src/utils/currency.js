// Formata para Real
export function formatBRL(value) {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

// Aplica máscara monetária na digitação
export function applyBRLMask(rawValue) {
  const digits = String(rawValue ?? "").replace(/\D/g, "");
  if (!digits) return "";
  const num = parseInt(digits, 10) / 100;
  return num.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Converte o valor mascarado de volta
export function parseBRLMask(maskedValue) {
  const normalized = String(maskedValue ?? "").replace(/\./g, "").replace(",", ".");
  const num = parseFloat(normalized);
  return Number.isFinite(num) ? num : 0;
}
