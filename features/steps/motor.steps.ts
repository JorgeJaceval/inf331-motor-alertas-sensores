import assert from "node:assert/strict";
import { DataTable, Given, Then, When } from "@cucumber/cucumber";
import { MotorAlertas, type MotivoRechazo } from "../../src/index.ts";
import type { MotorWorld } from "../support/world.ts";

const MOTIVOS_VALIDOS = new Set<MotivoRechazo>([
  "SENSOR_NO_REGISTRADO",
  "INSTANTE_INVALIDO",
  "TEMPERATURA_INVALIDA",
  "ORDEN_TEMPORAL_INVALIDO"
]);

function parseBruto(token: string): unknown {
  if (token === "null") return null;
  if (token === "true") return true;
  if (token === "false") return false;
  if (token === "NaN") return Number.NaN;
  if (token === "Infinity") return Number.POSITIVE_INFINITY;
  if (token === "-Infinity") return Number.NEGATIVE_INFINITY;
  if (token.startsWith('"') && token.endsWith('"')) {
    return token.slice(1, -1);
  }
  return Number(token);
}

function obtenerMotorPorNombre(world: MotorWorld, nombre: string): MotorAlertas {
  if (nombre === "secundario") {
    assert.ok(world.motorSecundario, "El motor secundario no fue inicializado");
    return world.motorSecundario;
  }
  return world.motor;
}

Given("un sensor {string} registrado y en estado NORMAL", function (this: MotorWorld, sensorId: string) {
  this.motor = new MotorAlertas([sensorId]);
  assert.equal(this.motor.consultarEstado(sensorId).estado, "NORMAL");
});

Given(
  "que el sensor {string} abrió una alerta con estas lecturas:",
  function (this: MotorWorld, sensorId: string, tabla: DataTable) {
    this.motor = new MotorAlertas([sensorId]);
    for (const fila of tabla.hashes()) {
      this.ultimaLectura = this.motor.procesarLectura(
        sensorId,
        Number(fila.instante),
        Number(fila.temperatura)
      );
      assert.equal(this.ultimaLectura.aceptada, true);
    }
    assert.equal(this.motor.consultarEstado(sensorId).estado, "ALERTA");
  }
);

Given(
  "un motor inicializado con los sensores {string} y {string}",
  function (this: MotorWorld, s1: string, s2: string) {
    this.motor = new MotorAlertas([s1, s2]);
  }
);

Given(
  "un motor principal con el sensor {string} y un motor secundario con el sensor {string}",
  function (this: MotorWorld, s1: string, s2: string) {
    this.motor = new MotorAlertas([s1]);
    this.motorSecundario = new MotorAlertas([s2]);
  }
);

When("consulto el estado del sensor {string}", function (this: MotorWorld, sensorId: string) {
  this.motor.consultarEstado(sensorId);
});

When(
  "el sensor {string} procesa estas lecturas en el orden indicado:",
  function (this: MotorWorld, sensorId: string, tabla: DataTable) {
    for (const fila of tabla.hashes()) {
      this.ultimaLectura = this.motor.procesarLectura(
        sensorId,
        Number(fila.instante),
        Number(fila.temperatura)
      );
    }
  }
);

When(
  /^el sensor "([^"]+)" procesa una temperatura de (-?\d+(?:\.\d+)?) en el instante (-?\d+)$/,
  function (this: MotorWorld, sensorId: string, tempStr: string, instStr: string) {
    this.ultimaLectura = this.motor.procesarLectura(sensorId, Number(instStr), Number(tempStr));
  }
);

When(
  /^el sensor "([^"]+)" procesa el instante bruto (\S+) y la temperatura bruta (\S+)$/,
  function (this: MotorWorld, sensorId: string, instBruto: string, tempBruto: string) {
    this.ultimaLectura = this.motor.procesarLectura(
      sensorId,
      parseBruto(instBruto),
      parseBruto(tempBruto)
    );
  }
);

When(
  "el sensor {string} procesa la secuencia completa con el estado esperado:",
  function (this: MotorWorld, sensorId: string, tabla: DataTable) {
    for (const fila of tabla.hashes()) {
      const resultado = this.motor.procesarLectura(
        sensorId,
        Number(fila.instante),
        Number(fila.temperatura)
      );
      assert.equal(resultado.aceptada, true);
      const snapshot = this.motor.consultarEstado(sensorId);
      assert.equal(snapshot.estado, fila.estadoEsperado);
      if (fila.eventoEsperado === "ninguno") {
        assert.equal(resultado.eventos.length, 0);
      } else {
        assert.equal(resultado.eventos.length, 1);
        assert.equal(resultado.eventos[0].tipo, fila.eventoEsperado);
        assert.equal(resultado.eventos[0].sensorId, sensorId);
        assert.equal(resultado.eventos[0].instante, Number(fila.instante));
      }
      this.ultimaLectura = resultado;
    }
  }
);

