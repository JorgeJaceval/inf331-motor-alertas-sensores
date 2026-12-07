import { describe, expect, it } from "vitest";
import { MotorAlertas } from "../src/index.ts";

describe("MotorAlertas (bateria inicial)", () => {
  it("inicia cada sensor en estado NORMAL sin lecturas ni eventos", () => {
    const motor = new MotorAlertas(["S1", "S2"]);
    expect(motor.consultarEstado("S1")).toEqual({
      sensorId: "S1",
      estado: "NORMAL",
      ultimoInstanteAceptado: null,
      eventos: []
    });
  });

  it("abre una alerta tras tres lecturas >= 80 y la cierra tras dos <= 75", () => {
    const motor = new MotorAlertas(["S1"]);
    expect(motor.procesarLectura("S1", 1, 80).eventos).toEqual([]);
    expect(motor.procesarLectura("S1", 2, 81).eventos).toEqual([]);
    const apertura = motor.procesarLectura("S1", 3, 82);
    expect(apertura.aceptada).toBe(true);
    expect(apertura.eventos).toEqual([
      { sensorId: "S1", tipo: "ALERTA_ABIERTA", instante: 3 }
    ]);
    expect(motor.consultarEstado("S1").estado).toBe("ALERTA");

    expect(motor.procesarLectura("S1", 4, 75).eventos).toEqual([]);
    const cierre = motor.procesarLectura("S1", 5, 74);
    expect(cierre.eventos).toEqual([
      { sensorId: "S1", tipo: "ALERTA_CERRADA", instante: 5 }
    ]);
    expect(motor.consultarEstado("S1").estado).toBe("NORMAL");
  });

  it("rechaza sensor desconocido, instante invalido, temperatura invalida y orden temporal", () => {
    const motor = new MotorAlertas(["S1"]);
    expect(motor.procesarLectura("S9", 1, 80).motivoRechazo).toBe("SENSOR_NO_REGISTRADO");
    expect(motor.procesarLectura("S1", -1, 20).motivoRechazo).toBe("INSTANTE_INVALIDO");
    expect(motor.procesarLectura("S1", 1, 151).motivoRechazo).toBe("TEMPERATURA_INVALIDA");

    expect(motor.procesarLectura("S1", 5, 80).aceptada).toBe(true);
    expect(motor.procesarLectura("S1", 5, 80).motivoRechazo).toBe("ORDEN_TEMPORAL_INVALIDO");
  });

  it("lanza error al consultar un sensor no registrado", () => {
    const motor = new MotorAlertas(["S1"]);
    expect(() => motor.consultarEstado("S9")).toThrow();
  });
});
