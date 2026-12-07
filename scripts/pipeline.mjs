import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getVenvPython } from "./setup-herramientas.mjs";

const root = process.cwd();
const venvPython = getVenvPython(root);

function parseCliArgs(argv) {
  let soloReporte = false;
  let guardarDir = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--solo-reporte") {
      soloReporte = true;
    } else if (arg === "--guardar") {
      guardarDir = argv[i + 1] ?? null;
      i += 1;
    } else {
      throw new Error(`Argumento no reconocido: ${arg}`);
    }
  }
  return { soloReporte, guardarDir };
}

function runCapture(cmd, args, label) {
  console.log(`\n=== ${label} ===`);
  const res = spawnSync(cmd, args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024
  });
  const combined = `${res.stdout ?? ""}${res.stderr ?? ""}`;
  if (combined.trim().length > 0) {
    process.stdout.write(combined.endsWith("\n") ? combined : `${combined}\n`);
  }
  return {
    status: res.status ?? 1,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
    combined
  };
}

function loadEdnAsJson(ednPath) {
  const script = [
    "import json, sys",
    "from pathlib import Path",
    "from mutator.edn import loads",
    "data = loads(Path(sys.argv[1]).read_text(encoding='utf-8'))",
    "print(json.dumps(data))"
  ].join("; ");
  const res = spawnSync(venvPython, ["-c", script, ednPath], {
    cwd: root,
    encoding: "utf8"
  });
  if (res.status !== 0) {
    throw new Error(`Error leyendo EDN ${ednPath}: ${res.stderr}`);
  }
  return JSON.parse(res.stdout);
}

function listMutateEdnFiles() {
  const mutateDir = path.join(root, ".metrics", "mutate");
  if (!fs.existsSync(mutateDir)) {
    return [];
  }
  const found = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith(".edn")) {
        found.push(full);
      }
    }
  }
  walk(mutateDir);
  return found.sort();
}

function summarizeAcceptance(jsonPath) {
  if (!fs.existsSync(jsonPath)) {
    return { aprobados: 0, totales: 0 };
  }
  const features = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  let totales = 0;
  let aprobados = 0;
  for (const feature of features) {
    for (const element of feature.elements ?? []) {
      if (element.type !== "scenario") {
        continue;
      }
      totales += 1;
      const steps = element.steps ?? [];
      const ok = steps.length > 0 && steps.every((s) => s.result?.status === "passed");
      if (ok) {
        aprobados += 1;
      }
    }
  }
  return { aprobados, totales };
}

