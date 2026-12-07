/*
  Codifica y decodifica planes en la URL para poder compartirlos por enlace.

  Formato: /ver?periodo=202620&plan=ISIS1105:73493,MATE1214:68925

  - `plan` es una lista de pares `codigoCurso:NRC` separados por comas. Se guarda el código
    del curso junto al NRC porque la API de oferta se consulta por código de curso (no por NRC),
    y así el enlace también se puede leer a simple vista.
  - `periodo` es opcional. Si está, solo se aceptan secciones de ese período; si falta (por
    ejemplo, planes guardados antes de que existiera este formato), se usa el período más
    reciente en el que aparezca el NRC.
*/

export type PlanCompartido = {
  periodo: string | null;
  cursos: { [codigoCurso: string]: number };
};

export type ResultadoDecodificacion = {
  plan: PlanCompartido | null;
  errores: string[];
};

export const RUTA_VER = "/Mi-Horario-Uniandes/ver";
export const MAXIMO_CURSOS_POR_PLAN = 20;

const PATRON_PERIODO = /^\d{6}$/;
const PATRON_CODIGO_CURSO = /^[A-Z]{2,6}\d{3,5}[A-Z0-9]{0,3}$/;
const PATRON_NRC = /^\d{1,7}$/;

function normalizarCursos(cursos: { [codigoCurso: string]: number | string }) {
  const normalizados: { [codigoCurso: string]: number } = {};
  Object.entries(cursos).forEach(([codigo, nrc]) => {
    const codigoNormalizado = codigo.trim().toUpperCase();
    const nrcNormalizado = Number(String(nrc).trim());
    if (PATRON_CODIGO_CURSO.test(codigoNormalizado) && Number.isInteger(nrcNormalizado) && nrcNormalizado > 0) {
      normalizados[codigoNormalizado] = nrcNormalizado;
    }
  });
  return normalizados;
}

/*
  Convierte un plan en la parte de búsqueda de la URL (sin el signo de interrogación).
  No usa URLSearchParams para escribir porque codificaría `:` y `,`, y el enlace sería ilegible;
  ambos caracteres son válidos sin codificar dentro de una query.
*/
export function codificarPlan(plan: { periodo?: string | null; cursos: { [codigoCurso: string]: number | string } }) {
  const pares = Object.entries(normalizarCursos(plan.cursos))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([codigo, nrc]) => `${codigo}:${nrc}`)
    .join(",");
  const partes: string[] = [];
  if (plan.periodo && PATRON_PERIODO.test(plan.periodo)) partes.push(`periodo=${plan.periodo}`);
  partes.push(`plan=${pares}`);
  return partes.join("&");
}

/*
  Lee un plan desde la parte de búsqueda de la URL.
  Retorna plan = null si la URL no trae un plan válido; los errores describen qué se ignoró.
*/
export function decodificarPlan(busqueda: string | URLSearchParams): ResultadoDecodificacion {
  const parametros = typeof busqueda === "string" ? new URLSearchParams(busqueda) : busqueda;
  const errores: string[] = [];
  const textoPlan = parametros.get("plan");
  if (textoPlan === null) return { plan: null, errores };

  let periodo: string | null = null;
  const textoPeriodo = parametros.get("periodo");
  if (textoPeriodo !== null && textoPeriodo.trim() !== "") {
    if (PATRON_PERIODO.test(textoPeriodo.trim())) {
      periodo = textoPeriodo.trim();
    } else {
      errores.push(`El período "${textoPeriodo}" no es válido; debe tener 6 dígitos, como 202620.`);
    }
  }

  const cursos: { [codigoCurso: string]: number } = {};
  const pares = textoPlan.split(",").map((par) => par.trim()).filter((par) => par !== "");
  for (const par of pares) {
    if (Object.keys(cursos).length >= MAXIMO_CURSOS_POR_PLAN) {
      errores.push(`El enlace tiene más de ${MAXIMO_CURSOS_POR_PLAN} cursos; se ignoraron los demás.`);
      break;
    }
    const [codigoCrudo, nrcCrudo, ...sobrante] = par.split(":");
    const codigo = (codigoCrudo ?? "").trim().toUpperCase();
    const nrc = (nrcCrudo ?? "").trim();
    if (sobrante.length > 0 || !PATRON_CODIGO_CURSO.test(codigo) || !PATRON_NRC.test(nrc) || Number(nrc) === 0) {
      errores.push(`"${par}" no es un par curso:NRC válido.`);
      continue;
    }
    if (codigo in cursos) {
      errores.push(`El curso ${codigo} aparece más de una vez; se usó el primer NRC.`);
      continue;
    }
    cursos[codigo] = Number(nrc);
  }

  if (Object.keys(cursos).length === 0) {
    if (pares.length === 0) errores.push("El enlace no incluye ningún curso.");
    return { plan: null, errores };
  }
  return { plan: { periodo, cursos }, errores };
}

