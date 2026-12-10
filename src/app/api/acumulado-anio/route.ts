import { NextResponse } from "next/server";
import { fetchSheetGrids } from "@/lib/sheets";
import { parseAcumuladoAnio } from "@/lib/parse";
import { FIXTURE_VAR_ANIO } from "@/lib/fixtures";

export const revalidate = 60;

export async function GET() {
  try {
    const grid = process.env.USE_FIXTURES === "1" ? FIXTURE_VAR_ANIO : (await fetchSheetGrids()).varAnio;

    const warnings: string[] = [];
    const variaciones = parseAcumuladoAnio(grid, warnings);

    return NextResponse.json({ updatedAt: new Date().toISOString(), variaciones, warnings });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
