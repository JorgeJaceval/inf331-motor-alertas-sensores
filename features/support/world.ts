import { setWorldConstructor, World } from "@cucumber/cucumber";
import { MotorAlertas, type ResultadoLectura } from "../../src/index.ts";

export class MotorWorld extends World {
  motor!: MotorAlertas;
  motorSecundario?: MotorAlertas;
  ultimaLectura?: ResultadoLectura;
}

setWorldConstructor(MotorWorld);
