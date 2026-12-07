# Informe comparativo: primera versión vs versión final

Este documento compara los resultados medidos sobre la primera versión ejecutable ([`v0.1-inicial`](evidencias/v1/resumen.json)) y la versión final refactorizada ([`docs/evidencias/final/resumen.json`](evidencias/final/resumen.json)), distinguiendo los datos observados en las salidas del pipeline de su interpretación técnica.

## 1. Tabla comparativa (resultados observados)

Los valores provienen directamente de las ejecuciones registradas en `docs/evidencias/v1/` y `docs/evidencias/final/`.

| Indicador | Primera versión (`v0.1-inicial`) | Versión final |
|---|---|---|
| Escenarios de aceptación aprobados / total | `45 / 45` (`252` pasos) | `45 / 45` (`256` pasos) |
| Cobertura y tipo de cobertura utilizado | V8 (Vitest): `95.23%` líneas (`40/42`), `90.32%` ramas (`28/31`), `100%` funciones (`5/5`). LCOV `BRDA` usado por `crapper` | V8 (Vitest): `100%` líneas (`47/47`), `100%` ramas (`31/31`), `100%` funciones (`9/9`). LCOV `BRDA` usado por `crapper` |
| Funciones con CRAP >= 10 | `1` de `4` (`procesarLectura`: `CC=16`, `Cov=92.6%`, `CRAP=16.1`) | `0` de `8` (máximo `CRAP=5.0` en `validarLectura`, todas con `100%` de cobertura) |
| Candidatos de duplicación pendientes | `0` (`dryer` con umbral `0.8`, `min-lines=4`, `min-nodes=20`) | `0` (`dryer` con umbral `0.8`, `min-lines=4`, `min-nodes=20`) |
| Mutantes eliminados / supervivientes / sitios sin cobertura | `33` eliminados / `4` supervivientes / `2` sin cobertura (total `39` sitios, `89.2%`) | `35` eliminados / `0` supervivientes / `0` sin cobertura (total `35` sitios, `100.0%`) |
| Excepciones y limitaciones | Ninguna excepción declarada; fallaron CRAP (`16.1 >= 10`) y mutación (`4` supervivientes, `2` sin cobertura). `tree-sitter-language-pack` se fijó en `1.29.0` por incompatibilidad de la `2.0.0` | Ninguna excepción declarada ni mutantes excluidos. La cobertura para `crapper` y `mutator` proviene de Vitest + `@vitest/coverage-v8` (`tests/`), no de Cucumber, aunque la suite de mutación ejecuta ambos |

## 2. Medición intermedia observada (Etapa C sobre `src/motor.ts` fijo)

Antes de refactorizar `src/motor.ts`, se ejecutó el pipeline tras corregir la aserción de `-40 °C` en Gherkin y ampliar `tests/motor.test.ts` junto con `tests/propiedades.test.ts` (`13` pruebas en Vitest). Se observó lo siguiente:

- La cobertura V8 en Vitest pasó de `95.23%` a `100%` en líneas (`42/42`) y de `90.32%` a `100%` en ramas (`31/31`).
- En `mutator`, los `2` sitios sin cobertura (`src/motor.ts:79` y `:93`) quedaron cubiertos y murieron, al igual que el mutante `src/motor.ts:55 < -> <=` (`temperatura < -40`). El resultado pasó a `36` eliminados, `3` supervivientes y `0` sin cobertura (`92.3%`).
- Los `3` supervivientes restantes correspondieron a las líneas `34`, `72` y `87` (`0 -> 1` en `rachaRecuperacion` y `rachaActivacion`).
- En `crapper`, `procesarLectura` pasó de `CRAP=16.1` a `CRAP=16.0` porque su complejidad ciclomática era `16`.

## 3. Interpretación

1. **La aprobación funcional inicial no garantizaba calidad de pruebas ni de diseño.** La primera versión ya aprobaba los `45/45` escenarios Gherkin y las `4/4` pruebas unitarias iniciales, pero `crapper` detectó un método monolítico con complejidad `16` (`CRAP=16.1`) y `mutator` reveló dos problemas concretos: dos ramas de reinicio de racha no cubiertas en Vitest y un hueco de aserción en el escenario de `-40 °C`.
2. **Aislar el efecto de las pruebas mostró el límite de solo agregar tests.** Fortalecer la suite sobre el código fijo eliminó los `2` sitios sin cobertura y mató el mutante real del límite `-40 °C`, pero no pudo reducir el `CRAP=16.0` de `procesarLectura` ni matar los `3` mutantes equivalentes introducidos por llevar dos contadores de racha separados (`rachaActivacion` y `rachaRecuperacion`) que se reiniciaban tanto al salir de un estado como al entrar al otro.
3. **La refactorización atacó ambas causas sin crear abstracciones artificiales.** Separar la validación pura en [validacion.ts](../src/validacion.ts) y unificar el estado en un único campo `racha` dentro de [transiciones.ts](../src/transiciones.ts) y [motor.ts](../src/motor.ts) bajó el CRAP máximo de `16.1` a `5.0`, evitó duplicación estructural entre activación y recuperación (`0` candidatos en `dryer`) y eliminó los reinicios muertos, alcanzando `35/35` mutantes eliminados con `0` supervivientes y `0` sitios sin cobertura.
4. **Visibilidad de mutantes en TypeScript.** Al revisar el informe de `mutator` durante la refactorización, se observó que definir las condiciones `>= 80` y `<= 75` como funciones flecha sin llaves dentro de un objeto ocultaba esos sitios para `crapper` y `mutator`. Al moverlas a la función nombrada `cumpleUmbral`, ambas herramientas analizaron explícitamente ambos umbrales y confirmaron su detección.
