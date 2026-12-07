"use client";

import Seccion from "@/models/Seccion";
import { normalizarPlanesGuardados, type PlanGuardado } from "@/services/enlacePlanes";

/*
  Los planes se guardan en localStorage["planes"] como { [planId]: { periodo, cursos: { codigoCurso: nrc } } }.
  Los planes anteriores eran solo { codigoCurso: nrc }; se leen con período null y se reescriben en el
  formato nuevo la próxima vez que se guarda un plan.
*/

function leerPlanes(): { [planId: string]: PlanGuardado } {
  if (typeof window === "undefined") return {};
  try {
    return normalizarPlanesGuardados(JSON.parse(localStorage.getItem("planes") || "{}"));
  } catch {
    return {};
  }
}

function escribirPlanes(planes: { [planId: string]: PlanGuardado }) {
  localStorage.setItem("planes", JSON.stringify(planes));
}

/*
  Obtiene los planes guardados en el localStorage o retorna un objeto vacío si no hay planes guardados
*/
export function obtenerPlanesGuardados() {
  return leerPlanes();
}

/*
  Obtiene un plan guardado en el localStorage

  @param planId El id del plan a obtener
*/
export function obtenerPlanGuardado(planId: number | string): PlanGuardado | undefined {
  return leerPlanes()[planId];
}

/*
  Elimina un plan del localStorage
*/
export function eliminarPlanGuardado(planId: number) {
  if (typeof window === "undefined") return;
  const planesGuardados = leerPlanes();
  delete planesGuardados[planId];
  escribirPlanes(planesGuardados);
}

/*
  Completa el período de un plan guardado en el formato anterior, que no lo tenía
*/
export function completarPeriodoPlan(planId: number | string, periodo: string) {
  if (typeof window === "undefined") return;
  const planesGuardados = leerPlanes();
  const plan = planesGuardados[planId];
  if (!plan || plan.periodo) return;
  plan.periodo = periodo;
  escribirPlanes(planesGuardados);
}

/*
  Convierte un arreglo de secciones a un plan { periodo, cursos: { codigoCurso: nrc } }.
  El período es el de las secciones si todas son del mismo.
*/
function covertirSeccionesAPlan(secciones: Seccion[]): PlanGuardado {
  const cursos: { [codigo: string]: number } = {};
  secciones.forEach((seccion) => {
    cursos[seccion.curso.programa + seccion.curso.curso] = Number(seccion.nrc);
  });
  const periodos = Array.from(new Set(secciones.map((seccion) => seccion.periodo)));
  return { periodo: periodos.length === 1 && periodos[0] ? periodos[0] : null, cursos };
}

/*
  Guarda un plan en el localStorage. No hay límite de planes: cada plan se abre desde su enlace
  (/ver?plan=...), así que ya no depende de una página estática por id.

  @param secciones Las secciones del horario, o un mapa { codigoCurso: nrc } (por ejemplo, desde un .txt)
  @param periodo Período del plan cuando se pasa un mapa; con secciones se toma de ellas
  @returns El id asignado al plan, o null si no se pudo guardar
*/
export function guardarPlan({ secciones, periodo = null }: { secciones: Seccion[] | { [codigo: string]: string | number }, periodo?: string | null }) {
  if (typeof window === "undefined") return null;
  const planesGuardados = leerPlanes();
  // El siguiente id es el mayor existente + 1, para no sobrescribir planes después de eliminar uno
  const planId = Object.keys(planesGuardados).reduce((maximo, id) => Math.max(maximo, Number(id) || 0), 0) + 1;
  let plan: PlanGuardado;
  if (Array.isArray(secciones)) {
    plan = covertirSeccionesAPlan(secciones);
  } else {
    const cursos: { [codigo: string]: number } = {};
    Object.entries(secciones).forEach(([codigo, nrc]) => {
      cursos[codigo.trim().toUpperCase()] = Number(String(nrc).trim());
    });
    plan = { periodo, cursos };
  }
  planesGuardados[planId] = plan;
  escribirPlanes(planesGuardados);
  return planId;
}