When(
  "el motor principal procesa para {string} estas lecturas:",
  function (this: MotorWorld, sensorId: string, tabla: DataTable) {
    for (const fila of tabla.hashes()) {
      this.ultimaLectura = this.motor.procesarLectura(
        sensorId,
        Number(fila.instante),
        Number(fila.temperatura)
      );
    }
  }
);

When(
  /^el motor secundario procesa para "([^"]+)" una temperatura de (-?\d+(?:\.\d+)?) en el instante (-?\d+)$/,
  function (this: MotorWorld, sensorId: string, tempStr: string, instStr: string) {
    assert.ok(this.motorSecundario);
    this.ultimaLectura = this.motorSecundario.procesarLectura(
      sensorId,
      Number(instStr),
      Number(tempStr)
    );
  }
);

When(
  "consulto y manipulo externamente la copia de estado del sensor {string}",
  function (this: MotorWorld, sensorId: string) {
    const copia = this.motor.consultarEstado(sensorId);
    copia.eventos.push({
      sensorId,
      tipo: "ALERTA_CERRADA",
      instante: 999
    });
  }
);

Then(
  /^el sensor "([^"]+)" (?:permanece|queda) en estado (NORMAL|ALERTA)$/,
  function (this: MotorWorld, sensorId: string, estado: string) {
    assert.equal(this.motor.consultarEstado(sensorId).estado, estado);
  }
);

Then(
  /^en el motor (principal|secundario) el sensor "([^"]+)" (?:permanece|queda) en estado (NORMAL|ALERTA)$/,
  function (this: MotorWorld, cual: string, sensorId: string, estado: string) {
    const motor = obtenerMotorPorNombre(this, cual);
    assert.equal(motor.consultarEstado(sensorId).estado, estado);
  }
);

Then(
  /^el último instante aceptado del sensor "([^"]+)" es (ninguno|-?\d+)$/,
  function (this: MotorWorld, sensorId: string, valor: string) {
    const esperado = valor === "ninguno" ? null : Number(valor);
    assert.equal(this.motor.consultarEstado(sensorId).ultimoInstanteAceptado, esperado);
  }
);

Then(
  /^el sensor "([^"]+)" registra (\d+) eventos? acumulados?$/,
  function (this: MotorWorld, sensorId: string, cantidadStr: string) {
    assert.equal(this.motor.consultarEstado(sensorId).eventos.length, Number(cantidadStr));
  }
);

Then("la última lectura fue aceptada", function (this: MotorWorld) {
  assert.ok(this.ultimaLectura);
  assert.equal(this.ultimaLectura.aceptada, true);
  assert.equal(this.ultimaLectura.motivoRechazo, null);
});

Then("la última lectura fue rechazada por {string}", function (this: MotorWorld, motivo: string) {
  assert.ok(this.ultimaLectura);
  assert.equal(this.ultimaLectura.aceptada, false);
  assert.equal(this.ultimaLectura.motivoRechazo, motivo);
});

Then("la última lectura fue rechazada con un motivo válido", function (this: MotorWorld) {
  assert.ok(this.ultimaLectura);
  assert.equal(this.ultimaLectura.aceptada, false);
  assert.ok(this.ultimaLectura.motivoRechazo !== null);
  assert.ok(MOTIVOS_VALIDOS.has(this.ultimaLectura.motivoRechazo));
});

Then("la última lectura no emitió ningún evento", function (this: MotorWorld) {
  assert.ok(this.ultimaLectura);
  assert.equal(this.ultimaLectura.eventos.length, 0);
});

Then(
  /^la última lectura emitió exactamente el evento "([^"]+)" para "([^"]+)" en el instante (\d+)$/,
  function (this: MotorWorld, tipo: string, sensorId: string, instStr: string) {
    assert.ok(this.ultimaLectura);
    assert.deepEqual(this.ultimaLectura.eventos, [
      {
        sensorId,
        tipo,
        instante: Number(instStr)
      }
    ]);
  }
);

Then("no se ha emitido ningún evento para {string}", function (this: MotorWorld, sensorId: string) {
  assert.equal(this.motor.consultarEstado(sensorId).eventos.length, 0);
});

Then(
  "los eventos acumulados de {string} son exactamente:",
  function (this: MotorWorld, sensorId: string, tabla: DataTable) {
    const esperados = tabla.hashes().map((fila) => ({
      sensorId,
      tipo: fila.tipo,
      instante: Number(fila.instante)
    }));
    assert.deepEqual(this.motor.consultarEstado(sensorId).eventos, esperados);
  }
);
