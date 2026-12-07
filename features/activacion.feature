# language: es
Característica: Activación de alertas por lecturas consecutivas
  Como operador de supervisión térmica
  Quiero que un sensor pase a estado ALERTA solo tras tres lecturas válidas consecutivas de 80 °C o más
  Para evitar alarmas por lecturas altas aisladas

  Escenario: Un sensor recién registrado comienza en estado NORMAL sin eventos
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando consulto el estado del sensor "S1"
    Entonces el sensor "S1" permanece en estado NORMAL
    Y el último instante aceptado del sensor "S1" es ninguno
    Y el sensor "S1" registra 0 eventos acumulados

  Escenario: Dos lecturas altas consecutivas no abren alerta
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 85          |
    Entonces la última lectura fue aceptada
    Y el sensor "S1" permanece en estado NORMAL
    Y la última lectura no emitió ningún evento
    Y el sensor "S1" registra 0 eventos acumulados

  Escenario: Tres lecturas consecutivas exactamente en 80 °C abren una alerta
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 80          |
      | 3        | 80          |
    Entonces la última lectura fue aceptada
    Y el sensor "S1" queda en estado ALERTA
    Y la última lectura emitió exactamente el evento "ALERTA_ABIERTA" para "S1" en el instante 3
    Y el sensor "S1" registra 1 evento acumulado

  Escenario: Una lectura normal interrumpe la activación
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 79          |
      | 4        | 80          |
      | 5        | 82          |
    Entonces el sensor "S1" permanece en estado NORMAL
    Y no se ha emitido ningún evento para "S1"
    Cuando el sensor "S1" procesa una temperatura de 80 en el instante 6
    Entonces el sensor "S1" queda en estado ALERTA
    Y la última lectura emitió exactamente el evento "ALERTA_ABIERTA" para "S1" en el instante 6

  Escenario: Una lectura apenas por debajo de 80 °C reinicia la racha de activación
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 79.9        |
      | 4        | 80          |
      | 5        | 84          |
    Entonces el sensor "S1" permanece en estado NORMAL
    Y no se ha emitido ningún evento para "S1"

  Escenario: Lecturas altas prolongadas en estado ALERTA no emiten aperturas duplicadas
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 82          |
      | 3        | 85          |
      | 4        | 90          |
      | 5        | 110         |
      | 6        | 150         |
    Entonces el sensor "S1" queda en estado ALERTA
    Y la última lectura no emitió ningún evento
    Y el sensor "S1" registra 1 evento acumulado

  Escenario: Un intervalo largo entre lecturas válidas no reinicia la activación
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 10000    | 81          |
      | 500000   | 80          |
    Entonces el sensor "S1" queda en estado ALERTA
    Y la última lectura emitió exactamente el evento "ALERTA_ABIERTA" para "S1" en el instante 500000
