import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { MotorAlertas } from "../src/index.ts";

interface LecturaArbitraria {
  sensorId: string;
  instante: unknown;
  temperatura: unknown;
}

const arbSensorId = fc.constantFrom("S1", "S2", "S3", "NO_REGISTRADO");

const arbInstante = fc.oneof(
  fc.integer({ min: 0, max: 500 }),
  fc.integer({ min: -20, max: -1 }),
  fc.double({ min: -10, max: 100, noNaN: false }),
  fc.constantFrom("5", true, false, null, undefined, Number.NaN, Infinity)
);

const arbTemperatura = fc.oneof(
  fc.double({ min: -40, max: 150, noNaN: true, noDefaultInfinity: true }),
  fc.constantFrom(-40, 75, 75.1, 79.9, 80, 150, -40.1, 150.1),
  fc.constantFrom("80", true, false, null, undefined, Number.NaN, Infinity, -Infinity)
);

const arbLectura: fc.Arbitrary<LecturaArbitraria> = fc.record({
  sensorId: arbSensorId,
  instante: arbInstante,
  temperatura: arbTemperatura
});

const arbLecturaValidaS1 = (instante: number): fc.Arbitrary<{ instante: number; temperatura: number }> =>
  fc.record({
    instante: fc.constant(instante),
    temperatura: fc.oneof(
      fc.double({ min: -40, max: 150, noNaN: true, noDefaultInfinity: true }),
      fc.constantFrom(-40, 74, 75, 76, 79, 80, 85, 150)
    )
  });

