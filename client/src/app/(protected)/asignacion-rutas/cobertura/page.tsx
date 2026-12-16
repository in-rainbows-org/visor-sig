import React from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { APP_ROLES, type AppRole } from "@/lib/auth-roles";
import { AssignmentCoverageView } from "@/features/route-assignments/presentation/components/views/assignment-coverage-view";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Cobertura Semanal - VisorSIG",
  description: "Mapa interactivo de áreas de cobertura semanal de asignaciones de rutas",
};

export default async function AsignacionCoberturaPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  const role = session?.user?.role as AppRole | undefined;

  if (role !== APP_ROLES.ADMIN) {
    redirect(role === APP_ROLES.TECHNICIAN ? "/mis-asignaciones" : "/mapa");
  }

  return <AssignmentCoverageView />;
}
