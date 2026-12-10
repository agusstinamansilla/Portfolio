"use client";

import { PageShell } from "@/components/PageShell";
import { AcumuladoAnioTable } from "@/components/AcumuladoAnioTable";

export default function AcumuladoAnioPage() {
  return (
    <PageShell active="acumulado">
      {() => <AcumuladoAnioTable />}
    </PageShell>
  );
}
