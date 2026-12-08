# Motor de alertas para sensores (INF331)

Jorge Aceval (ROL: 202273513-9)

Para esta entrega usé un agente de IA para generar el motor en TypeScript y sus pruebas, redactar la documentación y ejecutar los controles de calidad. El comportamiento esperado proviene de las reglas de la [consigna de INF331](https://github.com/Pruebas-de-Software/supercharge-testing-with-ai/blob/main/tareas/s2_2_2026.md). La [bitácora](docs/bitacora.md) describe qué cambió a partir de los resultados de las pruebas.

## Reglas implementadas (alcance base)

- Estado inicial por sensor registrado: `NORMAL`, sin lecturas previas ni eventos.
- Activación (`NORMAL -> ALERTA`): `3` lecturas válidas aceptadas consecutivas con temperatura `>= 80 °C`, emitiendo `ALERTA_ABIERTA`.
- Recuperación (`ALERTA -> NORMAL`): `2` lecturas válidas aceptadas consecutivas con temperatura `<= 75 °C`, emitiendo `ALERTA_CERRADA`.
- Validación sin coerción implícita: rechaza sensores no registrados, instantes que no sean enteros `>= 0`, temperaturas no numéricas/finitas o fuera de `[-40, 150]`, e instantes repetidos o anteriores al último aceptado del mismo sensor.
- Los rechazos y las consultas de estado no alteran contadores, tiempo aceptado ni historial de eventos.

## Requisitos previos

- Node.js `22+` y npm
- Python `3.11+`
- Git (para instalar `crapper`, `dryer` y `mutator` desde GitHub dentro de `.venv`)
- En Windows: Modo Desarrollador habilitado para permitir symlinks en los workers de `mutator`.

## Instalación y ejecución del pipeline

Instala las dependencias de Node y crea el entorno virtual `.venv` con las herramientas fijadas en [requirements-tools.txt](requirements-tools.txt):

```powershell
npm install
npm run setup:herramientas
```

Ejecuta el pipeline completo de verificación (typecheck, Cucumber BDD, Vitest + cobertura, `crapper`, `dryer` y `mutator --mutate-all`):

```powershell
npm run pipeline
```

El comando falla con código distinto de cero si no se cumplen todas las barreras de la sección 9 (escenarios de aceptación, `CRAP < 10` con cobertura disponible, `0` duplicados `>= 0.8`, `0` mutantes supervivientes y `0` sitios sin cobertura).

Comandos individuales útiles:

```powershell
npm run typecheck
npm run test:aceptacion
npm run test:unit
npm run test:cobertura
```

En Linux o macOS los comandos de `npm` son exactamente los mismos.

## Estructura del proyecto

- [src/tipos.ts](src/tipos.ts): tipos del dominio (`EstadoSensor`, `TipoEvento`, `MotivoRechazo`, `ResultadoLectura`, `EstadoSensorSnapshot`).
- [src/validacion.ts](src/validacion.ts): validación pura de instantes, rango de temperatura y orden temporal.
- [src/transiciones.ts](src/transiciones.ts): evaluación de umbrales (`>= 80` y `<= 75`) y transición de estados con racha unificada.
- [src/motor.ts](src/motor.ts): clase `MotorAlertas` con estado independiente por sensor e instancia.
- [src/index.ts](src/index.ts): exportaciones públicas del motor.
- [features/](features/): escenarios Gherkin en español (`activacion.feature`, `recuperacion.feature`, `validacion_y_rechazos.feature`, `orden_temporal_e_independencia.feature`, `episodios_sucesivos.feature`) y definiciones de pasos en `features/steps/`.
- [tests/motor.test.ts](tests/motor.test.ts): pruebas unitarias de reglas, límites y rechazos.
- [tests/propiedades.test.ts](tests/propiedades.test.ts): las 6 propiedades de la sección 10 automatizadas con `fast-check`.
- [scripts/pipeline.mjs](scripts/pipeline.mjs): orquestador del pipeline y verificación de umbrales.

## Resumen de resultados (primera versión vs versión final)

| Indicador | Primera versión (`v0.1-inicial`) | Versión final |
|---|---|---|
| Escenarios Gherkin | `45 / 45` | `45 / 45` |
| Cobertura Vitest V8 | `95.23%` líneas / `90.32%` ramas | `100%` líneas / `100%` ramas |
| Funciones con CRAP >= 10 | `1` (`16.1` en `procesarLectura`) | `0` (máximo `5.0`) |
| Duplicación `dryer` (>= 0.8) | `0` candidatos | `0` candidatos |
| Mutación (`mutator`) | `33` eliminados / `4` supervivientes / `2` sin cobertura | `35` eliminados / `0` supervivientes / `0` sin cobertura |

Documentación y evidencias detalladas:

- [Especificación inicial (Etapa A)](docs/especificacion-etapa-a.md)
- [Informe comparativo](docs/informe-comparativo.md)
- [Bitácora de decisiones](docs/bitacora.md)
- [Análisis de mutantes y propiedades](docs/analisis-mutantes.md)
- [Versiones y configuración](docs/versiones-y-entorno.md)
- Salidas crudas guardadas en [docs/evidencias/v1/](docs/evidencias/v1/resumen.json) y [docs/evidencias/final/](docs/evidencias/final/resumen.json)
