# language: es
Característica: Episodios sucesivos y aislamiento entre apertura y cierre
  Como operador de supervisión térmica
  Quiero que cada episodio de alerta comience una secuencia limpia tras abrirse o cerrarse
  Para que lecturas de un episodio anterior no contaminen el siguiente

  Escenario: La lectura que abre una alerta no cuenta para iniciar la recuperación
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 82          |
      | 4        | 75          |
    Entonces el sensor "S1" permanece en estado ALERTA
    Y el sensor "S1" registra 1 evento acumulado

  Escenario: La lectura que cierra una alerta no cuenta para la siguiente activación
    Dado que el sensor "S1" abrió una alerta con estas lecturas:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 82          |
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 4        | 75          |
      | 5        | 74          |
      | 6        | 80          |
      | 7        | 81          |
    Entonces el sensor "S1" permanece en estado NORMAL
    Y el sensor "S1" registra 2 eventos acumulados
    Cuando el sensor "S1" procesa una temperatura de 80 en el instante 8
    Entonces el sensor "S1" queda en estado ALERTA
    Y la última lectura emitió exactamente el evento "ALERTA_ABIERTA" para "S1" en el instante 8

  Escenario: Dos episodios completos sucesivos emiten aperturas y cierres alternados
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 82          |
      | 3        | 84          |
      | 4        | 75          |
      | 5        | 70          |
      | 6        | 81          |
      | 7        | 83          |
      | 8        | 85          |
      | 9        | 75          |
      | 10       | 75          |
    Entonces el sensor "S1" queda en estado NORMAL
    Y los eventos acumulados de "S1" son exactamente:
      | tipo           | instante |
      | ALERTA_ABIERTA | 3        |
      | ALERTA_CERRADA | 5        |
      | ALERTA_ABIERTA | 8        |
      | ALERTA_CERRADA | 10       |
