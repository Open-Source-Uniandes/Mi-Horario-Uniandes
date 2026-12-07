import Curso from '@/models/Curso';
import Seccion from '@/models/Seccion';
import Profesor from '@/models/Profesor';
import BloqueTiempo from '@/models/BloqueTiempo';
import { HorarioAPI, ProfesorAPI, SeccionAPI } from '@/types/ofertaDeCursosAPI'
import { obtenerCursosGuardados, type CursosGuardados } from './almacenamiento/almacenamientoCursos';
import Horario from '@/models/Horario';
import type { PlanCompartido } from './enlacePlanes';

const API = 'https://ofertadecursos.uniandes.edu.co/api/courses';
const API_POR_CURSO = (codigoCurso: string) => API + '?term=&ptrm=&prefix=&attr=&nameInput=' + codigoCurso.toUpperCase();
const API_POR_ATRIBUTO = (atributo: string) => API + '?term=&ptrm=&prefix=&attr=&nameInput=&campus=&attrs=' + atributo.toUpperCase() + '&timeStart=&offset=0&limit=25';
const API_POR_ATRIBUTO_Y_PROGRAMA = (atributo: string, programa: string) => API + '?term=&ptrm=&prefix=' + programa.toUpperCase() + '&attr=&nameInput=&campus=&attrs=' + atributo.toUpperCase() + '&timeStart=&offset=0&limit=25';
const API_POR_CURSO_Y_PERIODO = (codigoCurso: string, periodo: string = '') => {
  const parametros = new URLSearchParams({
    term: periodo,
    ptrm: '',
    prefix: '',
    attr: '',
    nameInput: codigoCurso.trim().toUpperCase(),
  });
  return `${API}?${parametros.toString()}`;
};

function listaDeBloquesEsIdentica(a: string[], b: string[]) {
  const sortedA = [...a].sort();
  const sortedB = [...b].sort();
  return sortedA.every((valor, index) => valor === sortedB[index]);
}

/*
  Función que carga los horarios de una sección

  @param seccion La sección a la que se le cargarán los horarios
  @param horarios Los horarios a cargar
*/
function cargarHorariosSeccion(seccion: Seccion, horarios: HorarioAPI[]) {
  for (let horario of horarios) {
      let diasDondeAplica: string[] = [];
      for (let dia of "lmijvs") {
          if (horario[dia as keyof HorarioAPI]) {
              diasDondeAplica.push(dia);
          }
      }
      const nuevoBloque = new BloqueTiempo(0, horario.classroom, seccion.titulo, diasDondeAplica, horario.time_ini, horario.time_fin);
      const existe = seccion.horarios.some(bloque => 
          bloque.horaInicio === nuevoBloque.horaInicio &&
          bloque.horaFin === nuevoBloque.horaFin &&
          listaDeBloquesEsIdentica(bloque.dias, nuevoBloque.dias)
      );
      if (!existe) {
          seccion.horarios.push(nuevoBloque);
      }
  }
}

/*
  Función que carga los profesores de una sección

  @param seccion La sección a la que se le cargarán los profesores
  @param profesores Los profesores a cargar
*/
function cargarProfesoresSeccion(seccion: Seccion, profesores: ProfesorAPI[]) {
  if (profesores.length === 0) {
    seccion.profesores.push(new Profesor("NO DEFINIDO"));
  }
  for (let profesor of profesores) {
    const nombreProfesor = profesor.name || "NO DEFINIDO";
    seccion.profesores.push(new Profesor(nombreProfesor));
  }
}

/*
  Función que obtiene la duración de una sección (8A, 8B, Completo, etc)

  @param seccion La sección de la que se obtendrá la duración
*/
function obtenerDuracionSeccion(seccion: SeccionAPI) {
  let duracion: string = "16";
  if (seccion.ptrm === "8A" || seccion.ptrm === "8B") {
    duracion = seccion.ptrm;
  }
  return duracion;
}

/*
  Función que crea una sección de un curso

  @param curso El curso al que pertenece la sección
  @param informacionSeccion La información de la sección
*/
function crearSeccionDeCurso(curso: Curso, informacionSeccion: SeccionAPI) {
  // La API envía el NRC como texto ("86339"); el modelo lo maneja como número
  let seccion = new Seccion(Number(informacionSeccion.nrc), informacionSeccion.section, informacionSeccion.title, informacionSeccion.maxenrol, informacionSeccion.enrolled, informacionSeccion.campus, new Date(informacionSeccion.schedules[0]?.date_ini), new Date(informacionSeccion.schedules[0]?.date_fin), curso, obtenerDuracionSeccion(informacionSeccion), informacionSeccion.term, informacionSeccion.ptrm);
  cargarProfesoresSeccion(seccion, informacionSeccion.instructors);
  cargarHorariosSeccion(seccion, informacionSeccion.schedules);
  return seccion;
}

/*
  Función que crea los cursos a partir de una petición a la API de la universidad

  @param ruta La ruta a la que se le hará la petición
*/
export async function crearCursosAPartirDePeticion(ruta: string){
  const respuesta = await fetch(ruta);
  const data = await respuesta.json();
  const cursosEncontrados: { [codigoCurso: string]: Curso } = {};

  data.map((informacionSeccion: SeccionAPI) => {
    let codigoCurso = informacionSeccion.class + informacionSeccion.course;
    if (!(codigoCurso in cursosEncontrados)) {
      cursosEncontrados[codigoCurso] = new Curso(informacionSeccion.class, informacionSeccion.course, informacionSeccion.credits, informacionSeccion.attr.map( atributo => atributo["code"]), informacionSeccion.title);
    }
    let seccion = crearSeccionDeCurso(cursosEncontrados[codigoCurso], informacionSeccion);
    cursosEncontrados[codigoCurso].secciones.push(seccion);
  });
  return cursosEncontrados;
}

