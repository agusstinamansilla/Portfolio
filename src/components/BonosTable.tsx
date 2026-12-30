import { Bono } from "@/lib/types";
import { fmtNum, fmtPct, fmtUsd, fmtFechaAR } from "@/lib/format";

export function BonosTable({ title, subtitle, bonos: bonosIn }: { title: string; subtitle?: string; bonos: Bono[] }) {
  if (bonosIn.length === 0) return null;
  const bonos = [...bonosIn].sort((a, b) => b.posicionActual - a.posicionActual);

  const totalPosicion = bonos.reduce((s, b) => s + b.posicionActual, 0);
  const totalGanancia = bonos.reduce((s, b) => s + b.ganancia, 0);
  const signo = (n: number) => (n >= 0 ? "+" : "-");

  return (
    <section className="mb-14">
      <div className="flex items-baseline justify-between border-b border-hairline pb-3 mb-1">
        <h2 className="font-display text-[1.4rem] tracking-tight text-text">{title}</h2>
        <span className="text-xs text-text-faint uppercase tracking-[0.14em]">{subtitle ? `${subtitle} · ` : ""}valores en US$</span>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="zebra w-full text-[1rem]">
          <thead>
            <tr className="text-text-muted text-[0.78rem] uppercase tracking-[0.08em]">
              <th className="text-left font-medium py-2.5 pr-3">Activo</th>
              <th className="text-right font-medium py-2.5 px-1.5">Cantidad</th>
              <th className="text-right font-medium py-2.5 px-1.5">Fecha compra</th>
              <th className="text-right font-medium py-2.5 px-1.5">Tasa anual</th>
              <th className="text-right font-medium py-2.5 px-1.5">Ganancia</th>
              <th className="text-right font-medium py-2.5 px-1.5">Tasa ganada</th>
              <th className="text-right font-medium py-2.5 pl-3">Posición actual</th>
            </tr>
          </thead>
          <tbody>
            {bonos.map((b, i) => (
              <tr key={`${b.simbolo}-${i}`} className="border-t border-hairline-soft">
                <td className="py-3 pr-3">
                  <div className="font-mono font-bold text-ticker text-[1.1rem]">{b.simbolo}</div>
                  {b.empresa && b.empresa !== b.simbolo && <div className="text-text-muted text-sm mt-0.5">{b.empresa}</div>}
                </td>
                <td className="text-right py-3 px-1.5 font-mono tabular text-text-muted">{fmtNum(b.cantidad, 0)}</td>
                <td className="text-right py-3 px-1.5 font-mono tabular text-text-muted">{fmtFechaAR(b.fechaCompra)}</td>
                <td className="text-right py-3 px-1.5 font-mono tabular">{b.tasaAnual === null ? "—" : fmtPct(b.tasaAnual, 0)}</td>
                <td className={`text-right py-3 px-1.5 font-mono tabular font-medium text-[1.05rem] ${b.ganancia >= 0 ? "text-positive" : "text-negative"}`}>
                  {signo(b.ganancia)}
                  {fmtNum(Math.abs(b.ganancia), 2)}
                </td>
                <td className={`text-right py-3 px-1.5 font-mono tabular ${(b.tasaGanada ?? 0) >= 0 ? "text-positive" : "text-negative"}`}>
                  {b.tasaGanada === null ? "—" : fmtPct(b.tasaGanada, 2)}
                </td>
                <td className="text-right py-3 pl-3 font-mono tabular font-medium text-[1.05rem]">{fmtNum(b.posicionActual, 2)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-accent/25">
              <td className="py-3 pr-3 text-sm uppercase tracking-[0.1em] text-text-muted">Subtotal</td>
              <td colSpan={3}></td>
              <td className={`text-right py-3 px-1.5 font-mono tabular font-medium ${totalGanancia >= 0 ? "text-positive" : "text-negative"}`}>
                {signo(totalGanancia)}
                {fmtNum(Math.abs(totalGanancia), 2)}
              </td>
              <td></td>
              <td className="text-right py-3 pl-3 font-mono tabular font-medium">{fmtNum(totalPosicion, 2)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile stacked cards */}
      <div className="md:hidden divide-y divide-hairline-soft text-[0.95rem]">
        {bonos.map((b, i) => (
          <div key={`${b.simbolo}-${i}`} className="py-3">
            <div className="flex items-baseline justify-between">
              <span className="font-mono font-bold text-ticker text-lg">{b.simbolo}</span>
              <span className="font-mono tabular font-medium text-base">{fmtUsd(b.posicionActual, { decimals: 2 })}</span>
            </div>
            {b.empresa && b.empresa !== b.simbolo && <div className="text-text-muted text-sm mt-0.5">{b.empresa}</div>}
            <div className="flex items-baseline justify-between mt-1.5 text-xs">
              <span className="text-text-faint font-mono">
                {fmtNum(b.cantidad, 0)} nominales · compra {fmtFechaAR(b.fechaCompra)}
              </span>
              <span className={`font-mono ${(b.tasaGanada ?? 0) >= 0 ? "text-positive" : "text-negative"}`}>
                {b.tasaGanada === null ? "" : fmtPct(b.tasaGanada, 2)}
              </span>
            </div>
            <div className="flex items-baseline justify-between mt-1 text-sm font-mono text-text-muted">
              <span>Tasa anual: {b.tasaAnual === null ? "—" : fmtPct(b.tasaAnual, 0)}</span>
              <span className={b.ganancia >= 0 ? "text-positive" : "text-negative"}>
                {signo(b.ganancia)}
                {fmtNum(Math.abs(b.ganancia), 2)}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
