'use client'
import { NavbarHorario } from "@/components/navbars";
import Spinner from "@/components/spinner";
import { obtenerPlanGuardado } from "@/services/almacenamiento/almacenamientoPlanes";
import { codificarPlan } from "@/services/enlacePlanes";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/*
  Ruta antigua de los planes guardados (/editar/1 … /editar/5). Los planes ahora se abren desde
  su enlace en /ver?plan=..., así que esta página solo redirige para no romper enlaces viejos.
*/
export default function Editar({ params }: { params: { planId: string } }) {
  const router = useRouter();
  useEffect(() => {
    const plan = obtenerPlanGuardado(Number(params.planId));
    router.replace(plan ? `/ver?${codificarPlan({ cursos: plan })}` : "/planear/planes");
  }, [params.planId, router]);
  return (
    <div className="min-h-screen flex flex-col dark:bg-page-dark">
      <NavbarHorario />
      <Spinner mensajeDeCarga="Abriendo plan" />
    </div>
  );
}
