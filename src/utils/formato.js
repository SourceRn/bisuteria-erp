const formatoMoneda = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export const moneda = (n) => formatoMoneda.format(Number(n) || 0);

export const fechaCorta = (f) =>
  new Date(f).toLocaleDateString("es-MX", { day: "2-digit", month: "short", year: "numeric" });

// "2026-10" -> "oct"
export const etiquetaMes = (yyyyMm) => {
  const [anio, mes] = yyyyMm.split("-").map(Number);
  return new Date(anio, mes - 1, 1).toLocaleDateString("es-MX", { month: "short" }).replace(".", "");
};

export const fechaHora = (f) =>
  new Date(f).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });

export const hora = (f) =>
  new Date(f).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" });