# language: es
Característica: Recuperación de alertas e histéresis
  Como operador de supervisión térmica
  Quiero que una alerta se cierre solo tras dos lecturas válidas consecutivas de 75 °C o menos
  Para confirmar que el equipo volvió a una temperatura segura

  Escenario: Una sola lectura igual o menor a 75 °C no cierra la alerta
    Dado que el sensor "S1" abrió una alerta con estas lecturas:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 82          |
    Cuando el sensor "S1" procesa una temperatura de 75 en el instante 4
    Entonces la última lectura fue aceptada
    Y el sensor "S1" permanece en estado ALERTA
    Y la última lectura no emitió ningún evento

  Escenario: Dos lecturas consecutivas exactamente en 75 °C cierran la alerta
    Dado que el sensor "S1" abrió una alerta con estas lecturas:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 82          |
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 4        | 75          |
      | 5        | 75          |
    Entonces el sensor "S1" queda en estado NORMAL
    Y la última lectura emitió exactamente el evento "ALERTA_CERRADA" para "S1" en el instante 5
    Y el sensor "S1" registra 2 eventos acumulados

  Escenario: Una lectura superior a 75 °C interrumpe la recuperación
    Dado que el sensor "S1" abrió una alerta con estas lecturas:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 82          |
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 4        | 74          |
      | 5        | 75.1        |
      | 6        | 75          |
    Entonces el sensor "S1" permanece en estado ALERTA
    Y la última lectura no emitió ningún evento
    Cuando el sensor "S1" procesa una temperatura de 70 en el instante 7
    Entonces el sensor "S1" queda en estado NORMAL
    Y la última lectura emitió exactamente el evento "ALERTA_CERRADA" para "S1" en el instante 7

  Escenario: Zona de histéresis entre 75 °C y 80 °C conserva el estado actual
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 76          |
      | 2        | 78.5        |
      | 3        | 79.9        |
    Entonces el sensor "S1" permanece en estado NORMAL
    Y no se ha emitido ningún evento para "S1"
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 4        | 80          |
      | 5        | 81          |
      | 6        | 82          |
      | 7        | 76          |
      | 8        | 79.9        |
      | 9        | 75.1        |
    Entonces el sensor "S1" permanece en estado ALERTA
    Y el sensor "S1" registra 1 evento acumulado

  Escenario: Lecturas bajas en estado NORMAL no emiten eventos de cierre
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 20          |
      | 2        | 0           |
      | 3        | -40         |
    Entonces el sensor "S1" permanece en estado NORMAL
    Y el último instante aceptado del sensor "S1" es 3
    Y no se ha emitido ningún evento para "S1"

  Escenario: Secuencia completa de activación, interrupción y recuperación
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa la secuencia completa con el estado esperado:
      | instante | temperatura | estadoEsperado | eventoEsperado |
      | 1        | 80          | NORMAL         | ninguno        |
      | 2        | 82          | NORMAL         | ninguno        |
      | 3        | 79          | NORMAL         | ninguno        |
      | 4        | 80          | NORMAL         | ninguno        |
      | 5        | 81          | NORMAL         | ninguno        |
      | 6        | 83          | ALERTA         | ALERTA_ABIERTA |
      | 7        | 85          | ALERTA         | ninguno        |
      | 8        | 75          | ALERTA         | ninguno        |
      | 9        | 76          | ALERTA         | ninguno        |
      | 10       | 75          | ALERTA         | ninguno        |
      | 11       | 74          | NORMAL         | ALERTA_CERRADA |
    Entonces el sensor "S1" registra 2 eventos acumulados
