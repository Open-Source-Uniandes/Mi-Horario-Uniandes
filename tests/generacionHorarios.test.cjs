const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const {
  combinacionesSinChoques,
  franjasDeBloquesUsuario,
  generarCombinacionesLimitadas,
} = require("../.test-dist/generacionHorarios.js");

function todas(siguiente) {
  const resultado = [];
  for (let c = siguiente(); c !== null; c = siguiente()) resultado.push(c);
  return resultado;
}

function seccion(id, dias, horaInicio, horaFin, { curso = "1000", duracion = "16" } = {}) {
  return { id, duracion, curso: { curso }, horarios: [{ dias: dias.split(""), horaInicio, horaFin }] };
}

const ids = (combinacion) => combinacion.map((s) => s.id).join(",");
const clave = (combinacion) => combinacion.map((s) => s.id).sort().join("-");

function chocan(a, b) {
  return a.horarios.some((x) => b.horarios.some((y) =>
    x.dias.some((d) => y.dias.includes(d)) && x.horaInicio < y.horaFin && y.horaInicio < x.horaFin));
}

// Producto cartesiano completo, como el algoritmo anterior, filtrado por choques
function productoCompleto(seccionesPorCurso) {
  return seccionesPorCurso
    .reduce((opciones, secciones) => opciones.flatMap((o) => secciones.map((s) => [...o, s])), [[]])
    .filter((c) => c.every((a, i) => c.slice(i + 1).every((b) => !chocan(a, b))));
}

function cursosAleatorios(nCursos, nSecciones, semilla = 7) {
  let estado = semilla;
  const rnd = () => (estado = (estado * 1103515245 + 12345) % 2147483648) / 2147483648;
  const dias = ["lj", "mi", "iv", "l", "j"];
  return Array.from({ length: nCursos }, (_, c) => Array.from({ length: nSecciones }, (_, k) => {
    const inicio = 600 + 90 * Math.floor(rnd() * 6);
    return seccion(`${c}-${k}`, dias[Math.floor(rnd() * dias.length)], inicio, inicio + 80);
  }));
}

describe("combinacionesSinChoques", () => {
  it("da las mismas combinaciones y en el mismo orden que el producto cartesiano filtrado", () => {
    const cursos = cursosAleatorios(4, 5);
    assert.deepEqual(todas(combinacionesSinChoques(cursos)).map(ids), productoCompleto(cursos).map(ids));
  });

  it("no poda por choques de complementarias, que se pueden eliminar después", () => {
    const magistral = seccion("magistral", "l", 800, 920, { curso: "1105" });
    const complementaria = seccion("lab", "l", 900, 1000, { curso: "1105L" });
    assert.deepEqual(todas(combinacionesSinChoques([[magistral], [complementaria]])).map(ids), ["magistral,lab"]);
  });

  it("separa los ciclos 8A y 8B y descarta secciones que chocan con bloques del usuario", () => {
    const a = seccion("8A", "l", 800, 920, { duracion: "8A" });
    const b = seccion("8B", "l", 800, 920, { duracion: "8B" });
    assert.deepEqual(todas(combinacionesSinChoques([[a], [b]])).map(ids), ["8A,8B"]);

    const bloques = franjasDeBloquesUsuario([{ dias: ["l"], horaInicio: "0900", horaFin: "1000" }]);
    assert.deepEqual(todas(combinacionesSinChoques([[a, seccion("tarde", "l", 1400, 1520)]], bloques)).map(ids), ["tarde"]);
  });
});

describe("generarCombinacionesLimitadas", () => {
  const procesarTodo = (c) => c;

  it("devuelve todas las combinaciones si caben en el límite", () => {
    const cursos = cursosAleatorios(4, 5);
    const esperado = productoCompleto(cursos).map(ids);
    const { combinaciones, limiteAlcanzado } = generarCombinacionesLimitadas([cursos], procesarTodo, clave, { limite: esperado.length });
    assert.equal(limiteAlcanzado, false);
    assert.deepEqual(combinaciones.map(ids), esperado);
  });

  it("descarta las inválidas y las repetidas", () => {
    const cursos = [[seccion("a", "l", 800, 900), seccion("b", "m", 800, 900)], [seccion("c", "i", 800, 900)]];
    const { combinaciones } = generarCombinacionesLimitadas(
      [cursos, cursos],
      (c) => (c[0].id === "b" ? null : c),
      clave,
    );
    assert.deepEqual(combinaciones.map(ids), ["a,c"]);
  });

  it("con más horarios que el límite toma una muestra variada, determinista y sin repetidos", () => {
    const cursos = cursosAleatorios(7, 15);
    const opciones = { limite: 2000 };
    const primera = generarCombinacionesLimitadas([cursos], procesarTodo, clave, opciones);
    const segunda = generarCombinacionesLimitadas([cursos], procesarTodo, clave, opciones);

    assert.equal(primera.limiteAlcanzado, true);
    assert.equal(primera.combinaciones.length, 2000);
    assert.equal(new Set(primera.combinaciones.map(clave)).size, 2000);
    assert.deepEqual(primera.combinaciones.map(ids), segunda.combinaciones.map(ids));
    primera.combinaciones.forEach((c) => c.forEach((a, i) => c.slice(i + 1).forEach((b) => assert.ok(!chocan(a, b)))));
    // La búsqueda en orden usaría siempre la primera sección del primer curso
    const seccionesPrimerCurso = new Set(primera.combinaciones.map((c) => c[0].id));
    assert.ok(seccionesPrimerCurso.size > 5, `solo ${seccionesPrimerCurso.size} secciones del primer curso`);
  });

  it("termina rápido aunque el espacio completo tenga millones de combinaciones", () => {
    const inicio = performance.now();
    const { combinaciones } = generarCombinacionesLimitadas([cursosAleatorios(8, 20, 3)], procesarTodo, clave);
    assert.equal(combinaciones.length, 10000);
    assert.ok(performance.now() - inicio < 5000);
  });

  it("devuelve una lista vacía si ninguna combinación es posible", () => {
    const cursos = [[seccion("a", "l", 800, 900)], [seccion("b", "l", 830, 930)]];
    assert.deepEqual(generarCombinacionesLimitadas([cursos], procesarTodo, clave), { combinaciones: [], limiteAlcanzado: false });
  });
});
