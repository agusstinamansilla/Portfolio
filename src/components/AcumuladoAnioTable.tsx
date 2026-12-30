"use client";

import { useAcumuladoAnio } from "@/lib/useAcumuladoAnio";
import { fmtDateTime, fmtFechaAR, fmtNum, fmtPct } from "@/lib/format";

export function AcumuladoAnioTable() {
  const { data, error, loading } = useAcumuladoAnio();

  if (loading && !data) {
    return (
      <div className="space-y-3 mb-16">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-14 rounded-sm bg-surface animate-pulse"
            style={{ animationDelay: `${i * 100}ms` }}
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="border border-negative/30 bg-negative/5 rounded-sm px-5 py-4 mb-10 text-sm text-negative">
        No se pudo cargar el acumulado del año. {error}
      </div>
    );
  }

  if (!data) return null;

  if (data.variaciones.length === 0 && (data.bonos ?? []).length === 0) {
    return (
      <div className="border border-hairline bg-surface rounded-lg px-5 py-4 mb-10 text-sm text-text-muted">
        Todavía no hay datos de acumulado del año.
      </div>
    );
  }

  const bonos = data.bonos ?? [];

  return (
    <>
      {data.variaciones.length > 0 && (
        <section className="mb-14 fade-in">
          <div className="flex items-baseline justify-between border-b border-hairline pb-3 mb-1">
            <h2 className="font-display text-[1.4rem] tracking-tight text-text">
              Acciones desde inicio de año
            </h2>
            <span className="text-xs text-text-faint font-mono hidden sm:inline">
              {fmtDateTime(data.updatedAt)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="zebra w-full max-w-3xl text-[1rem]">
              <thead>
                <tr className="text-text-muted text-[0.78rem] uppercase tracking-[0.08em]">
                  <th className="text-left font-medium py-3 pr-3">Activo</th>
                  <th className="text-right font-medium py-3 px-3">
                    Precio inicio de año
                  </th>
                  <th className="text-right font-medium py-3 px-3">
                    Precio hoy
                  </th>
                  <th className="text-right font-medium py-3 pl-3">
                    Variación
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.variaciones.map((v, i) => {
                  const base = v.precioAyer;
                  const variacion =
                    v.variacion ??
                    (base && v.precioHoy !== null
                      ? v.precioHoy / base - 1
                      : null);
                  return (
                    <tr
                      key={`${v.simbolo}-${i}`}
                      className="border-t border-hairline-soft"
                    >
                      <td className="py-3 pr-3">
                        <span className="font-mono font-bold text-ticker text-lg">
                          {v.simbolo}
                        </span>
                        {v.empresa && (
                          <div className="text-text-muted text-sm mt-0.5">
                            {v.empresa}
                          </div>
                        )}
                      </td>
                      <td className="text-right py-3 px-3 font-mono tabular text-text-muted">
                        {fmtNum(base, 2)}
                      </td>
                      <td className="text-right py-3 px-3 font-mono tabular font-medium">
                        {fmtNum(v.precioHoy, 2)}
                      </td>
                      <td
                        className={`text-right py-3 pl-3 font-mono tabular font-semibold ${
                          (variacion ?? 0) >= 0
                            ? "text-positive"
                            : "text-negative"
                        }`}
                      >
                        {fmtPct(variacion, 2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-text-faint leading-relaxed mt-6">
            Precios en US$. Variación contra el cierre del último día hábil del
            año anterior. Los precios de inicio de año están ajustados por
            splits (por ejemplo, CRWD hizo un split 4 a 1 en julio de 2026).
            Cotizaciones con demora, con fines informativos.
          </p>
        </section>
      )}

      {bonos.length > 0 && (
        <section className="mb-14 fade-in">
          <div className="flex items-baseline justify-between border-b border-hairline pb-3 mb-1">
            <h2 className="font-display text-[1.4rem] tracking-tight text-text">
              Bonos desde la compra
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="zebra w-full max-w-3xl text-[1rem]">
              <thead>
                <tr className="text-text-muted text-[0.78rem] uppercase tracking-[0.08em]">
                  <th className="text-left font-medium py-3 pr-3">Activo</th>
                  <th className="text-right font-medium py-3 px-3">
                    Fecha compra
                  </th>
                  <th className="text-right font-medium py-3 px-3">
                    Tasa anual
                  </th>
                  <th className="text-right font-medium py-3 pl-3">
                    Variación
                  </th>
                </tr>
              </thead>
              <tbody>
                {bonos.map((b, i) => (
                  <tr
                    key={`${b.simbolo}-${i}`}
                    className="border-t border-hairline-soft"
                  >
                    <td className="py-3 pr-3">
                      <span className="font-mono font-bold text-ticker text-lg">
                        {b.simbolo}
                      </span>
                      {b.empresa && b.empresa !== b.simbolo && (
                        <div className="text-text-muted text-sm mt-0.5">
                          {b.empresa}
                        </div>
                      )}
                    </td>
                    <td className="text-right py-3 px-3 font-mono tabular text-text-muted">
                      {fmtFechaAR(b.fechaCompra)}
                    </td>
                    <td className="text-right py-3 px-3 font-mono tabular">
                      {b.tasaAnual === null ? "—" : fmtPct(b.tasaAnual, 0)}
                    </td>
                    <td
                      className={`text-right py-3 pl-3 font-mono tabular font-semibold ${(b.tasaGanada ?? 0) >= 0 ? "text-positive" : "text-negative"}`}
                    >
                      {b.tasaGanada === null ? "—" : fmtPct(b.tasaGanada, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-text-faint leading-relaxed mt-6">
            Los bonos no cotizan a diario: la variación es la tasa ganada desde
            la fecha de compra, devengada según la tasa anual.
          </p>
        </section>
      )}
    </>
  );
}