/*
  Construye el enlace absoluto para compartir un plan.

  @param origen Origen del sitio, por ejemplo window.location.origin
*/
export function crearEnlacePlan(origen: string, plan: { periodo?: string | null; cursos: { [codigoCurso: string]: number | string } }) {
  return `${origen}${RUTA_VER}?${codificarPlan(plan)}`;
}

export type PlanGuardado = {
  periodo: string | null;
  cursos: { [codigoCurso: string]: number };
};

function esObjeto(valor: unknown): valor is { [clave: string]: unknown } {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/*
  Lee un plan del localStorage. Acepta el formato actual { periodo, cursos } y el anterior,
  que era solo { codigoCurso: nrc } (sin período).

  @returns El plan normalizado, o null si no tiene ningún curso válido
*/
export function normalizarPlanGuardado(valor: unknown): PlanGuardado | null {
  if (!esObjeto(valor)) return null;
  const formatoActual = esObjeto(valor.cursos);
  const cursosCrudos = (formatoActual ? valor.cursos : valor) as { [codigoCurso: string]: number | string };
  const cursos = normalizarCursos(cursosCrudos);
  if (Object.keys(cursos).length === 0) return null;
  const periodo = formatoActual && typeof valor.periodo === "string" && PATRON_PERIODO.test(valor.periodo) ? valor.periodo : null;
  return { periodo, cursos };
}

/*
  Normaliza todos los planes guardados, descartando los que no tienen cursos válidos
*/
export function normalizarPlanesGuardados(datos: unknown) {
  const planes: { [planId: string]: PlanGuardado } = {};
  if (!esObjeto(datos)) return planes;
  Object.entries(datos).forEach(([planId, valor]) => {
    const plan = normalizarPlanGuardado(valor);
    if (plan) planes[planId] = plan;
  });
  return planes;
}

/*
  Busca entre los planes guardados uno con los mismos cursos y NRC, sin importar el orden.
  Si ambos tienen período y es distinto, no son el mismo plan.
  Sirve para saber si un enlace abre un plan propio o uno compartido por otra persona.

  @returns El id del plan guardado, o null si ninguno coincide
*/
export function buscarPlanGuardadoIgual(
  planesGuardados: { [planId: string]: PlanGuardado },
  plan: { periodo?: string | null; cursos: { [codigoCurso: string]: number | string } },
) {
  const buscado = normalizarCursos(plan.cursos);
  const codigos = Object.keys(buscado);
  for (const [planId, guardado] of Object.entries(planesGuardados)) {
    if (plan.periodo && guardado.periodo && plan.periodo !== guardado.periodo) continue;
    if (
      Object.keys(guardado.cursos).length === codigos.length &&
      codigos.every((codigo) => guardado.cursos[codigo] === buscado[codigo])
    ) {
      return planId;
    }
  }
  return null;
}