describe("Propiedades del motor de alertas (Seccion 10)", () => {
  it("1. Una lectura rechazada conserva todo el estado observable y futuras transiciones", () => {
    fc.assert(
      fc.property(
        fc.array(arbLectura, { minLength: 0, maxLength: 30 }),
        arbLectura,
        fc.double({ min: -40, max: 150, noNaN: true, noDefaultInfinity: true }),
        (prefijo, candidata, tempSiguiente) => {
          const sensores = ["S1", "S2"];
          const conRechazo = new MotorAlertas(sensores);
          const control = new MotorAlertas(sensores);

          for (const l of prefijo) {
            conRechazo.procesarLectura(l.sensorId, l.instante, l.temperatura);
            control.procesarLectura(l.sensorId, l.instante, l.temperatura);
          }

          const estadoPrevioS1 = conRechazo.consultarEstado("S1");
          const estadoPrevioS2 = conRechazo.consultarEstado("S2");
          const res = conRechazo.procesarLectura(
            candidata.sensorId,
            candidata.instante,
            candidata.temperatura
          );

          if (!res.aceptada) {
            expect(res.eventos).toEqual([]);
            expect(conRechazo.consultarEstado("S1")).toEqual(estadoPrevioS1);
            expect(conRechazo.consultarEstado("S2")).toEqual(estadoPrevioS2);

            const tS1 = (estadoPrevioS1.ultimoInstanteAceptado ?? -1) + 1;
            expect(conRechazo.procesarLectura("S1", tS1, tempSiguiente)).toEqual(
              control.procesarLectura("S1", tS1, tempSiguiente)
            );
            expect(conRechazo.consultarEstado("S1")).toEqual(control.consultarEstado("S1"));
          }
        }
      ),
      { numRuns: 150 }
    );
  });

  it("2 y 3. Nunca hay cierre sin apertura previa y aperturas/cierres se alternan por sensor", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            sensorId: fc.constantFrom("S1", "S2"),
            salto: fc.integer({ min: 1, max: 10 }),
            temperatura: fc.oneof(
              fc.double({ min: -40, max: 150, noNaN: true, noDefaultInfinity: true }),
              fc.constantFrom(75, 75.5, 79.9, 80, 81)
            )
          }),
          { minLength: 1, maxLength: 60 }
        ),
        (pasos) => {
          const motor = new MotorAlertas(["S1", "S2"]);
          const tiempos = new Map<string, number>([
            ["S1", 0],
            ["S2", 0]
          ]);

          for (const paso of pasos) {
            const t = (tiempos.get(paso.sensorId) ?? 0) + paso.salto;
            tiempos.set(paso.sensorId, t);
            motor.procesarLectura(paso.sensorId, t, paso.temperatura);
          }

          for (const sensorId of ["S1", "S2"]) {
            const snap = motor.consultarEstado(sensorId);
            let balance = 0;
            let esperado: "ALERTA_ABIERTA" | "ALERTA_CERRADA" = "ALERTA_ABIERTA";
            for (const ev of snap.eventos) {
              expect(ev.tipo).toBe(esperado);
              if (ev.tipo === "ALERTA_ABIERTA") {
                balance += 1;
                esperado = "ALERTA_CERRADA";
              } else {
                balance -= 1;
                esperado = "ALERTA_ABIERTA";
              }
              expect(balance).toBeGreaterThanOrEqual(0);
              expect(balance).toBeLessThanOrEqual(1);
            }
            expect(snap.estado).toBe(balance === 1 ? "ALERTA" : "NORMAL");
          }
        }
      ),
      { numRuns: 150 }
    );
  });

  it("4. Intercalar lecturas de otros sensores no altera los eventos ni el estado propio", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.oneof(
            fc.constantFrom(-40, 74, 75, 76, 79, 80, 85, 150),
            fc.double({ min: -40, max: 150, noNaN: true, noDefaultInfinity: true })
          ),
          { minLength: 1, maxLength: 25 }
        ),
        fc.array(arbLectura, { minLength: 1, maxLength: 30 }),
        fc.infiniteStream(fc.boolean()),
        (tempsS1, otras, selector) => {
          const aislado = new MotorAlertas(["S1"]);
          const combinado = new MotorAlertas(["S1", "S2", "S3"]);

          const resultadosAislado = tempsS1.map((t, idx) =>
            aislado.procesarLectura("S1", idx, t)
          );

          const resultadosS1Combinado: typeof resultadosAislado = [];
          let iS1 = 0;
          let iOtro = 0;
          const iter = selector[Symbol.iterator]();

          while (iS1 < tempsS1.length || iOtro < otras.length) {
            const elegirS1 = iOtro >= otras.length || (iS1 < tempsS1.length && iter.next().value);
            if (elegirS1) {
              resultadosS1Combinado.push(combinado.procesarLectura("S1", iS1, tempsS1[iS1]));
              iS1 += 1;
            } else {
              const otra = otras[iOtro];
              const sensorOtro = otra.sensorId === "S1" ? "S2" : otra.sensorId;
              combinado.procesarLectura(sensorOtro, otra.instante, otra.temperatura);
              iOtro += 1;
            }
          }

          expect(resultadosS1Combinado).toEqual(resultadosAislado);
          expect(combinado.consultarEstado("S1")).toEqual(aislado.consultarEstado("S1"));
        }
      ),
      { numRuns: 100 }
    );
  });

  it("5. Dos motores nuevos con la misma secuencia producen resultados identicos", () => {
    fc.assert(
      fc.property(fc.array(arbLectura, { minLength: 0, maxLength: 40 }), (secuencia) => {
        const motor1 = new MotorAlertas(["S1", "S2"]);
        const motor2 = new MotorAlertas(["S1", "S2"]);

        const salidas1 = secuencia.map((l) =>
          motor1.procesarLectura(l.sensorId, l.instante, l.temperatura)
        );
        const salidas2 = secuencia.map((l) =>
          motor2.procesarLectura(l.sensorId, l.instante, l.temperatura)
        );

        expect(salidas1).toEqual(salidas2);
        expect(motor1.consultarEstado("S1")).toEqual(motor2.consultarEstado("S1"));
        expect(motor1.consultarEstado("S2")).toEqual(motor2.consultarEstado("S2"));
      }),
      { numRuns: 150 }
    );
  });

  it("6. Consultar estado no altera el resultado de operaciones futuras", () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 10 }).chain(arbLecturaValidaS1), {
          minLength: 1,
          maxLength: 25
        }),
        (lecturas) => {
          const sinConsultas = new MotorAlertas(["S1"]);
          const conConsultas = new MotorAlertas(["S1"]);
          let t = 0;

          const salidasSin: unknown[] = [];
          const salidasCon: unknown[] = [];

          for (const l of lecturas) {
            t += l.instante;
            salidasSin.push(sinConsultas.procesarLectura("S1", t, l.temperatura));

            const snapAntes = conConsultas.consultarEstado("S1");
            snapAntes.eventos.push({ sensorId: "S1", tipo: "ALERTA_CERRADA", instante: 9999 });
            salidasCon.push(conConsultas.procesarLectura("S1", t, l.temperatura));
            conConsultas.consultarEstado("S1");
          }

          expect(salidasCon).toEqual(salidasSin);
          expect(conConsultas.consultarEstado("S1")).toEqual(sinConsultas.consultarEstado("S1"));
        }
      ),
      { numRuns: 100 }
    );
  });
});
