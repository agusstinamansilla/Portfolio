import { Bono, Holding, Operacion, PersonaResultado, PortfolioData, ResultadoPeriodo, Resumen, VariacionHoy } from "./types";

type Cell = string | number | null | undefined;
type Grid = Cell[][];

function norm(v: Cell): string {
  return String(v ?? "").trim();
}

function normKey(v: Cell): string {
  return norm(v)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, ""); // strip accents
}

/**
 * With valueRenderOption=UNFORMATTED_VALUE the Sheets API already returns numeric
 * cells as real JS numbers. This only accepts a real number, or a string that is
 * ENTIRELY a number (never digits embedded in a label like "al 4%"), so label
 * cells never get misread as data.
 */
function toNumber(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (v === null || v === undefined || v === "") return null;
  const s = String(v).trim();
  if (!/^-?[\d.,]+%?$/.test(s)) return null;
  const n = Number(s.replace(/%$/, "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** Finds the row index where a cell (searched across the first few columns) matches one of the given keys. */
function findRow(grid: Grid, keys: string[], fromRow = 0, maxCol = 12): number {
  for (let r = fromRow; r < grid.length; r++) {
    for (let c = 0; c < Math.min(maxCol, grid[r]?.length ?? 0); c++) {
      const k = normKey(grid[r][c]);
      if (keys.some((needle) => k.includes(needle))) return r;
    }
  }
  return -1;
}

function findCol(row: Cell[], keys: string[]): number {
  for (let c = 0; c < row.length; c++) {
    const k = normKey(row[c]);
    if (keys.some((needle) => k.includes(needle))) return c;
  }
  return -1;
}

function isRowEmptyInWindow(row: Cell[] | undefined, maxCol: number): boolean {
  if (!row) return true;
  for (let c = 0; c <= maxCol && c < row.length; c++) {
    if (norm(row[c]) !== "") return false;
  }
  return true;
}

function isRowEmpty(row: Cell[] | undefined): boolean {
  if (!row) return true;
  return row.every((c) => norm(c) === "");
}

/**
 * Reads a holdings block (ACCIONES or ETFs) starting at its header row.
 * Column positions are detected by header text, not fixed indices, so
 * reordering or inserting columns upstream doesn't silently break this.
 */
function parseHoldingsBlock(grid: Grid, headerRow: number, warnings: string[], label: string): Holding[] {
  const header = grid[headerRow] ?? [];
  const col = {
    simbolo: findCol(header, ["simbolo"]),
    empresa: findCol(header, ["empresa"]),
    cantidad: findCol(header, ["cantidad"]),
    precioActual: findCol(header, ["precio actual"]),
    precioCompra: findCol(header, ["precio de compra", "precio promedio compra", "precio compra"]),
    valorActual: findCol(header, ["valor actual", "valor total"]),
    valorCompra: findCol(header, ["valor de compra", "valor dede compra", "valor compra"]),
    ganancia: findCol(header, ["ganancia"]),
    variacion: findCol(header, ["variacion"]),
    pctCartera: findCol(header, ["% de la cartera", "de la cartera"]),
    comentario: findCol(header, ["comentario"]),
  };

  if (col.simbolo === -1) {
    warnings.push(`No encontre la columna "Simbolo" en el bloque ${label} (fila ${headerRow + 1}).`);
    return [];
  }

  // Only look at the columns this block actually uses to decide "end of table" —
  // stray numbers Agus keeps in far-right scratch columns (e.g. col U/V/W) must
  // not be mistaken for part of this block and swallow the next one.
  const maxCol = Math.max(...Object.values(col).filter((v) => v !== -1));

  const out: Holding[] = [];
  for (let r = headerRow + 1; r < grid.length; r++) {
    const row = grid[r] ?? [];
    const simbolo = norm(row[col.simbolo]);
    if (isRowEmptyInWindow(row, maxCol)) break; // end of block
    if (!simbolo) continue;
    // Arranca otro bloque (encabezado "Símbolo" o un titulo suelto como "BONOS"): terminar este.
    if (normKey(simbolo) === "simbolo") break;
    const hayNumeros = row.some((c, i) => i !== col.simbolo && toNumber(c) !== null);
    if (!hayNumeros && !norm(row[col.empresa]) ) break;

    const valorActual = (col.valorActual !== -1 ? toNumber(row[col.valorActual]) : null) ?? 0;
    const valorCompra = (col.valorCompra !== -1 ? toNumber(row[col.valorCompra]) : null) ?? 0;
    const ganancia = (col.ganancia !== -1 ? toNumber(row[col.ganancia]) : null) ?? valorActual - valorCompra;
    const variacionRaw = col.variacion !== -1 ? toNumber(row[col.variacion]) : null;
    const variacion = variacionRaw ?? (valorCompra ? ganancia / valorCompra : 0);

    out.push({
      simbolo,
      empresa: col.empresa !== -1 ? norm(row[col.empresa]) : "",
      cantidad: (col.cantidad !== -1 ? toNumber(row[col.cantidad]) : null) ?? 0,
      precioActual: (col.precioActual !== -1 ? toNumber(row[col.precioActual]) : null) ?? 0,
      precioCompra: (col.precioCompra !== -1 ? toNumber(row[col.precioCompra]) : null) ?? 0,
      valorActual,
      valorCompra,
      ganancia,
      variacion,
      pctCartera: col.pctCartera !== -1 ? toNumber(row[col.pctCartera]) : null,
      comentario: col.comentario !== -1 ? norm(row[col.comentario]) || undefined : undefined,
    });
  }
  return out;
}

/** Convierte "7%" / 0.07 / 7 en fraccion (0.07). */
function toFraction(v: Cell): number | null {
  if (typeof v === "string" && v.trim().endsWith("%")) {
    const n = toNumber(v);
    return n === null ? null : n / 100;
  }
  return toNumber(v);
}

/**
 * Bloque BONOS: Símbolo, Empresa, Cantidad, Fecha compra, Tasa ANUAL,
 * Ganancia, Tasa ganada, Posicion actual. Columnas por texto del encabezado.
 */
function parseBonosBlock(grid: Grid, headerRow: number, warnings: string[]): Bono[] {
  const header = grid[headerRow] ?? [];
  const col = {
    simbolo: findCol(header, ["simbolo"]),
    empresa: findCol(header, ["empresa"]),
    cantidad: findCol(header, ["cantidad"]),
    fecha: findCol(header, ["fecha compra", "fecha de compra", "fecha"]),
    tasaAnual: findCol(header, ["tasa anual"]),
    ganancia: findCol(header, ["ganancia"]),
    tasaGanada: findCol(header, ["tasa ganada"]),
    posicion: findCol(header, ["posicion actual", "valor actual"]),
  };
  if (col.simbolo === -1) {
    warnings.push(`No encontre la columna "Simbolo" en el bloque BONOS (fila ${headerRow + 1}).`);
    return [];
  }
  const maxCol = Math.max(...Object.values(col).filter((v) => v !== -1));

  const out: Bono[] = [];
  for (let r = headerRow + 1; r < grid.length; r++) {
    const row = grid[r] ?? [];
    if (isRowEmptyInWindow(row, maxCol)) break;
    const simbolo = norm(row[col.simbolo]);
    if (!simbolo) continue;
    if (normKey(simbolo) === "simbolo") break;
    const num = (c: number) => (c !== -1 ? toNumber(row[c]) : null);
    const cantidad = num(col.cantidad) ?? 0;
    const ganancia = num(col.ganancia) ?? 0;
    out.push({
      simbolo,
      empresa: col.empresa !== -1 ? norm(row[col.empresa]) : "",
      cantidad,
      fechaCompra: col.fecha !== -1 ? norm(row[col.fecha]) : "",
      tasaAnual: col.tasaAnual !== -1 ? toFraction(row[col.tasaAnual]) : null,
      ganancia,
      tasaGanada: col.tasaGanada !== -1 ? toFraction(row[col.tasaGanada]) : cantidad ? ganancia / cantidad : null,
      posicionActual: num(col.posicion) ?? cantidad + ganancia,
    });
  }
  return out;
}

function parseResultadoBlock(grid: Grid, startRow: number, label: string): ResultadoPeriodo | null {
  // Looks a few rows below a "RESULTADO ..." title for valor inicial / valor final / ganancia rows.
  let valorInicio: number | null = null;
  let valorFin: number | null = null;
  let ganancia: number | null = null;
  let variacion: number | null = null;

  for (let r = startRow; r < Math.min(startRow + 6, grid.length); r++) {
    const row = grid[r] ?? [];
    const rowKey = row.map(normKey).join(" | ");
    const numsInRow = row.map(toNumber).filter((n): n is number => n !== null);
    if (rowKey.includes("valor") && (rowKey.includes("inicio") || rowKey.includes("inciar") || rowKey.includes("iniciar"))) {
      valorInicio = numsInRow[0] ?? valorInicio;
    } else if (rowKey.includes("fin de primer") || (rowKey.includes("valor") && rowKey.includes("actual"))) {
      valorFin = numsInRow[0] ?? valorFin;
    } else if (rowKey.includes("ganancia")) {
      ganancia = numsInRow[0] ?? ganancia;
      variacion = numsInRow[1] ?? variacion;
      break; // "Ganancia" is always the last line of a block — stop before the next block's rows
    }
  }

  if (valorInicio === null && valorFin === null && ganancia === null) return null;
  return { label, valorInicio, valorFin, ganancia, variacion };
}

function normalizePersonaLabel(text: string): string {
  const k = normKey(text);
  if (k.includes("total")) return "Total";
  return text.trim().replace(/^./, (c) => c.toUpperCase());
}

/**
 * Reads the Jeremías/Fran/Total breakdown next to "RESULTADO PRIMER SEMESTRE"
 * (around I:K on the sheet). Rather than trusting that column position stays
 * put — merged title cells upstream can shift where data lands — this takes
 * the LAST N numbers on each row (N = number of named columns in the header),
 * since those trailing values are always Jeremías / Fran / Total in that order.
 */
function parsePersonasBreakdown(grid: Grid, warnings: string[]): PersonaResultado[] {
  const headerRow = findRow(grid, ["jeremias"], 0, 26);
  if (headerRow === -1) return [];

  const header = grid[headerRow] ?? [];
  const labels: string[] = [];
  for (let c = 0; c < header.length; c++) {
    const text = norm(header[c]);
    if (text) labels.push(normalizePersonaLabel(text));
  }
  if (labels.length === 0) {
    warnings.push('Encontre "Jeremias" pero no pude leer las columnas de esa tabla.');
    return [];
  }

  let valorInicio: (number | null)[] = [];
  let valorFin: (number | null)[] = [];
  let ganancia: (number | null)[] = [];

  for (let r = headerRow + 1; r < Math.min(headerRow + 6, grid.length); r++) {
    const row = grid[r] ?? [];
    const rowKey = row.map(normKey).join(" | ");
    const nums = row.map(toNumber).filter((n): n is number => n !== null);
    const lastN = nums.slice(-labels.length);
    if (rowKey.includes("valor al inicio") || rowKey.includes("valor al inciar")) {
      valorInicio = lastN;
    } else if (rowKey.includes("fin de primer")) {
      valorFin = lastN;
    } else if (rowKey.includes("ganancia")) {
      ganancia = lastN;
      break;
    }
  }

  return labels.map((persona, i) => {
    const vi = valorInicio[i] ?? null;
    const vf = valorFin[i] ?? null;
    const g = ganancia[i] ?? null;
    return {
      persona,
      valorInicio: vi,
      valorFin: vf,
      ganancia: g,
      variacion: vi ? (g ?? 0) / vi : null,
    };
  });
}

export function parseTotalCuenta(grid: Grid, warnings: string[]): {
  acciones: Holding[];
  etfs: Holding[];
  bonos: Bono[];
  resumen: Resumen;
  resultados: ResultadoPeriodo[];
  personasPrimerSemestre: PersonaResultado[];
} {
  const accionesHeader = findRow(grid, ["simbolo"], 0);
  const acciones = accionesHeader !== -1 ? parseHoldingsBlock(grid, accionesHeader, warnings, "ACCIONES") : [];

  const etfHeader = findRow(grid, ["simbolo"], accionesHeader + 1);
  const etfs = etfHeader !== -1 ? parseHoldingsBlock(grid, etfHeader, warnings, "ETFs") : [];

  // BONOS (debajo de ETFs): otro encabezado "Símbolo" con "Tasa ANUAL" / "Fecha compra".
  let bonosHeader = -1;
  for (let r = etfHeader + 1; r < grid.length && etfHeader !== -1; r++) {
    const keys = (grid[r] ?? []).map(normKey);
    if (keys.includes("simbolo") && keys.some((k) => k.includes("tasa anual") || k.includes("fecha compra"))) {
      bonosHeader = r;
      break;
    }
  }
  const bonos = bonosHeader !== -1 ? parseBonosBlock(grid, bonosHeader, warnings) : [];

  // "POSICION ACTUAL" del resumen: ojo, el encabezado de BONOS tambien tiene una
  // columna "Posicion actual"; se busca despues de ese bloque.
  let posicionRow = findRow(grid, ["posicion actual"], etfHeader + 1);
  if (posicionRow !== -1 && posicionRow === bonosHeader) {
    posicionRow = findRow(grid, ["posicion actual"], bonosHeader + 1);
  }
  let activos: number | null = null;
  let efectivo: number | null = null;
  let pctEfectivo: number | null = null;
  let total: number | null = null;
  let tasaEfectivo: string | null = null;

  if (posicionRow !== -1) {
    for (let r = posicionRow; r < Math.min(posicionRow + 4, grid.length); r++) {
      const row = grid[r] ?? [];
      const rowKey = row.map(normKey).join(" | ");
      const nums = row.map(toNumber).filter((n): n is number => n !== null);
      if (rowKey.includes("activos")) activos = nums[0] ?? activos;
      if (rowKey.includes("efectivo")) {
        efectivo = nums[0] ?? efectivo;
        pctEfectivo = nums[1] ?? pctEfectivo;
        // Pull a literal rate like "al 4%" out of the label text itself (e.g.
        // "Efectivo remunerado al 4%"), since that's a stated rate, not the
        // % of the portfolio that pctEfectivo represents.
        for (const cell of row) {
          const text = norm(cell);
          const m = text.match(/(\d+([.,]\d+)?\s?%)/);
          if (/efectivo/i.test(text) && m) {
            tasaEfectivo = m[1].replace(/\s/g, "");
            break;
          }
        }
      }
      if (rowKey.includes("total")) total = nums[0] ?? total;
    }
  } else {
    warnings.push('No encontre la seccion "POSICION ACTUAL" en Total cuenta.');
  }

  // Compute this before "resultados" so "Primer semestre" can fall back to it
  // below — the persona table's "Total" row already holds the exact same
  // valor inicio / fin / ganancia as the primer semestre summary.
  const personasPrimerSemestre = parsePersonasBreakdown(grid, warnings);
  const totalPersonas = personasPrimerSemestre.find((p) => p.persona === "Total") ?? null;

  const resultados: ResultadoPeriodo[] = [];
  const labels = [
    { needle: "resultado primer semestre", label: "Primer semestre" },
    { needle: "resultado segundo trimestre", label: "Segundo trimestre" },
    { needle: "resultado ano acumulado", label: "Año acumulado" },
  ];
  let cursor = posicionRow !== -1 ? posicionRow : 0;
  for (const { needle, label } of labels) {
    const row = findRow(grid, [needle], cursor);
    let block: ResultadoPeriodo | null = null;
    if (row !== -1) {
      block = parseResultadoBlock(grid, row, label);
      cursor = row + 1;
    }
    if (!block && label === "Primer semestre" && totalPersonas) {
      // No "RESULTADO PRIMER SEMESTRE" title found by itself — use the Total
      // column of the Jeremías/Fran breakdown instead, same numbers.
      block = {
        label,
        valorInicio: totalPersonas.valorInicio,
        valorFin: totalPersonas.valorFin,
        ganancia: totalPersonas.ganancia,
        variacion: totalPersonas.variacion,
      };
    }
    if (!block) warnings.push(`No encontre la seccion "${label}" en Total cuenta.`);
    resultados.push(block ?? { label, valorInicio: null, valorFin: null, ganancia: null, variacion: null });
  }

  return { acciones, etfs, bonos, resumen: { activos, efectivo, pctEfectivo, total, tasaEfectivo }, resultados, personasPrimerSemestre };
}

export function parseOperaciones(grid: Grid, warnings: string[]): Operacion[] {
  const headerRow = findRow(grid, ["operacion"], 0);
  if (headerRow === -1) {
    warnings.push('No encontre el encabezado "OPERACION" en la hoja operaciones.');
    return [];
  }
  const header = grid[headerRow] ?? [];
  const opCol = findCol(header, ["operacion"]);
  const fechaCol = opCol - 1 >= 0 ? opCol - 1 : findCol(header, ["fecha"]);
  const accionCol = findCol(header, ["accion"]);
  const cantidadCol = findCol(header, ["cantidad"]);
  const precioCol = findCol(header, ["precio"]);

  const out: Operacion[] = [];
  for (let r = headerRow + 1; r < grid.length; r++) {
    const row = grid[r] ?? [];
    if (isRowEmpty(row)) continue;
    const tipo = norm(row[opCol]);
    const accion = accionCol !== -1 ? norm(row[accionCol]) : "";
    if (!tipo && !accion) continue;
    const cantidad = (cantidadCol !== -1 ? toNumber(row[cantidadCol]) : null) ?? 0;
    const precio = (precioCol !== -1 ? toNumber(row[precioCol]) : null) ?? 0;
    out.push({
      fecha: fechaCol !== -1 ? norm(row[fechaCol]) : "",
      tipo,
      accion,
      cantidad,
      precio,
      total: cantidad * precio,
    });
  }
  // Most recent first
  return out.reverse();
}

/**
 * Reads the "Var. Hoy" sheet: same shape as Total cuenta (an ACCIONES block,
 * then an ETFs block, each with its own "Símbolo" header row), but with
 * Símbolo / Empresa / Precio hoy / Precio Ayer / Variación columns.
 */
function parseVariacionesBlock(
  grid: Grid,
  headerRow: number,
  warnings: string[],
  label: string,
  baseKeys: string[] = ["precio ayer"],
  sheetName = "Var. Hoy"
): VariacionHoy[] {
  const header = grid[headerRow] ?? [];
  const col = {
    simbolo: findCol(header, ["simbolo"]),
    empresa: findCol(header, ["empresa"]),
    precioHoy: findCol(header, ["precio hoy"]),
    precioAyer: findCol(header, baseKeys),
    variacion: findCol(header, ["variacion"]),
  };

  if (col.simbolo === -1) {
    warnings.push(`No encontre la columna "Simbolo" en el bloque ${label} de ${sheetName} (fila ${headerRow + 1}).`);
    return [];
  }

  const maxCol = Math.max(...Object.values(col).filter((v) => v !== -1));

  const out: VariacionHoy[] = [];
  for (let r = headerRow + 1; r < grid.length; r++) {
    const row = grid[r] ?? [];
    const simbolo = norm(row[col.simbolo]);
    if (isRowEmptyInWindow(row, maxCol)) break;
    if (!simbolo) continue;

    const precioHoy = col.precioHoy !== -1 ? toNumber(row[col.precioHoy]) : null;
    const precioAyer = col.precioAyer !== -1 ? toNumber(row[col.precioAyer]) : null;
    const variacionRaw = col.variacion !== -1 ? toNumber(row[col.variacion]) : null;
    const variacion = variacionRaw ?? (precioAyer && precioHoy !== null ? (precioHoy - precioAyer) / precioAyer : null);

    out.push({
      simbolo,
      empresa: col.empresa !== -1 ? norm(row[col.empresa]) : "",
      precioHoy,
      precioAyer,
      variacion,
    });
  }
  return out;
}

export function parseVariacionesHoy(grid: Grid, warnings: string[]): VariacionHoy[] {
  const accionesHeader = findRow(grid, ["simbolo"], 0);
  if (accionesHeader === -1) {
    warnings.push('No encontre la hoja "Var. Hoy" (falta el encabezado "Simbolo").');
    return [];
  }
  const acciones = parseVariacionesBlock(grid, accionesHeader, warnings, "ACCIONES");

  const etfHeader = findRow(grid, ["simbolo"], accionesHeader + 1);
  const etfs = etfHeader !== -1 ? parseVariacionesBlock(grid, etfHeader, warnings, "ETFs") : [];

  return [...acciones, ...etfs];
}

export function buildPortfolioData(totalCuentaGrid: Grid, operacionesGrid: Grid): PortfolioData {
  const warnings: string[] = [];
  const { acciones, etfs, bonos, resumen, resultados, personasPrimerSemestre } = parseTotalCuenta(totalCuentaGrid, warnings);
  const operaciones = parseOperaciones(operacionesGrid, warnings);

  // Fill in % de cartera when the sheet didn't have that column for a block (e.g. ETFs),
  // now that we know the portfolio total.
  if (resumen.total) {
    for (const h of [...acciones, ...etfs]) {
      if (h.pctCartera === null) h.pctCartera = h.valorActual / (resumen.total as number);
    }
  }

  return {
    updatedAt: new Date().toISOString(),
    acciones,
    etfs,
    bonos,
    resumen,
    resultados,
    personasPrimerSemestre,
    operaciones,
    warnings,
  };
}

/**
 * Hoja "Var. Año": igual que Var. Hoy pero con el precio de inicio de año
 * (columna "Precio inicio de año") en lugar del precio de ayer.
 * El campo precioAyer de cada item guarda el precio de inicio de año.
 */
export function parseAcumuladoAnio(grid: Grid, warnings: string[]): VariacionHoy[] {
  const base = ["precio inicio", "precio base", "inicio de ano"];
  const accionesHeader = findRow(grid, ["simbolo"], 0);
  if (accionesHeader === -1) {
    warnings.push('No encontre la hoja "Var. Año" (falta el encabezado "Simbolo").');
    return [];
  }
  const acciones = parseVariacionesBlock(grid, accionesHeader, warnings, "ACCIONES", base, "Var. Año");
  const etfHeader = findRow(grid, ["simbolo"], accionesHeader + 1);
  const etfs = etfHeader !== -1 ? parseVariacionesBlock(grid, etfHeader, warnings, "ETFs", base, "Var. Año") : [];
  return [...acciones, ...etfs];
}
