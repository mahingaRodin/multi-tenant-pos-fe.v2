export function fmtMoney(
  value: number | undefined | null,
  currency = import.meta.env.VITE_REGISTER_DEMO === "true" ? "RWF" : "USD",
) {
  const n = typeof value === "number" ? value : 0;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(n);
  } catch {
    return currency === "RWF" ? "RWF " + n.toFixed(0) : `${n.toFixed(2)}`;
  }
}

export function productImg(src?: string | null) {
  if (import.meta.env.VITE_REGISTER_DEMO === "true") return "/pack.svg";
  return src && src.trim()
    ? src
    : "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=800&q=80";
}
