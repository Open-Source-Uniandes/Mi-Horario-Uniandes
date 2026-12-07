"use client";
import { useEffect, useState } from "react";
import { Check, Link2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { crearEnlacePlan } from "@/services/enlacePlanes";

type PlanACopiar = { periodo?: string | null; cursos: { [codigoCurso: string]: number | string } };

/*
  Botón que copia al portapapeles el enlace para compartir un plan.
  Si el navegador no permite usar el portapapeles, muestra el enlace para copiarlo a mano.

  @param obtenerPlan Función que retorna el plan a compartir en el momento del clic
*/
export default function BotonCopiarEnlace({ obtenerPlan, className }: { obtenerPlan: () => PlanACopiar, className?: string }) {
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!copiado) return;
    const temporizador = setTimeout(() => setCopiado(false), 2500);
    return () => clearTimeout(temporizador);
  }, [copiado]);

  const handleClic = async () => {
    const enlace = crearEnlacePlan(window.location.origin, obtenerPlan());
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
    } catch {
      window.prompt("Copia este enlace para compartir el plan:", enlace);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClic}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-slate-300 bg-white/80 px-4 text-sm font-semibold transition hover:border-amber-400 hover:bg-amber-50 dark:border-white/15 dark:bg-white/5 dark:hover:bg-white/10",
        className,
      )}
    >
      {copiado ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
      <span aria-live="polite">{copiado ? "Enlace copiado" : "Copiar enlace"}</span>
    </button>
  );
}
