"use client";

import Seccion from "@/models/Seccion";

/*
  Obtiene los planes guardados en el localStorage o retorna un objeto vacío si no hay planes guardados
*/
export function obtenerPlanesGuardados() {
  const planesGuardados = {};
  if (typeof window !== "undefined") {
    return JSON.parse(localStorage.getItem("planes") || "{}");
  }
  return planesGuardados;
}

/*
  Obtiene un plan guardado en el localStorage

  @param planId El id del plan a obtener
*/
export function obtenerPlanGuardado(planId: number) {
  return obtenerPlanesGuardados()[planId];
}

/*
  Elimina un plan del localStorage
*/
export function eliminarPlanGuardado(planId: number) {
  if (typeof window !== "undefined") {
    const planesGuardados = JSON.parse(localStorage.getItem("planes") || "{}");
    delete planesGuardados[planId];
    localStorage.setItem("planes", JSON.stringify(planesGuardados));
  }
}

/*
  Convierte un arreglo de secciones a un plan de la forma {codigoCurso: nrc}
*/
function covertirSeccionesAPlan(secciones: Seccion[]) {
  const nrcPorCurso: {[codigo: string]: number} = {};
  secciones.forEach((seccion) => {
    let codigoCurso = seccion.curso.programa + seccion.curso.curso;
    nrcPorCurso[codigoCurso] = seccion.nrc;
  });
  return nrcPorCurso;
}

/*
  Guarda un plan en el localStorage. No hay límite de planes: cada plan se abre desde su enlace
  (/ver?plan=...), así que ya no depende de una página estática por id.

  @returns El id asignado al plan, o null si no se pudo guardar
*/
export function guardarPlan({ secciones }: { secciones: Seccion[] | { [codigo: string]: string | number } }) {
  if (typeof window === "undefined") return null;
  const planesGuardados = obtenerPlanesGuardados();
  // El siguiente id es el mayor existente + 1, para no sobrescribir planes después de eliminar uno
  const planId = Object.keys(planesGuardados).reduce((maximo, id) => Math.max(maximo, Number(id) || 0), 0) + 1;
  let plan: { [codigo: string]: number } = {};
  if (Array.isArray(secciones)) {
    plan = covertirSeccionesAPlan(secciones);
  } else {
    Object.entries(secciones).forEach(([codigo, nrc]) => {
      plan[codigo.trim().toUpperCase()] = Number(String(nrc).trim());
    });
  }
  planesGuardados[planId] = plan;
  localStorage.setItem("planes", JSON.stringify(planesGuardados));
  return planId;
}
