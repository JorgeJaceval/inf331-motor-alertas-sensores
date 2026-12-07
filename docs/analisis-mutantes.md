# Análisis de mutantes y propiedades verificadas

## 1. Supervivientes y sitios sin cobertura en la primera versión

En la ejecución de `mutator --mutate-all` sobre `v0.1-inicial` ([`docs/evidencias/v1/mutator.txt`](evidencias/v1/mutator.txt)) se analizaron `39` sitios: `33` fueron eliminados, `4` sobrevivieron y `2` quedaron sin cobertura.

### Sitios sin cobertura iniciales (Etapa B)

1. `src/motor.ts:79 0 -> 1` (`registro.rachaActivacion = 0` al recibir temperatura `< 80` en estado `NORMAL`).
2. `src/motor.ts:93 0 -> 1` (`registro.rachaRecuperacion = 0` al recibir temperatura `> 75` en estado `ALERTA`).

Ambas líneas sí se ejecutaban en los escenarios Gherkin, pero `crapper` y `mutator` usan el LCOV generado por Vitest (`tests/`), donde esas dos ramas no tenían prueba unitaria inicial. Al incorporar esas pruebas en [motor.test.ts](../tests/motor.test.ts) sobre `v1` sin modificarla, ambos sitios pasaron a estar cubiertos y ambos mutantes murieron.

### Supervivientes iniciales en v1

| Mutante en `v0.1-inicial` | Cambio producido | Motivo real de supervivencia | Resolución |
|---|---|---|---|
| `src/motor.ts:55 < -> <=` | `temperatura < -40` pasa a `temperatura <= -40` | El escenario Gherkin del límite `-40 °C` enviaba `-40` y `150` en una tabla y solo afirmaba que la última lectura (`150`) fuera aceptada, sin verificar el resultado de `-40` | Se corrigió la aserción en [validacion_y_rechazos.feature](../features/validacion_y_rechazos.feature) y se agregó prueba unitaria directa en [motor.test.ts](../tests/motor.test.ts); el mutante murió manteniendo `src/motor.ts` fijo |
| `src/motor.ts:34 0 -> 1` | `rachaRecuperacion: 0` en el constructor pasa a `1` | Mientras el sensor está en `NORMAL` nunca lee `rachaRecuperacion`, y al pasar a `ALERTA` la línea `73` la sobrescribe con `0` | Mutante equivalente producido por representar dos contadores en lugar de uno; desapareció en Etapa D al unificar en `racha` |
| `src/motor.ts:72 0 -> 1` | `registro.rachaActivacion = 0` al abrir alerta pasa a `1` | Al entrar a `ALERTA`, `rachaActivacion` no se lee hasta cerrar la alerta, momento en que la línea `86` vuelve a asignarle `0` | Mutante equivalente del diseño con doble contador; desapareció en Etapa D al unificar en `racha` |
| `src/motor.ts:87 0 -> 1` | `registro.rachaRecuperacion = 0` al cerrar alerta pasa a `1` | Al volver a `NORMAL`, `rachaRecuperacion` queda inactivo y vuelve a ponerse en `0` en la línea `73` antes de usarse | Mutante equivalente del diseño con doble contador; desapareció en Etapa D al unificar en `racha` |

## 2. Mutantes representativos de la versión final (`35 / 35` eliminados)

En [`docs/evidencias/final/mutator.txt`](evidencias/final/mutator.txt), los `35` sitios de mutación distribuidos en [motor.ts](../src/motor.ts), [transiciones.ts](../src/transiciones.ts) y [validacion.ts](../src/validacion.ts) fueron ejecutados y eliminados (`0` supervivientes, `0` sin cobertura). Ningún mutante falló por compilación ni alcanzó timeout (la corrida completa terminó en ~15 segundos).

