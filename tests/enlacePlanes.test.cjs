const assert = require("node:assert/strict");
const { describe, it } = require("node:test");
const {
  codificarPlan,
  crearEnlacePlan,
  decodificarPlan,
  MAXIMO_CURSOS_POR_PLAN,
} = require("../.test-dist/enlacePlanes.js");

describe("enlace de planes", () => {
  it("codifica un plan en un enlace corto y legible", () => {
    const busqueda = codificarPlan({
      periodo: "202620",
      cursos: { MATE1214: 68925, isis1105: "73493" },
    });
    assert.equal(busqueda, "periodo=202620&plan=ISIS1105:73493,MATE1214:68925");
    assert.equal(
      crearEnlacePlan("https://open-source-uniandes.github.io", { cursos: { ISIS1105: 73493 } }),
      "https://open-source-uniandes.github.io/Mi-Horario-Uniandes/ver?plan=ISIS1105:73493",
    );
  });

  it("decodifica lo que codifica", () => {
    const plan = { periodo: "202710", cursos: { ISIS1105: 73493, MATE1214: 68925 } };
    assert.deepEqual(decodificarPlan(codificarPlan(plan)), { plan, errores: [] });
  });

  it("acepta los separadores codificados por el navegador", () => {
    const { plan, errores } = decodificarPlan("?plan=ISIS1105%3A73493%2CMATE1214%3A68925");
    assert.deepEqual(errores, []);
    assert.deepEqual(plan, { periodo: null, cursos: { ISIS1105: 73493, MATE1214: 68925 } });
  });

  it("ignora pares inválidos y explica por qué", () => {
    const { plan, errores } = decodificarPlan(
      "periodo=2026&plan=ISIS1105:73493,MATE1214:abc,<script>:1,ISIS1105:11111,FISI1018",
    );
    assert.deepEqual(plan, { periodo: null, cursos: { ISIS1105: 73493 } });
    assert.equal(errores.length, 5);
    assert.match(errores[0], /período/);
    assert.match(errores.join(" "), /aparece más de una vez/);
  });

  it("retorna plan nulo si la URL no trae un plan usable", () => {
    assert.deepEqual(decodificarPlan(""), { plan: null, errores: [] });
    assert.equal(decodificarPlan("plan=").plan, null);
    assert.match(decodificarPlan("plan=").errores[0], /ningún curso/);
    assert.equal(decodificarPlan("plan=hola,123").plan, null);
  });

  it("limita la cantidad de cursos de un enlace", () => {
    const pares = Array.from({ length: MAXIMO_CURSOS_POR_PLAN + 3 }, (_, i) => `CURS${1000 + i}:${i + 1}`);
    const { plan, errores } = decodificarPlan(`plan=${pares.join(",")}`);
    assert.equal(Object.keys(plan.cursos).length, MAXIMO_CURSOS_POR_PLAN);
    assert.equal(errores.length, 1);
  });
});

describe("buscarPlanGuardadoIgual", () => {
  const { buscarPlanGuardadoIgual } = require("../.test-dist/enlacePlanes.js");
  const guardados = {
    1: { MATE1214: 68925 },
    3: { ISIS4220: "86339", isis4232: 86703 },
  };

  it("reconoce un plan propio aunque cambien el orden, las mayúsculas o el tipo del NRC", () => {
    assert.equal(buscarPlanGuardadoIgual(guardados, { ISIS4232: "86703", ISIS4220: 86339 }), "3");
  });

  it("trata como compartido un plan con otros NRC o con cursos de más o de menos", () => {
    assert.equal(buscarPlanGuardadoIgual(guardados, { ISIS4220: 86339, ISIS4232: 11111 }), null);
    assert.equal(buscarPlanGuardadoIgual(guardados, { ISIS4220: 86339 }), null);
    assert.equal(buscarPlanGuardadoIgual(guardados, { MATE1214: 68925, ISIS4220: 86339 }), null);
    assert.equal(buscarPlanGuardadoIgual({}, { MATE1214: 68925 }), null);
  });
});
