/*
  Búsqueda de combinaciones de secciones sin choques, con un máximo de resultados.

  Antes se construía el producto cartesiano completo (todas las combinaciones, incluidas las que
  chocan) y después se filtraba. Con 7 cursos de 15 secciones eso son 15^7 ≈ 170 millones de
  arreglos, y el navegador se quedaba sin memoria. Aquí se recorre el mismo espacio con
  backtracking: se descarta una rama en cuanto dos secciones chocan y se para al llegar al límite.
*/

/*
  Máximo de horarios generados. Medido con 7 cursos de 15 secciones (Node, portátil de escritorio):

    límite    generar    ordenar ("sin huecos")    memoria extra
    10.000     40 ms          0,21 s                 ~3 MB
    20.000     83 ms          0,43 s                 ~6 MB
    50.000    190 ms          1,1 s                 ~14 MB
   200.000    690 ms          4,7 s                 ~30 MB

  Sin el producto cartesiano completo la memoria deja de ser el problema; el costo está en ordenar,
  porque cada criterio recalcula su puntaje en cada comparación (n·log2 n). Con 10.000 horarios, un
  celular de gama media (~4 veces más lento) y dos criterios toma ~2 s, que es lo máximo razonable.
  Además, los horarios se recorren uno por uno: nadie revisa 10.000.
*/
export const LIMITE_HORARIOS = 10000;

/*
  Si la búsqueda completa revisa más de este múltiplo del límite en combinaciones descartadas
  (por ejemplo, por complementarias inválidas), se pasa al muestreo para no congelar la página.
*/
const MAXIMO_REVISIONES_POR_HORARIO = 20;

type Bloque = { dias: string[]; horaInicio: number | string; horaFin: number | string };

export type SeccionGenerable = {
  duracion: string;
  horarios: Bloque[];
  curso: { curso: string };
};

type Franja = { dia: string; inicio: number; fin: number };

/*
  Convierte los bloques de una sección en franjas por día y ciclo, igual que horarioEsValido:
  el sufijo 1 es el ciclo 8A, el 2 el ciclo 8B, y las secciones de 16 semanas ocupan ambos.
*/
function franjasDeSeccion(seccion: SeccionGenerable): Franja[] {
  const franjas: Franja[] = [];
  for (const bloque of seccion.horarios) {
    for (const dia of bloque.dias) {
      const inicio = Number(bloque.horaInicio);
      const fin = Number(bloque.horaFin);
      if (seccion.duracion === "8A" || seccion.duracion === "16") franjas.push({ dia: dia + "1", inicio, fin });
      if (seccion.duracion === "8B" || seccion.duracion === "16") franjas.push({ dia: dia + "2", inicio, fin });
    }
  }
  return franjas;
}

/*
  Franjas de los bloques del usuario; ocupan ambos ciclos
*/
export function franjasDeBloquesUsuario(bloques: Bloque[]): Franja[] {
  return franjasDeSeccion({ duracion: "16", horarios: bloques, curso: { curso: "" } });
}

function franjasChocan(a: Franja[], b: Franja[]) {
  for (const x of a) {
    for (const y of b) {
      if (x.dia === y.dia && x.inicio < y.fin && y.inicio < x.fin) return true;
    }
  }
  return false;
}

/*
  Las secciones complementarias (código de curso de más de 4 caracteres, como 1105L) pueden
  eliminarse después si su magistral es numérica (eliminarComplementariaSiNoSonNecesarias).
  Por eso sus choques no se usan para podar: se revisan al final con la validación completa.
*/
function puedeEliminarseDespues(seccion: SeccionGenerable) {
  return seccion.curso.curso.length !== 4;
}