| Sitio y mutación | Comportamiento alterado | Prueba discriminante que lo detecta |
|---|---|---|
| `src/transiciones.ts:30 >= -> >` | Activación pasa de `temperatura >= 80` a `> 80` | Escenario de 3 lecturas exactamente en `80 °C` y prueba unitaria de apertura en `80` |
| `src/transiciones.ts:32 <= -> <` | Recuperación pasa de `temperatura <= 75` a `< 75` | Escenario de 2 lecturas exactamente en `75 °C` y prueba unitaria de cierre en `75` |
| `src/transiciones.ts:47 + -> -` y `1 -> 0` | El contador `rachaActual + 1` no avanza o retrocede | Pruebas de apertura en la 3.ª lectura y cierre en la 2.ª lectura |
| `src/transiciones.ts:48 < -> <=` | La transición exige una lectura adicional (`4` para abrir, `3` para cerrar) | Pruebas de activación exacta en 3 lecturas y recuperación exacta en 2 |
| `src/transiciones.ts:43 0 -> 1` | Una lectura que interrumpe la secuencia reinicia la racha en `1` en vez de `0` | Escenarios de interrupción (`79` en `NORMAL` y `75.1` en `ALERTA`) seguidos de 2 lecturas en umbral |
| `src/transiciones.ts:54 0 -> 1` | Tras cambiar de estado la nueva racha parte en `1` en vez de `0` | Escenarios de episodios sucesivos (una lectura `<= 75` tras abrir no cierra; dos `>= 80` tras cerrar no abren) |
| `src/validacion.ts:30 <= -> <` | Lecturas con instante repetido igual al último aceptado dejan de rechazarse | Escenario de instante repetido tras `t=0` y prueba unitaria de `instante === ultimoInstanteAceptado` |
| `src/validacion.ts:14 >= -> >` y `:15 <= -> <` | Rechaza los extremos válidos `-40 °C` o `150 °C` | Escenario corregido de límites exactos y prueba unitaria de `[-40, 150]` |
| `src/validacion.ts:7 >= -> >` y `0 -> 1` | Rechaza el instante inicial `0` | Escenario y prueba unitaria que procesan la primera lectura en `instante = 0` |
| `src/motor.ts:35 === -> !==` y `:36 false -> true` | Acepta o rechaza invertido cuando el sensor no está registrado | Pruebas de sensor desconocido (`SENSOR_NO_REGISTRADO`) frente a sensores válidos |

## 3. Justificación de las propiedades verificadas (Sección 10)

Las `6` propiedades automatizadas con `fast-check` en [propiedades.test.ts](../tests/propiedades.test.ts) se desprenden directamente de la especificación:

1. **Una lectura rechazada conserva todo el estado observable**: según la sección 5.6, ningún rechazo puede modificar estado, contadores, último instante aceptado ni historial, ni cortar rachas vigentes. Por eso la instantánea observable antes y después coincide, y una lectura válida posterior produce el mismo resultado que en un motor que nunca recibió la lectura inválida.
2. **Nunca se emite un cierre sin una apertura anterior del mismo sensor**: según la sección 5.1, cada sensor parte en `NORMAL` y solo una lectura en `ALERTA` puede generar `ALERTA_CERRADA`, por lo que en todo prefijo del historial el total de cierres nunca supera al de aperturas.
3. **Las aperturas y cierres de un sensor se alternan**: según las secciones 5.1 y 5.4, solo una transición de `NORMAL` a `ALERTA` emite `ALERTA_ABIERTA` (no hay aperturas repetidas dentro de `ALERTA`) y solo una transición de `ALERTA` a `NORMAL` emite `ALERTA_CERRADA` (no hay cierres en `NORMAL`).
4. **Intercalar lecturas de otro sensor no cambia los eventos propios**: según la sección 5.7, cada sensor tiene estado y orden temporal independientes, de modo que intercalar lecturas arbitrarias de otros identificadores (válidas o rechazadas) mantiene invariantes las salidas y el estado final del sensor observado al conservar su propio orden de llegada.
5. **Determinismo entre instancias**: según las secciones 1 y 4, el motor mantiene estado solo en memoria y sin fuentes externas ni aleatoriedad; dos motores nuevos con idéntica configuración inicial y secuencia deben producir idénticas salidas y estados.
6. **Consultar el estado no cambia futuras operaciones**: según la sección 5.7 y las copias defensivas en `consultarEstado`, inspeccionar el estado (e incluso mutar el arreglo `eventos` recibido en el snapshot) es una lectura pura sin efectos sobre transiciones posteriores.