function copyIfExists(src, dst) {
  if (!fs.existsSync(src)) {
    return;
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function saveEvidence(guardarDir, texts, resumen) {
  const dest = path.resolve(root, guardarDir);
  fs.mkdirSync(dest, { recursive: true });
  for (const [filename, content] of Object.entries(texts)) {
    fs.writeFileSync(path.join(dest, filename), content, "utf8");
  }
  copyIfExists(
    path.join(root, ".metrics", "aceptacion.json"),
    path.join(dest, "aceptacion.json")
  );
  copyIfExists(
    path.join(root, "coverage", "coverage-summary.json"),
    path.join(dest, "coverage-summary.json")
  );
  copyIfExists(
    path.join(root, "coverage", "lcov.info"),
    path.join(dest, "lcov.info")
  );
  copyIfExists(
    path.join(root, ".metrics", "crap.edn"),
    path.join(dest, "crap.edn")
  );
  copyIfExists(
    path.join(root, ".metrics", "dry.edn"),
    path.join(dest, "dry.edn")
  );
  const mutateDest = path.join(dest, "mutate");
  if (fs.existsSync(mutateDest)) {
    fs.rmSync(mutateDest, { recursive: true, force: true });
  }
  for (const file of listMutateEdnFiles()) {
    const rel = path.relative(path.join(root, ".metrics", "mutate"), file);
    copyIfExists(file, path.join(mutateDest, rel));
  }
  fs.writeFileSync(path.join(dest, "resumen.json"), `${JSON.stringify(resumen, null, 2)}\n`, "utf8");
  console.log(`\nEvidencia guardada en ${dest}`);
}

function main() {
  const { soloReporte, guardarDir } = parseCliArgs(process.argv.slice(2));
  if (!fs.existsSync(venvPython)) {
    console.error(`No existe ${venvPython}. Ejecuta primero: npm run setup:herramientas`);
    process.exit(1);
  }

  fs.mkdirSync(path.join(root, ".metrics"), { recursive: true });
  const texts = {};
  const fallos = [];

  const tscBin = path.join(root, "node_modules", "typescript", "bin", "tsc");
  const typecheckRes = runCapture(process.execPath, [tscBin, "--noEmit"], "1. Verificacion de tipos (tsc)");
  texts["typecheck.txt"] = typecheckRes.combined;
  if (typecheckRes.status !== 0) {
    fallos.push("typecheck fallo");
    if (!soloReporte) {
      printFailureSummary(fallos);
      process.exit(1);
    }
  }

  const cucumberBin = path.join(root, "node_modules", "@cucumber", "cucumber", "bin", "cucumber.js");
  const acceptJsonRel = ".metrics/aceptacion.json";
  const acceptJsonPath = path.join(root, ".metrics", "aceptacion.json");
  const acceptRes = runCapture(
    process.execPath,
    [
      "--import=tsx",
      cucumberBin,
      "--format",
      "summary",
      "--format",
      `json:${acceptJsonRel}`
    ],
    "2. Pruebas de aceptacion (Cucumber BDD)"
  );
  texts["aceptacion.txt"] = acceptRes.combined;
  const aceptacion = summarizeAcceptance(acceptJsonPath);
  if (acceptRes.status !== 0 || aceptacion.totales === 0 || aceptacion.aprobados !== aceptacion.totales) {
    fallos.push(`aceptacion fallo (${aceptacion.aprobados}/${aceptacion.totales})`);
    if (!soloReporte) {
      printFailureSummary(fallos);
      process.exit(1);
    }
  }

  const vitestBin = path.join(root, "node_modules", "vitest", "vitest.mjs");
  const covRes = runCapture(
    process.execPath,
    [vitestBin, "run", "--coverage", "--reporter=verbose"],
    "3. Pruebas unitarias, propiedades y cobertura (Vitest + V8)"
  );
  texts["cobertura.txt"] = covRes.combined;
  const covSummaryPath = path.join(root, "coverage", "coverage-summary.json");
  const coverageSummary = fs.existsSync(covSummaryPath)
    ? JSON.parse(fs.readFileSync(covSummaryPath, "utf8")).total
    : null;
  if (covRes.status !== 0 || !coverageSummary || !fs.existsSync(path.join(root, "coverage", "lcov.info"))) {
    fallos.push("pruebas unitarias o generacion de cobertura fallaron");
    if (!soloReporte) {
      printFailureSummary(fallos);
      process.exit(1);
    }
  }

  const crapRes = runCapture(
    venvPython,
    ["-m", "crapper", "--use-existing-coverage", "src"],
    "4. Complejidad y CRAP (crapper)"
  );
  texts["crap.txt"] = crapRes.combined;
  const crapData = fs.existsSync(path.join(root, ".metrics", "crap.edn"))
    ? loadEdnAsJson(path.join(root, ".metrics", "crap.edn"))
    : { entries: [] };
  const crapEntries = crapData.entries ?? [];
  const crapSinCobertura = crapEntries.filter((e) => e.coverage === null || e.coverage === undefined);
  const crapAltos = crapEntries.filter((e) => typeof e.crap === "number" && e.crap >= 10);
  if (crapRes.status !== 0 || crapEntries.length === 0 || crapSinCobertura.length > 0 || crapAltos.length > 0) {
    fallos.push(
      `crapper fallo: entradas=${crapEntries.length}, sinCobertura=${crapSinCobertura.length}, crap>=10=${crapAltos.length}`
    );
    if (!soloReporte) {
      printFailureSummary(fallos);
      process.exit(1);
    }
  }

  const dryerRes = runCapture(
    venvPython,
    ["-m", "dryer", "--threshold", "0.8", "--min-lines", "4", "--min-nodes", "20", "src"],
    "5. Duplicacion estructural (dryer, umbral=0.8, min-lines=4, min-nodes=20)"
  );
  texts["dryer.txt"] = dryerRes.combined;
  const dryData = fs.existsSync(path.join(root, ".metrics", "dry.edn"))
    ? loadEdnAsJson(path.join(root, ".metrics", "dry.edn"))
    : { candidates: [] };
  const dryCandidates = (dryData.candidates ?? []).filter((c) => (c.score ?? 0) >= 0.8);
  if (dryerRes.status !== 0) {
    fallos.push(`dryer fallo al ejecutarse (exit=${dryerRes.status})`);
    if (!soloReporte) {
      printFailureSummary(fallos);
      process.exit(1);
    }
  } else if (dryCandidates.length > 0) {
    fallos.push(`dryer detecto ${dryCandidates.length} candidato(s) con similitud >= 0.8`);
    if (!soloReporte) {
      printFailureSummary(fallos);
      process.exit(1);
    }
  }

  const mutateDir = path.join(root, ".metrics", "mutate");
  if (fs.existsSync(mutateDir)) {
    fs.rmSync(mutateDir, { recursive: true, force: true });
  }
  const mutRes = runCapture(
    venvPython,
    [
      "-m",
      "mutator",
      "--mutate-all",
      "--use-existing-coverage",
      "--verbose",
      "--test-command",
      "node scripts/run-tests.mjs",
      "src"
    ],
    "6. Mutation testing (mutator --mutate-all)"
  );
  texts["mutator.txt"] = mutRes.combined;

  const mutateFiles = listMutateEdnFiles();
  const mutateForms = [];
  for (const file of mutateFiles) {
    const data = loadEdnAsJson(file);
    for (const form of data.forms ?? []) {
      mutateForms.push(form);
    }
  }
  const mutResumen = mutateForms.reduce(
    (acc, f) => ({
      killed: acc.killed + (f.killed ?? 0),
      survived: acc.survived + (f.survived ?? 0),
      uncovered: acc.uncovered + (f.uncovered ?? 0),
      sites: acc.sites + (f.sites ?? 0)
    }),
    { killed: 0, survived: 0, uncovered: 0, sites: 0 }
  );

  if (
    mutRes.status !== 0 ||
    mutResumen.sites === 0 ||
    mutResumen.uncovered > 0 ||
    mutResumen.survived > 0
  ) {
    fallos.push(
      `mutator fallo (exit=${mutRes.status}): killed=${mutResumen.killed}, survived=${mutResumen.survived}, uncovered=${mutResumen.uncovered}, sites=${mutResumen.sites}`
    );
  }

  const resumen = {
    fecha: new Date().toISOString(),
    typecheckOk: typecheckRes.status === 0,
    aceptacion,
    cobertura: coverageSummary,
    crap: {
      totalFunciones: crapEntries.length,
      sinCobertura: crapSinCobertura.length,
      conCrapMayorIgual10: crapAltos.length,
      maxCrap: crapEntries.reduce((m, e) => Math.max(m, e.crap ?? 0), 0),
      entries: crapEntries
    },
    duplicacion: {
      umbral: 0.8,
      minLines: 4,
      minNodes: 20,
      candidatosPendientes: dryCandidates.length,
      candidates: dryCandidates
    },
    mutacion: {
      exitCode: mutRes.status,
      ...mutResumen,
      forms: mutateForms
    },
    fallos
  };

  if (guardarDir) {
    saveEvidence(guardarDir, texts, resumen);
  }

  console.log("\n=== Resumen del pipeline ===");
  console.log(`Aceptacion: ${aceptacion.aprobados}/${aceptacion.totales}`);
  if (coverageSummary) {
    console.log(
      `Cobertura V8: lines=${coverageSummary.lines.pct}% (${coverageSummary.lines.covered}/${coverageSummary.lines.total}), branches=${coverageSummary.branches.pct}% (${coverageSummary.branches.covered}/${coverageSummary.branches.total}), functions=${coverageSummary.functions.pct}%`
    );
  }
  console.log(
    `CRAP: ${crapEntries.length} funciones, >=10: ${crapAltos.length}, sin cobertura: ${crapSinCobertura.length}, max=${resumen.crap.maxCrap}`
  );
  console.log(`Duplicacion (>= 0.8): ${dryCandidates.length} candidatos`);
  console.log(
    `Mutacion: killed=${mutResumen.killed}, survived=${mutResumen.survived}, uncovered=${mutResumen.uncovered}, sites=${mutResumen.sites}`
  );

  if (fallos.length > 0) {
    printFailureSummary(fallos);
    process.exit(1);
  }
  console.log("\nPipeline completado sin incumplimientos.");
}

function printFailureSummary(fallos) {
  console.error("\nCriterios incumplidos:");
  for (const fallo of fallos) {
    console.error(`- ${fallo}`);
  }
}

main();
