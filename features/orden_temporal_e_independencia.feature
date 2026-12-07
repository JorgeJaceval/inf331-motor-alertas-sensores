# language: es
Característica: Orden temporal por sensor e independencia entre sensores e instancias
  Como operador de múltiples equipos
  Quiero que cada sensor valide su orden temporal sin interferir con otros sensores ni instancias
  Para garantizar resultados deterministas y aislados

  Escenario: Se rechaza un instante repetido después de aceptarse el instante cero
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa una temperatura de 80 en el instante 0
    Y el sensor "S1" procesa una temperatura de 81 en el instante 0
    Entonces la última lectura fue rechazada por "ORDEN_TEMPORAL_INVALIDO"
    Y el último instante aceptado del sensor "S1" es 0
    Y el sensor "S1" permanece en estado NORMAL

  Escenario: Se rechaza un instante anterior al último aceptado sin cortar la racha
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 5        | 80          |
      | 10       | 81          |
    Y el sensor "S1" procesa una temperatura de 10 en el instante 4
    Entonces la última lectura fue rechazada por "ORDEN_TEMPORAL_INVALIDO"
    Y el último instante aceptado del sensor "S1" es 10
    Cuando el sensor "S1" procesa una temperatura de 80 en el instante 11
    Entonces la última lectura fue aceptada
    Y el sensor "S1" queda en estado ALERTA
    Y la última lectura emitió exactamente el evento "ALERTA_ABIERTA" para "S1" en el instante 11

  Escenario: Dos sensores distintos pueden recibir lecturas en el mismo instante
    Dado un motor inicializado con los sensores "S1" y "S2"
    Cuando el sensor "S1" procesa una temperatura de 80 en el instante 1
    Y el sensor "S2" procesa una temperatura de 20 en el instante 1
    Entonces la última lectura fue aceptada
    Y el último instante aceptado del sensor "S1" es 1
    Y el último instante aceptado del sensor "S2" es 1

  Escenario: Lecturas intercaladas mantienen independientes los estados de cada sensor
    Dado un motor inicializado con los sensores "S1" y "S2"
    Cuando el sensor "S1" procesa una temperatura de 80 en el instante 1
    Y el sensor "S2" procesa una temperatura de 20 en el instante 2
    Y el sensor "S1" procesa una temperatura de 81 en el instante 3
    Y el sensor "S2" procesa una temperatura de 22 en el instante 4
    Y el sensor "S2" procesa una temperatura de 25 en el instante 5
    Y el sensor "S1" procesa una temperatura de 82 en el instante 6
    Entonces el sensor "S1" queda en estado ALERTA
    Y el sensor "S1" registra 1 evento acumulado
    Y el sensor "S2" permanece en estado NORMAL
    Y el sensor "S2" registra 0 eventos acumulados

  Escenario: Dos instancias del motor son independientes entre sí
    Dado un motor principal con el sensor "S1" y un motor secundario con el sensor "S1"
    Cuando el motor principal procesa para "S1" estas lecturas:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
      | 3        | 82          |
    Y el motor secundario procesa para "S1" una temperatura de 80 en el instante 1
    Entonces en el motor principal el sensor "S1" queda en estado ALERTA
    Y en el motor secundario el sensor "S1" permanece en estado NORMAL

  Escenario: Consultar el estado no altera las futuras transiciones ni expone estado mutable
    Dado un sensor "S1" registrado y en estado NORMAL
    Cuando el sensor "S1" procesa estas lecturas en el orden indicado:
      | instante | temperatura |
      | 1        | 80          |
      | 2        | 81          |
    Y consulto y manipulo externamente la copia de estado del sensor "S1"
    Y el sensor "S1" procesa una temperatura de 82 en el instante 3
    Entonces el sensor "S1" queda en estado ALERTA
    Y la última lectura emitió exactamente el evento "ALERTA_ABIERTA" para "S1" en el instante 3
    Y el sensor "S1" registra 1 evento acumulado
