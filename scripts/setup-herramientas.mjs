import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const venvDir = path.join(root, ".venv");

function findSystemPython() {
  const candidates = process.platform === "win32" ? ["python", "py"] : ["python3", "python"];
  for (const cmd of candidates) {
    const res = spawnSync(cmd, ["--version"], { encoding: "utf8" });
    if (res.status === 0) {
      return cmd;
    }
  }
  throw new Error("No se encontro un interprete de Python 3.11+ en PATH.");
}

export function getVenvPython(baseDir = root) {
  return process.platform === "win32"
    ? path.join(baseDir, ".venv", "Scripts", "python.exe")
    : path.join(baseDir, ".venv", "bin", "python");
}

function runOrFail(cmd, args) {
  const res = spawnSync(cmd, args, { cwd: root, stdio: "inherit" });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isDirect) {
  const venvPython = getVenvPython();
  if (!fs.existsSync(venvPython)) {
    const sysPython = findSystemPython();
    console.log(`Creando entorno virtual en ${venvDir} con ${sysPython}...`);
    runOrFail(sysPython, ["-m", "venv", venvDir]);
  }
  console.log("Instalando crapper, dryer y mutator desde requirements-tools.txt...");
  runOrFail(venvPython, ["-m", "pip", "install", "--upgrade", "pip"]);
  runOrFail(venvPython, ["-m", "pip", "install", "-r", path.join(root, "requirements-tools.txt")]);
  console.log("Herramientas instaladas.");
}
