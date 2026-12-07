import Horario from "../Horario";
import Curso from "../Curso";

export type ResultadoCreacionHorarios = {
    horarios: Horario[];
    // true si había más horarios posibles que el límite y solo se generó una muestra
    limiteAlcanzado: boolean;
};

export default interface AlgoritmoCreacionHorarios {
    crearHorarios(cursos: Curso[], grupos?: string[][]) : ResultadoCreacionHorarios;
}
