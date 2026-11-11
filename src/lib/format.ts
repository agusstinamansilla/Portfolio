export function fmtUsd(n: number | null | undefined, opts: { decimals?: number } = {}) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const decimals = opts.decimals ?? 0;
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(n)
    .replace("US$", "US$ ");
}

export function fmtNum(n: number | null | undefined, decimals = 0) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function fmtPct(n: number | null | undefined, decimals = 1) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n * 100)}%`;
}

export function fmtDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "short", year: "numeric" }).format(d);
}

export function fmtDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-AR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

/**
 * Fecha argentina (día/mes). La planilla trae "10/11" = 10 de noviembre.
 * Se muestra "10/11" (sin año). Nunca se interpreta como mes/día.
 */
export function fmtFechaAR(raw: string | number | null | undefined) {
  if (raw === null || raw === undefined) return "";
  const s = String(raw).trim();
  if (!s) return "";
  const pad = (n: string | number) => String(n).padStart(2, "0");

  // d/m, d-m, d.m, con o sin año (d/m/aaaa)
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.]\d{2,4})?$/);
  if (m) return `${pad(m[1])}/${pad(m[2])}`;

  // aaaa-mm-dd (ISO)
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${pad(m[3])}/${pad(m[2])}`;

  // Número de serie de planilla (días desde 30/12/1899)
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}`;
  }
  return s;
}