/*
  Crea un cursor que recorre las combinaciones (una sección por curso) en el mismo orden que el
  producto cartesiano, saltándose las ramas donde chocan secciones que no se pueden eliminar o un
  bloque del usuario. Cada llamada retorna la siguiente combinación, o null cuando no quedan más.
  Es un recorrido iterativo con pila (sin generadores, que el target del proyecto no soporta).

  @param seccionesPorCurso Las secciones candidatas de cada curso
  @param bloquesUsuario Franjas ocupadas por el usuario
  @param aleatorio Si se da, cada combinación sale de un camino aleatorio desde la raíz (muestreo)
*/
export function combinacionesSinChoques<S extends SeccionGenerable>(
  seccionesPorCurso: S[][],
  bloquesUsuario: Franja[] = [],
  aleatorio?: () => number,
): () => S[] | null {
  type Candidata = { seccion: S; franjas: Franja[]; fija: boolean };
  const candidatas: Candidata[][] = seccionesPorCurso.map((secciones) =>
    secciones
      .map((seccion) => ({ seccion, franjas: franjasDeSeccion(seccion), fija: !puedeEliminarseDespues(seccion) }))
      .filter(({ franjas, fija }) => !fija || !franjasChocan(franjas, bloquesUsuario)),
  );
  const totalCursos = candidatas.length;
  if (totalCursos === 0) {
    let entregada = false;
    return () => {
      if (entregada) return null;
      entregada = true;
      return [];
    };
  }

  const ordenarNivel = (nivel: number) => (aleatorio ? barajar(candidatas[nivel], aleatorio) : candidatas[nivel]);
  const orden: Candidata[][] = [ordenarNivel(0)];
  const posicion: number[] = [0];
  const elegidas: Candidata[] = [];
  let nivel = 0;
  let terminado = false;

  const chocaConElegidas = (candidata: Candidata) =>
    candidata.fija && elegidas.some((elegida) => elegida.fija && franjasChocan(candidata.franjas, elegida.franjas));

  return () => {
    while (!terminado) {
      if (posicion[nivel] >= orden[nivel].length) {
        // Se agotó el nivel: retroceder. Agotar la raíz significa que no quedan combinaciones
        // (en modo aleatorio, que no existe ninguna, porque cada vuelta empieza desde la raíz).
        if (nivel === 0) {
          terminado = true;
          break;
        }
        nivel--;
        elegidas.pop();
        continue;
      }
      const candidata = orden[nivel][posicion[nivel]++];
      if (chocaConElegidas(candidata)) continue;
      elegidas.push(candidata);
      if (nivel === totalCursos - 1) {
        const combinacion = elegidas.map(({ seccion }) => seccion);
        elegidas.pop();
        if (aleatorio) {
          // Volver a empezar desde la raíz con un orden nuevo
          elegidas.length = 0;
          nivel = 0;
          orden[0] = ordenarNivel(0);
          posicion[0] = 0;
        }
        return combinacion;
      }
      nivel++;
      orden[nivel] = ordenarNivel(nivel);
      posicion[nivel] = 0;
    }
    return null;
  };
}

function barajar<T>(elementos: T[], aleatorio: () => number) {
  const copia = [...elementos];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(aleatorio() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/*
  Generador pseudoaleatorio con semilla (mulberry32): las mismas materias dan los mismos horarios.
*/
export function crearAleatorio(semilla: number) {
  let estado = semilla >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type ResultadoGeneracion<S> = {
  combinaciones: S[][];
  // true si había más horarios posibles que el límite y se devolvió una muestra
  limiteAlcanzado: boolean;
};

/*
  Genera hasta `limite` combinaciones válidas y distintas.

  1. Búsqueda completa en orden. Si caben todas en el límite, el resultado es el mismo que antes.
  2. Si hay más, se descarta lo encontrado y se toma una muestra aleatoria (con semilla) de todo el
     espacio. Si no, todas compartirían la primera sección del primer curso, porque la búsqueda en
     orden agota esa rama antes de pasar a la siguiente.

  @param opciones Por cada combinación de cursos (grupos), las secciones candidatas de cada curso
  @param procesar Ajusta una combinación (por ejemplo, quita complementarias) y retorna null si no es válida
  @param claveDe Clave para descartar combinaciones repetidas
*/
export function generarCombinacionesLimitadas<S extends SeccionGenerable>(
  opciones: S[][][],
  procesar: (combinacion: S[]) => S[] | null,
  claveDe: (combinacion: S[]) => string,
  { bloquesUsuario = [], limite = LIMITE_HORARIOS, semilla = 1 }: { bloquesUsuario?: Franja[]; limite?: number; semilla?: number } = {},
): ResultadoGeneracion<S> {
  const maximoRevisiones = limite * MAXIMO_REVISIONES_POR_HORARIO;
  const vistos = new Set<string>();
  let combinaciones: S[][] = [];
  let revisadas = 0;
  let completa = true;

  const agregar = (combinacion: S[]) => {
    revisadas++;
    const procesada = procesar(combinacion);
    if (!procesada) return;
    const clave = claveDe(procesada);
    if (vistos.has(clave)) return;
    vistos.add(clave);
    combinaciones.push(procesada);
  };

  busqueda: for (const seccionesPorCurso of opciones) {
    const siguiente = combinacionesSinChoques(seccionesPorCurso, bloquesUsuario);
    for (let combinacion = siguiente(); combinacion !== null; combinacion = siguiente()) {
      agregar(combinacion);
      if (combinaciones.length > limite || revisadas > maximoRevisiones) {
        completa = false;
        break busqueda;
      }
    }
  }
  if (completa) return { combinaciones, limiteAlcanzado: false };

  vistos.clear();
  combinaciones = [];
  revisadas = 0;
  const aleatorio = crearAleatorio(semilla);
  let cursores = opciones.map((seccionesPorCurso) => combinacionesSinChoques(seccionesPorCurso, bloquesUsuario, aleatorio));
  // Se reparte el muestreo por turnos entre las combinaciones de cursos de los grupos
  while (cursores.length > 0 && combinaciones.length < limite && revisadas < maximoRevisiones) {
    cursores = cursores.filter((siguiente) => {
      if (combinaciones.length >= limite) return true;
      const combinacion = siguiente();
      if (combinacion === null) return false;
      agregar(combinacion);
      return true;
    });
  }
  return { combinaciones, limiteAlcanzado: true };
}
