# language: es
Característica: Validación de entradas y ausencia de efectos ante rechazos
  Como sistema de supervisión determinista
  Quiero rechazar sensores desconocidos, instantes inválidos y temperaturas inválidas o fuera de rango
  Para que ninguna entrada corrupta altere el estado del motor

  Escenario: Se rechaza una lectura de un sensor no registrado
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S2" procesa una temperatura de 85 en el instante 1
    Entonces la última lectura fue rechazada por "SENSOR_NO_REGISTRADO"
    Y la última lectura no emitió ningún evento
    Y el sensor "S1" permanece en estado NORMAL
    Y el último instante aceptado del sensor "S1" es ninguno

  Escenario: La primera lectura aceptada de un sensor puede tener instante cero
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa una temperatura de 80 en el instante 0
    Entonces la última lectura fue aceptada
    Y el último instante aceptado del sensor "S1" es 0

  Esquema del escenario: Se rechazan instantes inválidos sin conversión implícita
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa el instante bruto <instante> y la temperatura bruta 25
    Entonces la última lectura fue rechazada por "INSTANTE_INVALIDO"
    Y la última lectura no emitió ningún evento
    Y el último instante aceptado del sensor "S1" es ninguno

    Ejemplos:
      | instante |
      | -1       |
      | 1.5      |
      | NaN      |
      | Infinity |
      | "5"      |
      | true     |
      | false    |
      | null     |

  Escenario: Se aceptan las temperaturas en los límites exactos -40 °C y 150 °C
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa una temperatura de -40 en el instante 1
    Entonces la última lectura fue aceptada
    Y el último instante aceptado del sensor "S1" es 1
    Cuando el sensor "S1" procesa una temperatura de 150 en el instante 2
    Entonces la última lectura fue aceptada
    Y el último instante aceptado del sensor "S1" es 2
    Y el sensor "S1" permanece en estado NORMAL

  Esquema del escenario: Se rechazan temperaturas inválidas o fuera del rango permitido
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa el instante bruto 1 y la temperatura bruta <temperatura>
    Entonces la última lectura fue rechazada por "TEMPERATURA_INVALIDA"
    Y la última lectura no emitió ningún evento
    Y el último instante aceptado del sensor "S1" es ninguno

    Ejemplos:
      | temperatura |
      | -40.1       |
      | 150.1       |
      | NaN         |
      | Infinity    |
      | -Infinity   |
      | "80"        |
      | true        |
      | false       |
      | null        |

  Escenario: Una lectura rechazada no interrumpe la activación ni avanza el tiempo aceptado
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
    Y el sensor "S1" procesa una temperatura de 200 en el instante 10
    Entonces la última lectura fue rechazada por "TEMPERATURA_INVALIDA"
    Y el último instante aceptado del sensor "S1" es 2
    Cuando el sensor "S1" procesa una temperatura de 82 en el instante 3
    Entonces la última lectura fue aceptada
    Y el sensor "S1" queda en estado ALERTA
    Y la última lectura emitió exactamente el evento "ALERTA_ABIERTA" para "S1" en el instante 3

  Escenario: Una lectura rechazada durante la recuperación no interrumpe el cierre
    Dado que el sensor "S1" abrió una alerta con estas lecturas:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 82          |
    Cuando el sensor "S1" procesa una temperatura de 75 en el instante 4
    Y el sensor "S1" procesa una temperatura de -45 en el instante 5
    Entonces la última lectura fue rechazada por "TEMPERATURA_INVALIDA"
    Y el último instante aceptado del sensor "S1" es 4
    Cuando el sensor "S1" procesa una temperatura de 75 en el instante 6
    Entonces la última lectura fue aceptada
    Y el sensor "S1" queda en estado NORMAL
    Y la última lectura emitió exactamente el evento "ALERTA_CERRADA" para "S1" en el instante 6

  Escenario: Una entrada con múltiples infracciones se rechaza con un motivo válido y sin efectos
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa una temperatura de 80 en el instante 1
    Y el sensor "NO_EXISTE" procesa el instante bruto -5 y la temperatura bruta 999
    Entonces la última lectura fue rechazada con un motivo válido
    Y la última lectura no emitió ningún evento
    Y el sensor "S1" permanece en estado NORMAL
    Y el último instante aceptado del sensor "S1" es 1
