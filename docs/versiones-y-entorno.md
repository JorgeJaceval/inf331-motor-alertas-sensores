# Versiones, herramientas y configuración del pipeline

## 1. Entorno de ejecución y dependencias Node

| Componente | Versión usada | Propósito |
|---|---|---|
| Node.js | `v26.13.0` (Windows) / `22.x` (CI Ubuntu) | Entorno de ejecución de scripts y pruebas |
| npm | `11.20.0` | Gestión de paquetes y scripts |
| TypeScript | `5.9.3` | Verificación estricta de tipos (`tsc --noEmit`) |
| Vitest | `4.1.12` | Pruebas unitarias y de propiedades |
| `@vitest/coverage-v8` | `4.1.12` | Cobertura de líneas, sentencias, funciones y ramas (`lcov.info` con `BRDA`) |
| `@cucumber/cucumber` | `12.9.0` | Ejecución de escenarios Gherkin en español (`# language: es`) |
| `fast-check` | `4.11.0` | Verificación basada en propiedades (sección 10) |
| `tsx` | `4.23.15` | Carga de definiciones de pasos TypeScript en Cucumber |
| `@types/node` | `22.20.7` | Tipos estándar de Node.js |

## 2. Herramientas de verificación en Python (`.venv`)

| Herramienta / Paquete | Versión o commit fijado | Propósito |
|---|---|---|
| Python | `3.11.9` | Intérprete del entorno virtual `.venv` |
| `crapper` | `0.1.0` · commit `fdd0c01387e4211c74b23c2cdd11c06d90883838` | Cálculo de complejidad ciclomática, cobertura y métrica CRAP |
| `dryer` | `0.1.0` · commit `ad371d460854b937039410d2c3889a4da94a753a` | Detección de similitud estructural AST |
| `mutator` | `0.1.0` · commit `264dc965fa79b60942018143e7e323b517635a69` | Generación y ejecución paralela de mutantes |
| `tree-sitter` | `0.27.0` | Parsing AST para los analizadores |
| `tree-sitter-language-pack` | `1.29.0` | Gramáticas tree-sitter compatibles con `download`/`get_parser` de `crapper` y `dryer` |
| `ub-mode` (referencia) | commit `3da62bf3fcfd2034de41f30d920d2739e566171f` | Marco conceptual de `crapper`, `dryer` y `mutator` |

## 3. Alcance y umbrales fijados en el pipeline

La configuración está versionada en [vitest.config.ts](../vitest.config.ts), [cucumber.mjs](../cucumber.mjs), [requirements-tools.txt](../requirements-tools.txt) y [scripts/pipeline.mjs](../scripts/pipeline.mjs):

- **Alcance analizado**: carpeta `src/` (`src/motor.ts`, `src/transiciones.ts`, `src/validacion.ts`; `src/tipos.ts` solo declara tipos y `src/index.ts` solo reexporta símbolos). Las pruebas (`tests/` y `features/`) nunca se mutan.
- **Aceptación**: `cucumber-js --format summary --format json:.metrics/aceptacion.json`, exige `100%` de escenarios aprobados.
- **Cobertura**: `vitest run --coverage` con proveedor `v8`, generando `coverage/lcov.info` y `coverage/coverage-summary.json`.
- **CRAP**: `python -m crapper --use-existing-coverage src`. El pipeline exige que exista al menos una función, que todas tengan cobertura numérica (no `nil`) y que todas cumplan `CRAP < 10`.
- **Duplicación**: `python -m dryer --threshold 0.8 --min-lines 4 --min-nodes 20 src`. El pipeline exige `0` candidatos con similitud `>= 0.8`.
- **Mutación**: `python -m mutator --mutate-all --use-existing-coverage --verbose --test-command "node scripts/run-tests.mjs" src`. El pipeline exige código de salida `0`, `sites > 0`, `uncovered === 0` y `survived === 0`.
