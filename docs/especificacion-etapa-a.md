# Especificación inicial (Etapa A)

Este documento reúne las reglas de la consigna y las decisiones necesarias para expresarlas en TypeScript. La especificación y los escenarios se conservan en la etapa A del repositorio.

## Decisiones de contrato en TypeScript

1. **Registro de sensores**: `new MotorAlertas(sensores)` recibe una colección de identificadores (`Iterable<string>`). Si la lista contiene duplicados, cada sensor mantiene un único estado inicial `NORMAL`. No se agregan ni eliminan sensores después de iniciar la instancia.
2. **Firma de procesamiento**:
   `procesarLectura(sensorId: string, instante: unknown, temperatura: unknown): ResultadoLectura`
   Acepta `unknown` en tiempo de compilación/ejecución para poder validar en frontera entradas mal tipadas (cadenas numéricas, booleanos, `null`, `NaN`, `Infinity`) sin coerción implícita, tal como exige la sección 5.6 del enunciado.
3. **Estructura de resultado**:
   ```ts
   {
     aceptada: boolean;
     motivoRechazo: MotivoRechazo | null;
     eventos: EventoAlerta[];
   }
   ```
   Donde `MotivoRechazo` distingue `"SENSOR_NO_REGISTRADO"`, `"INSTANTE_INVALIDO"`, `"TEMPERATURA_INVALIDA"` y `"ORDEN_TEMPORAL_INVALIDO"`. Cuando la lectura es aceptada, `motivoRechazo` es `null`. Cuando es rechazada, `eventos` es `[]`.
4. **Firma de consulta**:
   `consultarEstado(sensorId: string): EstadoSensorSnapshot`
   Devuelve `{ sensorId, estado, ultimoInstanteAceptado, eventos }`. El arreglo `eventos` se entrega como copia superficial de copias de evento para impedir que quien consulta mute el historial interno.
   Si `consultarEstado` recibe un `sensorId` no registrado, lanza un `Error` explícito porque la consulta no procesa lecturas ni devuelve `ResultadoLectura`.
5. **Alcance implementado**:
   Solo alcance base del enunciado:
   - Activación: 3 lecturas válidas aceptadas consecutivas con `temperatura >= 80`.
   - Recuperación: 2 lecturas válidas aceptadas consecutivas con `temperatura <= 75`.
   - Rango válido de temperatura: `[-40, 150]`, finito, tipo `number`.
   - Instante válido: entero `number` finito `>= 0`, estrictamente mayor que el último instante aceptado del mismo sensor.

## Cobertura de escenarios Gherkin

Se redactaron 5 archivos `.feature` en español (`# language: es`) bajo `features/`:

- `features/activacion.feature` (7 escenarios)
- `features/recuperacion.feature` (6 escenarios, incluyendo el recorrido completo de 11 lecturas de la sección 6)
- `features/validacion_y_rechazos.feature` (23 ejecuciones contando los 2 esquemas de escenario)
- `features/orden_temporal_e_independencia.feature` (6 escenarios)
- `features/episodios_sucesivos.feature` (3 escenarios)
