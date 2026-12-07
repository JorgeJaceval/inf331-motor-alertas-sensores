import { describe, expect, it } from "vitest";
import { MotorAlertas } from "../src/index.ts";

describe("MotorAlertas", () => {
  it("inicia cada sensor en estado NORMAL sin lecturas ni eventos aunque se repita en el registro", () => {
    const motor = new MotorAlertas(["S1", "S1", "S2"]);
    expect(motor.consultarEstado("S1")).toEqual({
      sensorId: "S1",
      estado: "NORMAL",
      ultimoInstanteAceptado: null,
      eventos: []
    });
    expect(motor.consultarEstado("S2").estado).toBe("NORMAL");
    expect(() => motor.consultarEstado("S3")).toThrow("Sensor no registrado: S3");
  });

  it("abre una alerta exactamente con tres lecturas >= 80 y no duplica aperturas", () => {
    const motor = new MotorAlertas(["S1"]);
    expect(motor.procesarLectura("S1", 0, 80)).toEqual({
      aceptada: true,
      motivoRechazo: null,
      eventos: []
    });
    expect(motor.procesarLectura("S1", 10, 80).eventos).toEqual([]);
    expect(motor.consultarEstado("S1").estado).toBe("NORMAL");

    expect(motor.procesarLectura("S1", 20, 80)).toEqual({
      aceptada: true,
      motivoRechazo: null,
      eventos: [{ sensorId: "S1", tipo: "ALERTA_ABIERTA", instante: 20 }]
    });
    expect(motor.consultarEstado("S1").estado).toBe("ALERTA");

    expect(motor.procesarLectura("S1", 21, 150)).toEqual({
      aceptada: true,
      motivoRechazo: null,
      eventos: []
    });
    expect(motor.consultarEstado("S1").eventos).toHaveLength(1);
  });

  it("reinicia la racha de activacion si llega una lectura menor a 80", () => {
    const motor = new MotorAlertas(["S1"]);
    motor.procesarLectura("S1", 1, 80);
    motor.procesarLectura("S1", 2, 85);
    expect(motor.procesarLectura("S1", 3, 79.9).aceptada).toBe(true);
    expect(motor.consultarEstado("S1").estado).toBe("NORMAL");

    motor.procesarLectura("S1", 4, 80);
    motor.procesarLectura("S1", 5, 81);
    expect(motor.consultarEstado("S1").estado).toBe("NORMAL");

    const apertura = motor.procesarLectura("S1", 6, 80);
    expect(apertura.eventos).toEqual([
      { sensorId: "S1", tipo: "ALERTA_ABIERTA", instante: 6 }
    ]);
  });

  it("cierra la alerta con dos lecturas <= 75 y reinicia la recuperacion con una > 75", () => {
    const motor = new MotorAlertas(["S1"]);
    motor.procesarLectura("S1", 1, 80);
    motor.procesarLectura("S1", 2, 81);
    motor.procesarLectura("S1", 3, 82);

    expect(motor.procesarLectura("S1", 4, 75).eventos).toEqual([]);
    expect(motor.consultarEstado("S1").estado).toBe("ALERTA");

    expect(motor.procesarLectura("S1", 5, 75.1).aceptada).toBe(true);
    expect(motor.consultarEstado("S1").estado).toBe("ALERTA");

    expect(motor.procesarLectura("S1", 6, 75).eventos).toEqual([]);
    expect(motor.consultarEstado("S1").estado).toBe("ALERTA");

    const cierre = motor.procesarLectura("S1", 7, 75);
    expect(cierre.eventos).toEqual([
      { sensorId: "S1", tipo: "ALERTA_CERRADA", instante: 7 }
    ]);
    expect(motor.consultarEstado("S1").estado).toBe("NORMAL");
  });

  it("mantiene el estado actual en la zona intermedia (75, 80)", () => {
    const motor = new MotorAlertas(["S1"]);
    motor.procesarLectura("S1", 1, 76);
    motor.procesarLectura("S1", 2, 79.5);
    expect(motor.consultarEstado("S1").estado).toBe("NORMAL");

    motor.procesarLectura("S1", 3, 80);
    motor.procesarLectura("S1", 4, 80);
    motor.procesarLectura("S1", 5, 80);
    expect(motor.consultarEstado("S1").estado).toBe("ALERTA");

    motor.procesarLectura("S1", 6, 79);
    motor.procesarLectura("S1", 7, 76);
    expect(motor.consultarEstado("S1").estado).toBe("ALERTA");
  });

  it("acepta los limites exactos de temperatura -40 y 150 y rechaza fuera de rango", () => {
    const motor = new MotorAlertas(["S1"]);
    expect(motor.procesarLectura("S1", 1, -40)).toEqual({
      aceptada: true,
      motivoRechazo: null,
      eventos: []
    });
    expect(motor.procesarLectura("S1", 2, 150)).toEqual({
      aceptada: true,
      motivoRechazo: null,
      eventos: []
    });
    expect(motor.consultarEstado("S1").ultimoInstanteAceptado).toBe(2);

    for (const invalida of [-40.001, 150.001, Number.NaN, Infinity, -Infinity, "80", true, false, null, undefined]) {
      const res = motor.procesarLectura("S1", 3, invalida);
      expect(res.aceptada).toBe(false);
      expect(res.motivoRechazo).toBe("TEMPERATURA_INVALIDA");
      expect(res.eventos).toEqual([]);
    }
    expect(motor.consultarEstado("S1").ultimoInstanteAceptado).toBe(2);
  });

  it("rechaza sensores desconocidos, instantes invalidos y orden temporal sin efectos secundarios", () => {
    const motor = new MotorAlertas(["S1"]);
    expect(motor.procesarLectura("S2", 1, 80)).toEqual({
      aceptada: false,
      motivoRechazo: "SENSOR_NO_REGISTRADO",
      eventos: []
    });

    for (const inst of [-1, 1.5, Number.NaN, Infinity, -Infinity, "1", true, false, null, undefined]) {
      expect(motor.procesarLectura("S1", inst, 80)).toEqual({
        aceptada: false,
        motivoRechazo: "INSTANTE_INVALIDO",
        eventos: []
      });
    }

    motor.procesarLectura("S1", 0, 80);
    expect(motor.procesarLectura("S1", 0, 80).motivoRechazo).toBe("ORDEN_TEMPORAL_INVALIDO");
    motor.procesarLectura("S1", 5, 81);
    expect(motor.procesarLectura("S1", 4, 20).motivoRechazo).toBe("ORDEN_TEMPORAL_INVALIDO");
    expect(motor.procesarLectura("S1", 5, 20).motivoRechazo).toBe("ORDEN_TEMPORAL_INVALIDO");
    expect(motor.consultarEstado("S1").ultimoInstanteAceptado).toBe(5);

    const apertura = motor.procesarLectura("S1", 6, 82);
    expect(apertura.aceptada).toBe(true);
    expect(apertura.eventos).toEqual([
      { sensorId: "S1", tipo: "ALERTA_ABIERTA", instante: 6 }
    ]);
  });

  it("aisla episodios sucesivos, sensores, instancias y copias de snapshot", () => {
    const motorA = new MotorAlertas(["S1", "S2"]);
    const motorB = new MotorAlertas(["S1"]);

    motorA.procesarLectura("S1", 1, 80);
    motorA.procesarLectura("S1", 2, 80);
    motorA.procesarLectura("S1", 3, 80);
    motorA.procesarLectura("S2", 1, 80);

    expect(motorA.consultarEstado("S1").estado).toBe("ALERTA");
    expect(motorA.consultarEstado("S2").estado).toBe("NORMAL");
    expect(motorB.consultarEstado("S1").estado).toBe("NORMAL");

    const copia = motorA.consultarEstado("S1");
    copia.eventos.push({ sensorId: "S1", tipo: "ALERTA_CERRADA", instante: 99 });
    expect(motorA.consultarEstado("S1").eventos).toHaveLength(1);

    motorA.procesarLectura("S1", 4, 75);
    motorA.procesarLectura("S1", 5, 70);
    expect(motorA.consultarEstado("S1").estado).toBe("NORMAL");

    motorA.procesarLectura("S1", 6, 80);
    motorA.procesarLectura("S1", 7, 81);
    expect(motorA.consultarEstado("S1").estado).toBe("NORMAL");
    motorA.procesarLectura("S1", 8, 82);
    expect(motorA.consultarEstado("S1").estado).toBe("ALERTA");

    expect(motorA.consultarEstado("S1").eventos).toEqual([
      { sensorId: "S1", tipo: "ALERTA_ABIERTA", instante: 3 },
      { sensorId: "S1", tipo: "ALERTA_CERRADA", instante: 5 },
      { sensorId: "S1", tipo: "ALERTA_ABIERTA", instante: 8 }
    ]);
  });
});