/*
  Función que busca un curso en la API de la universidad

  @param nombreCursoABuscar El nombre del curso a buscar
  @param periodo El período del curso a buscar
*/
export async function buscarCurso(nombreCursoABuscar: string, periodo: string = '') {
  const cursos = await crearCursosAPartirDePeticion(API_POR_CURSO_Y_PERIODO(nombreCursoABuscar.trim(), periodo));
  if (!periodo) return cursos;

  Object.keys(cursos).forEach((codigo) => {
    cursos[codigo].secciones = cursos[codigo].secciones.filter((seccion) => seccion.periodo === periodo);
    if (cursos[codigo].secciones.length === 0) delete cursos[codigo];
  });
  return cursos;
}

export const atributosEspeciales: string[] = ["EPSI", "INGL", "ECUR", "BLEND", "SEMP", "VIRT"];

export const programasEspeciales: string[] = ["CBCC", "CBUH", "CBUT", "DEPO"]


/*
  Función que obtiene las secciones de un atributo y programa

  @param atributo El atributo a buscar
*/
export async function obtenerSeccionesPorAtributoYPrograma(atributo: string, programa: string) {
  const seccionesAPI: SeccionAPI[] = await fetch(API_POR_ATRIBUTO_Y_PROGRAMA(atributo, programa)).then(response => response.json());
  const secciones = seccionesAPI.map(seccionAPI => crearSeccionDeCurso(new Curso(seccionAPI.class, seccionAPI.course, seccionAPI.credits, seccionAPI.attr.map( atributo => atributo["code"]), seccionAPI.title), seccionAPI));
  return secciones;
}

/*
  Función que obtiene la información de los cursos guardados por el usuario

  @returns Los cursos guardados por el usuario
*/
async function obtenerCursosAPartirDeSecciones(cursosGuardados: CursosGuardados) {
  const promesasCursosActualizados = Object.entries(cursosGuardados).map(([nombreCurso, curso]) => buscarCurso(nombreCurso, curso.periodo));
  const cursosActualizados = await Promise.all(promesasCursosActualizados);
  let cursosPorNombre: {[codigoCurso: string]: Curso} = {};
  cursosActualizados.forEach(cursoActualizado => {
    Object.keys(cursoActualizado).forEach(codigoCurso => {
      if (!(codigoCurso in cursosPorNombre) && (codigoCurso in cursosGuardados)) {
        cursosPorNombre[codigoCurso] = cursoActualizado[codigoCurso];
      }
    });
  });
  const cursos = Object.values(cursosPorNombre);
  cursos.forEach(curso => {
    const cursoId = curso.programa + curso.curso;
    const idsGuardados = cursosGuardados[cursoId]?.secciones || [];
    curso.secciones = curso.secciones.filter(seccion => {
      return idsGuardados.includes(seccion.idUnico);
    });
  });
  return cursos;
}


/*
  Función que obtiene la información de los cursos guardados por el usuario

  @returns Los cursos guardados por el usuario
*/
export async function obtenerDatosCursosGuardados() {
  return obtenerCursosAPartirDeSecciones(obtenerCursosGuardados());
}

export type ResultadoPlanCompartido = {
  horario: Horario;
  // Mensajes para los pares curso:NRC que no se pudieron cargar
  noEncontrados: string[];
};

/*
  Carga las secciones de un plan (codigoCurso → NRC) desde la API de oferta.
  Nunca lanza errores: los cursos que no se encuentran o no se pueden consultar se reportan en noEncontrados.

  @param plan El plan a cargar; si trae período, solo se aceptan secciones de ese período
*/
export async function obtenerHorarioDePlanCompartido(plan: PlanCompartido): Promise<ResultadoPlanCompartido> {
  const resultados = await Promise.all(Object.entries(plan.cursos).map(async ([codigoCurso, nrc]) => {
    try {
      const cursos = await buscarCurso(codigoCurso, plan.periodo ?? '');
      const curso = cursos[codigoCurso];
      const candidatas = (curso?.secciones ?? []).filter(seccion => Number(seccion.nrc) === nrc);
      if (candidatas.length === 0) {
        const enPeriodo = plan.periodo ? ` en el período ${plan.periodo}` : '';
        return { error: `No encontramos el NRC ${nrc} de ${codigoCurso}${enPeriodo}.` };
      }
      // Sin período, el mismo NRC puede repetirse en varios períodos: se usa el más reciente
      candidatas.sort((a, b) => b.periodo.localeCompare(a.periodo));
      return { seccion: candidatas[0] };
    } catch {
      return { error: `No pudimos consultar ${codigoCurso} en la oferta de cursos. Intenta de nuevo más tarde.` };
    }
  }));
  const secciones: Seccion[] = [];
  const noEncontrados: string[] = [];
  resultados.forEach(resultado => {
    if (resultado.seccion) secciones.push(resultado.seccion);
    if (resultado.error) noEncontrados.push(resultado.error);
  });
  return { horario: new Horario(1, secciones), noEncontrados };
}
