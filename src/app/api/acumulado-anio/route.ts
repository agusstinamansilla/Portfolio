import { NextResponse } from "next/server";
import { fetchSheetGrids } from "@/lib/sheets";
import { parseAcumuladoAnio, parseTotalCuenta } from "@/lib/parse";
import { FIXTURE_VAR_ANIO, FIXTURE_TOTAL_CUENTA } from "@/lib/fixtures";

export const revalidate = 60;

export async function GET() {
  try {
    const fixtures = process.env.USE_FIXTURES === "1";
    const grids = fixtures ? null : await fetchSheetGrids();
    const grid = grids ? grids.varAnio : FIXTURE_VAR_ANIO;
    const totalCuenta = grids ? grids.totalCuenta : FIXTURE_TOTAL_CUENTA;

    const warnings: string[] = [];
    const variaciones = parseAcumuladoAnio(grid, warnings);

    // Los bonos se leen de la hoja Total cuenta (tasa ganada desde la compra).
    const { bonos } = parseTotalCuenta(totalCuenta, warnings);

    return NextResponse.json({ updatedAt: new Date().toISOString(), variaciones, bonos, warnings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
