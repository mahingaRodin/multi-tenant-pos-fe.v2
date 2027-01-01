export const demo = import.meta.env.VITE_REGISTER_DEMO === "true";
export function kigali(value?: string) {
  if (!value) return "—";
  return new Date(/Z|[+-]\d\d:\d\d$/.test(value) ? value : value + "Z").toLocaleString("sv-SE", {
    timeZone: "Africa/Kigali",
  });
}
