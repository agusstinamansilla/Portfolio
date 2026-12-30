import { Bono, Holding, Resumen, ResultadoPeriodo } from "@/lib/types";
import { fmtPct, fmtUsd } from "@/lib/format";

export function SummaryStrip({
  resumen,
  resultados,
  acciones,
  etfs,
  bonos,
}: {
  resumen: Resumen;
  resultados: ResultadoPeriodo[];
  acciones: Holding[];
  etfs: Holding[];
  bonos: Bono[];
}) {
  const totalAcciones = [...acciones, ...etfs].reduce((s, h) => s + h.valorActual, 0);
  const totalBonos = bonos.reduce((s, b) => s + b.posicionActual, 0);
  const anio = resultados.find((r) => r.label.toLowerCase().includes("a\u00f1o")) ?? null;
  const primerSemestre = resultados.find((r) => r.label.toLowerCase().includes("primer semestre")) ?? null;
  const segundoTrimestre = resultados.find((r) => /trimestre|segundo semestre/.test(r.label.toLowerCase())) ?? null;
  const pctDe = (n: number) => (resumen.total ? `${fmtPct(n / resumen.total, 1).replace("+", "")} de la cartera` : undefined);

  return (
    <section className="mb-16">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Stat label="Valor total" value={fmtUsd(resumen.total)} emphasis />
        <Resultado r={anio} label="Año acumulado" />
      </div>


      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
        <Resultado r={primerSemestre} label="Primer semestre" />
        <Resultado r={segundoTrimestre} label="Segundo semestre" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
        <Stat label="Acciones" value={fmtUsd(totalAcciones)} sub={pctDe(totalAcciones)} />
        <Stat label="Bonos" value={fmtUsd(totalBonos)} sub={bonos.length ? pctDe(totalBonos) : undefined} />
        <Stat
          label="Efectivo"
          value={fmtUsd(resumen.efectivo)}
          sub={
            [
              resumen.pctEfectivo !== null ? `${fmtPct(resumen.pctEfectivo, 1).replace("+", "")} de la cartera` : null,
              `Remunerado al ${resumen.tasaEfectivo ?? "4%"}`,
            ]
              .filter(Boolean)
              .join(" · ") || undefined
          }
        />
      </div>

    </section>
  );
}

function Resultado({ r, label }: { r: ResultadoPeriodo | null; label: string }) {
  const sinDatos = !r || (r.ganancia === null && r.variacion === null);
  const positivo = (r?.ganancia ?? 0) >= 0;
  return (
    <div className="bg-surface border border-hairline rounded-lg px-5 py-6 shadow-[0_1px_2px_rgba(20,23,28,0.04)]">
      <div className="text-[0.7rem] uppercase tracking-[0.14em] text-text-faint mb-2">{label}</div>
      {sinDatos ? (
        <div className="text-text-faint text-sm">Sin datos</div>
      ) : (
        <>
          <div className={`font-display text-2xl tabular ${positivo ? "text-positive" : "text-negative"}`}>
            {positivo ? "+" : ""}
            {fmtUsd(r.ganancia)}
          </div>
          <div className={`font-mono text-sm tabular mt-1 ${positivo ? "text-positive" : "text-negative"}`}>{fmtPct(r.variacion, 2)}</div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, sub, emphasis }: { label: string; value: string; sub?: string; emphasis?: boolean }) {
  return (
    <div className={`rounded-lg border px-5 py-6 shadow-[0_1px_2px_rgba(20,23,28,0.04)] ${emphasis ? "bg-surface-2 border-accent/40 border-t-2 border-t-accent" : "bg-surface border-hairline"}`}>
      <div className="text-[0.7rem] uppercase tracking-[0.14em] text-text-faint mb-2">{label}</div>
      <div className={`font-display tabular ${emphasis ? "text-3xl text-text" : "text-2xl"}`}>{value}</div>
      {sub && <div className="text-xs text-text-faint mt-1.5">{sub}</div>}
    </div>
  );
}
