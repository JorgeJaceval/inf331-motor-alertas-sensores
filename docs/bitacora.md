# Bitácora de decisiones técnicas

Pedí al agente que implementara la tarea, siguiera la consigna y publicara el resultado. También le pedí que contrastara la entrega con los requisitos. Su intervención abarcó la generación de código y pruebas, la redacción técnica y la ejecución de los controles.

El caso de −40 °C muestra cómo se validó ese trabajo. La suite inicial pasaba incluso cuando una mutación hacía que el motor rechazara esa temperatura. El escenario enviaba dos lecturas y comprobaba únicamente la segunda. Al comprobar cada respuesta por separado, la prueba pudo distinguir la implementación correcta de la mutada. El [análisis de mutantes](analisis-mutantes.md) identifica el cambio exacto y el [informe comparativo](informe-comparativo.md) recoge las mediciones antes y después.

## Etapa A: especificación y contratos

- **Validación estricta sin coerción en la firma (`unknown`)**: se definió `procesarLectura(sensorId: string, instante: unknown, temperatura: unknown)` para que la lógica de dominio rechace explícitamente cadenas numéricas, booleanos, `null`, `NaN` e infinitos en lugar de delegarlo solo al sistema de tipos en compilación.
- **Comportamiento de `consultarEstado` ante sensor desconocido**: el enunciado especifica rechazos para `procesarLectura`, pero no fija un formato de error para `consultarEstado`. Se decidió lanzar un `Error` explícito cuando el identificador no está registrado.
- **Inmutabilidad del snapshot devuelto**: `consultarEstado` y `procesarLectura` devuelven copias nuevas de `EventoAlerta` para impedir que quien consume la biblioteca modifique el historial interno del sensor.
- **Gherkin en español**: se eligió `@cucumber/cucumber` con `# language: es` para mantener la sintaxis exacta de la sección 7 del enunciado (`Característica`, `Escenario`, `Esquema del escenario`, `Dado`, `Cuando`, `Entonces`).

## Preparación de herramientas y pipeline

- **Incompatibilidad de `tree-sitter-language-pack 2.0.0`**: al ejecutar el pipeline inicial, `crapper`, `dryer` y `mutator` fallaron con `ImportError: cannot import name 'download' from 'tree_sitter_language_pack'` porque el 6 de diciembre de 2026 se publicó la versión `2.0.0` de ese paquete eliminando `download` y `get_parser`, mientras `pyproject.toml` de esas herramientas solo exigía `>=0.7`. Se fijó `tree-sitter-language-pack==1.29.0` y `tree-sitter==0.27.0` en [requirements-tools.txt](../requirements-tools.txt).
- **Criterios estrictos del pipeline**: `crapper --threshold 10` permite puntuaciones iguales a `10`, `dryer` usa `0.82` por defecto y retorna `0` aunque halle duplicados, y `mutator` no incluye sitios sin cobertura en su código de salida. Por eso [pipeline.mjs](../scripts/pipeline.mjs) parsea `.metrics/crap.edn`, `.metrics/dry.edn` y `.metrics/mutate/*.edn` para exigir `crap < 10`, cobertura presente, `0` candidatos `>= 0.8`, `sites > 0`, `uncovered === 0` y `survived === 0`.

## Etapa B y C: hallazgos de la primera versión y fortalecimiento de pruebas

- **Hueco de aserción en `-40 °C` detectado por `mutator`**: en la primera versión, el escenario `"Se aceptan las temperaturas en los límites exactos -40 °C y 150 °C"` procesaba `-40` y luego `150` en una misma tabla y solo verificaba que la última lectura (`150`) fuera aceptada. El mutante `src/motor.ts:55 < -> <=` sobrevivió porque rechazar `-40` no rompía la verificación sobre `150`. Se corrigió el escenario para validar aceptación e instante aceptado después de cada límite.
- **Cobertura diferencial entre Cucumber y Vitest**: `crapper` y `mutator` leen la cobertura LCOV generada por Vitest (`coverage/lcov.info`). Aunque Cucumber cubría los reinicios de racha en v1, Vitest no tenía casos para interrupciones de activación ni de recuperación, dejando descubiertas las líneas `79` y `93` de `src/motor.ts`. Se amplió [motor.test.ts](../tests/motor.test.ts) y se añadió [propiedades.test.ts](../tests/propiedades.test.ts) con `fast-check` manteniendo `src/motor.ts` fijo para verificar el efecto aislado de las pruebas.

## Etapa D: decisiones de refactorización

- **Rechazo del doble contador en favor de una sola `racha`**: en v1, mantener `rachaActivacion` y `rachaRecuperacion` por separado generó `3` mutantes equivalentes (`0 -> 1` en reinicios redundantes sobre un contador que no se leía hasta después de sobrescribirse en la transición inversa). Se reemplazó por un único campo `racha` en [motor.ts](../src/motor.ts) y [transiciones.ts](../src/transiciones.ts), eliminando los estados muertos sin recurrir a exclusiones de mutantes.
- **Corrección de visibilidad de funciones para `crapper` y `mutator`**: en el primer borrador de [transiciones.ts](../src/transiciones.ts), las comparaciones `>= 80` y `<= 75` se escribieron como funciones flecha sin llaves dentro de `REGLAS`. Al revisar [mutator.txt](evidencias/final/mutator.txt), se detectó que las herramientas de análisis AST ignoraban esas expresiones flecha y bajaban los sitios mutados a `32`. Se extrajo la función explícita `cumpleUmbral`, exponiendo los `3` sitios de los umbrales y elevando el total verificado a `35` sitios.
- **Separación de validación pura**: se movieron `esInstanteValido`, `esTemperaturaValida` y `validarLectura` a [validacion.ts](../src/validacion.ts) para bajar la complejidad ciclomática de `procesarLectura` de `16` a `4` (máximo global `CRAP=5.0`).
