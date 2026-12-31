export const CURRENCIES = ["PHP", "USD", "EUR", "GBP", "SGD", "AUD", "CAD", "JPY"] as const;
export type Currency = (typeof CURRENCIES)[number];

/** Drawn numbers are whole, so amounts never show cents. */
export function formatMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
  }).format(amount);
}
