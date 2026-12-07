import AlgoritmoCreacionHorarios, { ResultadoCreacionHorarios } from "./AlgoritmoCreacionHorarios";
import Horario from "../Horario";
import Seccion from "../Seccion";
import Curso from "../Curso";
import BloqueTiempo from "../BloqueTiempo";
import {eliminarComplementariaSiNoSonNecesarias, horarioEsValido} from "@/services/operacionesSobreHorario";
import { generarCombinacionesDeCursos } from "@/services/operacionesGrupos";
import { obtenerBloquesGuardados } from "@/services/almacenamiento/almacenamientoBloques";
import { franjasDeBloquesUsuario, generarCombinacionesLimitadas, LIMITE_HORARIOS } from "@/services/generacionHorarios";

/*
  Recorre las combinaciones de una sección por curso (el producto cartesiano), pero sin construirlas
  todas en memoria: descarta las que chocan mientras busca y genera como máximo LIMITE_HORARIOS.
*/
export default class AlgoritmoProductoCartesiano implements AlgoritmoCreacionHorarios {
  constructor(private readonly limite: number = LIMITE_HORARIOS) {}

  crearHorarios(cursos: Curso[], grupos: string[][] = []): ResultadoCreacionHorarios {
    const bloquesGuardados: { [titulo: string]: BloqueTiempo[] } = obtenerBloquesGuardados();
    const combinacionesDeCursos = generarCombinacionesDeCursos(cursos, grupos);
    const { combinaciones, limiteAlcanzado } = generarCombinacionesLimitadas<Seccion>(
      combinacionesDeCursos.map((combinacion) => combinacion.map((curso) => curso.secciones)),
      (combinacion) => {
        const secciones = eliminarComplementariaSiNoSonNecesarias(combinacion);
        return horarioEsValido(new Horario(0, secciones), bloquesGuardados) ? secciones : null;
      },
      (combinacion) => combinacion.map((seccion) => seccion.idUnico).sort().join("-"),
      {
        bloquesUsuario: franjasDeBloquesUsuario(Object.values(bloquesGuardados).flat()),
        limite: this.limite,
      },
    );
    return {
      horarios: combinaciones.map((secciones, i) => new Horario(i, secciones)),
      limiteAlcanzado,
    };
  }
}
