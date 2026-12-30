/**
 * @file The texts in Spanish. The menu orders ("Actualizar"), progress says what is happening
 * ("Actualizando") and the end line says what is left ("actualizado").
 */
import type { Catalog } from "./catalog.js";

/**
 * A list of names, joined with commas.
 * @param names - The names.
 * @returns The list.
 */
const list = (names: string[]): string => names.join(", ");

/** The texts in Spanish. */
export const es: Catalog = {
  steps: {
    "runner-finish": ({ left }) => ({
      menu: `Terminar el paso a .agents/runner.json: quitar ${list(left)}`,
      doing: "Terminando el paso a .agents/runner.json…",
      done: left.length === 0 ? "Paso a .agents/runner.json: no quedó nada que se pudiera quitar en esta corrida" : `Paso a .agents/runner.json terminado: sin ${list(left)}`,
    }),
    "runner-change": ({ from, to, tools }) => ({
      menu: `Cambiar el ejecutor de ${from} a ${to} y reescribir hooks y atajos: ${list(tools)}`,
      doing: `Cambiando el ejecutor de ${from} a ${to}…`,
      done: `Ejecutor cambiado de ${from} a ${to}: ${list(tools)}`,
    }),
    "runner-rewrite": ({ runner, tools }) => ({
      menu: `Reescribir con el ejecutor ${runner} los hooks y atajos: ${list(tools)}`,
      doing: `Reescribiendo hooks y atajos con el ejecutor ${runner}…`,
      done: `Hooks y atajos reescritos con el ejecutor ${runner}: ${list(tools)}`,
    }),
    "runner-migrate": ({ runner, tools }) => ({
      menu: `Pasar las herramientas a .agents/runner.json con el ejecutor ${runner}: ${list(tools)}`,
      doing: `Pasando las herramientas a .agents/runner.json con el ejecutor ${runner}…`,
      done: `Herramientas en .agents/runner.json con el ejecutor ${runner}: ${list(tools)}`,
    }),
    "skills-manager-create": ({ version }) => ({
      menu: `Crear package.json con skills-manager ${version}`,
      doing: `Creando package.json con skills-manager ${version}…`,
      done: `package.json creado con skills-manager ${version}`,
    }),
    "skills-manager-add": ({ version }) => ({
      menu: `Agregar skills-manager ${version} a package.json`,
      doing: `Agregando skills-manager ${version} a package.json…`,
      done: `skills-manager ${version} agregado a package.json`,
    }),
    "skills-manager-bump": ({ from, to }) => ({
      menu: `Subir skills-manager ${from} → ${to}, el mínimo de agent-kitchen`,
      doing: `Subiendo skills-manager de ${from} a ${to}…`,
      done: `skills-manager subido de ${from} a ${to}`,
    }),
    "skills-manager-pin": ({ version }) => ({
      menu: `Fijar skills-manager ${version} en .agents/runner.json, con su hook session-notice`,
      doing: `Fijando skills-manager ${version}…`,
      done: `skills-manager ${version} fijado en .agents/runner.json, con su hook session-notice`,
    }),
    "skills-manager-update": ({ from, to }) => ({
      menu: `Actualizar skills-manager ${from} → ${to}, con su hook session-notice`,
      doing: `Actualizando skills-manager de ${from} a ${to}…`,
      done: `skills-manager actualizado de ${from} a ${to}, con su hook session-notice`,
    }),
    "flow-install": ({ version }) => ({
      menu: `Instalar issue-flow ${version}: config del flujo, hooks y scripts`,
      doing: `Instalando issue-flow ${version}…`,
      done: `issue-flow ${version} instalado: config del flujo, hooks y scripts`,
    }),
    "flow-update": ({ from, to }) => ({
      menu: `Actualizar issue-flow ${from} → ${to}, con sus hooks y sus skills`,
      doing: `Actualizando issue-flow de ${from} a ${to}…`,
      done: `issue-flow actualizado de ${from} a ${to}, con sus hooks y sus skills`,
    }),
    "flow-repair": ({ version }) => ({
      menu: `Reparar issue-flow ${version}: hooks y $schema`,
      doing: `Reparando issue-flow ${version}…`,
      done: `issue-flow ${version} reparado: hooks y $schema`,
    }),
    "flow-skills": ({ version }) => ({
      menu: `Poner las skills del flujo en v${version}, la versión de issue-flow`,
      doing: `Poniendo las skills del flujo en v${version}…`,
      done: `Skills del flujo en v${version}, la versión de issue-flow`,
    }),
    "flow-labels": ({ missing }) => ({
      menu: `Crear en GitHub los labels que faltan: ${list(missing)}`,
      doing: `Creando en GitHub los labels que faltan: ${list(missing)}…`,
      done: `Labels creados en GitHub: ${list(missing)}`,
    }),
    "github-rest-bump": ({ from, to, flow }) => ({
      menu: `Subir github-rest ${from} → ${to}, el mínimo de issue-flow ${flow}`,
      doing: `Subiendo github-rest de ${from} a ${to}…`,
      done: `github-rest subido de ${from} a ${to}, el mínimo de issue-flow ${flow}`,
    }),
    "cloud-install": ({ version }) => ({
      menu: `Instalar agent-cloud-kit ${version ?? "1.x"}: prepara las sesiones en la nube de Claude`,
      doing: `Instalando agent-cloud-kit ${version ?? "1.x"}…`,
      done: `agent-cloud-kit ${version ?? "1.x"} instalado: prepara las sesiones en la nube de Claude`,
    }),
    "cloud-update": ({ from, to, config }) => ({
      menu: `Actualizar agent-cloud-kit ${from ?? "?"} → ${to} (la versión que fija ${config})`,
      doing: `Actualizando agent-cloud-kit de ${from ?? "?"} a ${to}…`,
      done: `agent-cloud-kit actualizado de ${from ?? "?"} a ${to} en ${config}`,
    }),
    "guard-install": ({ version }) => ({
      menu: `Instalar claude-repo-guard ${version ?? "(main)"}: modo auto con sandbox, y un documento de qué protege`,
      doing: `Instalando claude-repo-guard ${version ?? "(main)"}…`,
      done: `claude-repo-guard ${version ?? "(main)"} instalado: modo auto con sandbox, y un documento de qué protege`,
    }),
    "guard-update": ({ from, to, protect }) => ({
      menu: `Actualizar claude-repo-guard ${from ?? "?"} → ${to}${protect.length === 0 ? "" : `: Claude no podrá editar ${protect.join(", ")} (lo cambia una persona)`}`,
      doing: `Actualizando claude-repo-guard de ${from ?? "?"} a ${to}…`,
      done: `claude-repo-guard actualizado de ${from ?? "?"} a ${to}`,
    }),
    "guard-adjust": ({ protect }) => ({
      menu: protect.length === 0 ? "Ajustar claude-repo-guard a lo que necesita el flujo de issues" : `Ajustar claude-repo-guard: Claude no podrá editar ${protect.join(", ")} (lo cambia una persona)`,
      doing: protect.length === 0 ? "Ajustando claude-repo-guard al flujo de issues…" : "Ajustando claude-repo-guard…",
      done: protect.length === 0 ? "claude-repo-guard ajustado a lo que necesita el flujo de issues" : "claude-repo-guard ajustado a lo que necesita el repo",
    }),
    "skills-install": ({ count, catalogs }) => ({
      menu: `Instalar ${count} skills de ${catalogs.join(" y ")}`,
      doing: `Instalando ${count} skills de ${catalogs.join(" y ")}…`,
      done: `${count} skills instaladas de ${catalogs.join(" y ")}`,
    }),
    "skills-update": ({ catalog, from, to, names }) => ({
      menu: `Actualizar skills de ${catalog} ${from} → v${to}: ${list(names)}`,
      doing: `Actualizando skills de ${catalog} de ${from} a v${to}…`,
      done: `Skills de ${catalog} actualizadas a v${to}: ${list(names)}`,
    }),
    "skills-add": ({ names }) => ({
      menu: `Agregar skills nuevas (${names.length}): ${list(names)}`,
      doing: `Agregando skills nuevas: ${list(names)}…`,
      done: `Skills nuevas agregadas: ${list(names)}`,
    }),
    "skills-link": () => ({
      menu: "Enlazar las skills en .claude/skills, donde Claude las busca",
      doing: "Enlazando las skills en .claude/skills…",
      done: "Skills enlazadas en .claude/skills",
    }),
    "topics-setup": ({ version }) => ({
      menu: `Preparar los temas con issue-flow ${version}: docs/topics/, la CI y el hook de push`,
      doing: `Preparando los temas con issue-flow ${version}…`,
      done: `Temas preparados con issue-flow ${version}`,
    }),
    "topics-register": ({ version }) => ({
      menu: `Registrar dónde está el repo con issue-flow ${version}: solo escribe en este computador, nada en el repo`,
      doing: `Registrando dónde está el repo con issue-flow ${version}…`,
      done: `Repo registrado en este computador con issue-flow ${version}`,
    }),
    "agents-md": ({ rule, claudeImport }) => {
      const files = [...(rule ? ["AGENTS.md"] : []), ...(claudeImport ? ["CLAUDE.md"] : [])].join(", ");
      if (!rule)
        return {
          menu: `Agregar @AGENTS.md a CLAUDE.md, para que Claude Code lea AGENTS.md: ${files}`,
          doing: "Agregando @AGENTS.md a CLAUDE.md…",
          done: "@AGENTS.md agregado a CLAUDE.md: Claude Code lee AGENTS.md",
        };
      const also = claudeImport ? " (y @AGENTS.md en CLAUDE.md)" : "";
      return {
        menu: `Agregar a AGENTS.md la regla de versiones instaladas${also}: ${files}`,
        doing: `Agregando a AGENTS.md la regla de versiones instaladas${also}…`,
        done: `Regla de versiones instaladas agregada a AGENTS.md${also}`,
      };
    },
    "linter-rules": ({ version }) => ({
      menu: `Sumar al linter las reglas contra atajos sin explicar (@ramon-sg/eslint-plugin ${version}); pueden dar errores en código que ya existe`,
      doing: "Sumando al linter las reglas contra atajos sin explicar…",
      done: `Reglas contra atajos sin explicar sumadas al linter (@ramon-sg/eslint-plugin ${version})`,
    }),
    "board-install": ({ version }) => ({
      menu: `Dejar el panel de temas ${version} en segundo plano en este Mac`,
      doing: `Dejando el panel de temas ${version} en segundo plano…`,
      done: `Panel de temas ${version} en segundo plano; arranca con tu sesión. Para detenerlo: npx topics-board service remove`,
    }),
    "board-update": ({ from, to }) => ({
      menu: `Actualizar el panel de temas ${from ?? "?"} → ${to}`,
      doing: `Actualizando el panel de temas a ${to}…`,
      done: `Panel de temas actualizado a ${to}`,
    }),
    "board-app": ({ version }) => ({
      menu: `Instalar la app del panel ${version} en ~/Applications`,
      doing: `Armando la app del panel ${version} (descarga unos 120 MB)…`,
      done: `App del panel ${version} instalada en ~/Applications: Topics Board`,
    }),
    "scripts-group": () => ({
      menu: 'Juntar en package.json los comandos de estas herramientas bajo "// --- Agent Kitchen ---", con los del panel si el repo tiene temas (board:start, board:start:background, board:stop, board:status)',
      doing: "Juntando los comandos de las herramientas en package.json…",
      done: 'Comandos de las herramientas juntos en package.json, bajo "// --- Agent Kitchen ---"',
    }),
    "install-deps": ({ manager }) => ({
      menu: `Instalar las dependencias con ${manager}`,
      doing: `Instalando las dependencias con ${manager}…`,
      done: `Dependencias instaladas con ${manager}`,
    }),
  },
  fresh: " (nueva)",
  failed: (menu) => `Falló: ${menu}`,
  duration: (ms) => {
    if (ms < 10_000) return `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
    const seconds = Math.round(ms / 1000);
    return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min${seconds % 60 === 0 ? "" : ` ${seconds % 60} s`}`;
  },
  still: (elapsed) => `  … sigue (${elapsed})`,
  checking: "Revisando el repo y las últimas versiones…",
  upToDate: "Todo al día: no hay nada que instalar ni actualizar.",
  allSet: "Todo al día.",
  onlyOptional: (menus) => `Opcional, para elegir en una terminal: ${menus.join("; ")}.`,
  suggested: (dryRun) => `Pasos sugeridos${dryRun ? "" : " (para hacerlos, corre agent-kitchen apply en una terminal, o con --yes)"}:`,
  summary: (failed) => (failed.length === 0 ? "Listo." : `Terminó, pero fallaron: ${failed.join("; ")}.`),
  next: (failedInstall) => `Falta: ${failedInstall === null ? "" : `corre '${failedInstall} install', `}revisa el diff y haz commit.`,
  cloudNext: "Siguiente paso para la nube:",
  cloudAsk: "¿Preparo este repo para la nube de Claude al terminar? Te hará sus propias preguntas y abrirá Claude.",
  cloudStarting: "Ahora, la nube:",
  repoUpToDate: "El repo está al día.",
  scriptsTaken: (names) => `el repo ya usa ${list(names)} para otra cosa: se queda como está. El panel también se abre con 'npx topics-board serve'`,
  computer: {
    later: "Después te pregunto por lo que falta en este Mac: el panel en segundo plano, su link y su app.",
    askPanel: "¿Dejo el panel de temas en segundo plano en este Mac? Queda siempre abierto y arranca con tu sesión. Si no, lo abres cuando quieras con el comando board:start.",
    askUpdate: (from, to, app) => `¿Actualizo el panel de temas${app ? " y su app" : ""} de este Mac? Tienes ${from}, hay ${to}.${app ? " Cierra la app antes de seguir." : ""}`,
    askLink: "¿Publico el panel en tu red de Tailscale, para abrirlo desde el iPhone? Solo entras tú. Si tu red usa HTTPS, el nombre de este Mac queda en registros públicos.",
    askApp: "¿Instalo también el panel como app, con su ícono? Descarga unos 120 MB y ocupa unos 250 MB.",
    remembered: "Lo que dijiste que no, no lo pregunto más en este Mac. Para que te pregunte todo de nuevo: npx agent-kitchen apply --ask-again",
    heading: "En este Mac:",
    linkHeading: "Link del panel para el iPhone",
    leftToYou: "Te queda a ti:",
    noGh: "falta gh, que el panel y las skills usan para GitHub: instálalo desde https://cli.github.com y corre 'gh auth login'",
    noGhSession: "gh no tiene sesión: corre 'gh auth login'",
    noTailscale: "para abrir el panel desde el iPhone, instala Tailscale en los dos con la misma cuenta, con su comando 'tailscale' en este Mac, y corre 'npx agent-kitchen apply'",
  },
  undecided: (names) => `Pieza nueva sin decisión: ${list(names)}. Corre agent-kitchen apply en una terminal para elegir.`,
  ownSkillsKept: (names) => `Se dejan fuera las skills que el repo ya tiene como propias: ${list(names)}. Para reemplazarlas, corre agent-kitchen apply en una terminal.`,
  saved: (file, commits) => `Guardé qué piezas usa el repo en ${file}${commits ? "" : "; commitéalo"}.`,
  noSteps: (why, wrote) => {
    if (why === "leave") return wrote ? "No corrí ningún paso; solo guardé qué piezas usa el repo." : "No se cambió nada.";
    return wrote ? "No elegiste pasos; solo guardé qué piezas usa el repo." : "No elegiste nada; no se cambió nada.";
  },
  nothingChanged: "No se cambió nada.",
  runnerWillWrite: (file, runner) => `Repo nuevo: la corrida real creará ${file} con el ejecutor ${runner}; lo que sigue ya es en ese modo.`,
  runnerIgnored: (why) => `--runner no tuvo efecto: ${why}.`,
  runnerIgnoredSkipped: "la pieza runner está fuera de esta corrida",
  runnerIgnoredNone: "el repo no tiene herramientas que pasar a .agents/runner.json",
  runnerLeft: (file) => `${file} es nuevo y quedó sin commit; inclúyelo en el commit.`,
  runnerWritten: (file, runner) => `Repo nuevo: escribí ${file} con el ejecutor ${runner}; todas las herramientas se instalan con él.`,
  nothingChangedWarning: "no se cambió nada.",
  cloning: (base) => `Trabajo en una copia temporal de origin/${base}; tu rama y tus archivos no se tocan.`,
  changes: "Cambios del PR:",
  noChanges: "No cambió ningún archivo: no hay PR que abrir.",
  prNotOpened: (why, clone) => {
    const reason = { step: "No abrí el PR porque algún paso falló.", install: "No abrí el PR porque falló el install.", git: "" }[why];
    return `${reason === "" ? "" : `${reason} `}Los cambios quedan en la copia temporal ${clone}; bórrala con rm -rf cuando termines.`;
  },
  status: {
    heading: "Este repo tiene:",
    offByRepo: "fuera por decisión del repo",
    changePieces: (file) => `Para cambiar qué piezas usa el repo: agent-kitchen apply --pieces (o edita ${file}).`,
  },
  here: {
    dirty: (changed) => `ya tienes cambios sin commit (${changed.length === 1 ? changed[0] : `${changed.length} archivos`}); los de apply se mezclarán con ellos.`,
    behind: (commits) => `tu rama está ${commits} ${commits === 1 ? "commit" : "commits"} atrás de origin, según el último fetch; corre git pull antes, o usa --pr.`,
  },
  cli: {
    usage: (pieces) => `Uso:
  agent-kitchen apply [--yes | --dry-run] [--pr | --here] [--verbose] [--skip <pieza>,...] [--runner bun|node]
  agent-kitchen apply --pieces [--pr | --here]
  agent-kitchen apply --ask-again [--pr | --here]
  agent-kitchen doctor

agent-kitchen revisa cada pieza de las herramientas de agentes del repo (${pieces.join(", ")}),
muestra qué tiene el repo y la última versión de cada una, y apply ofrece instalar lo que falta
y actualizar lo que está atrasado. En una terminal pregunta una vez: hacer todo lo sugerido,
o elegir los pasos y las skills. --yes hace lo sugerido sin preguntar; sin terminal solo lo
muestra. --verbose muestra la salida de cada herramienta. --runner bun|node cambia el ejecutor
de las herramientas del repo (en .agents/runner.json; en un repo sin él, lo pasa ahí con ese ejecutor).
--pr trabaja en una copia temporal de origin/<base> recién bajada, sin tocar tu rama: instala
las dependencias, hace el commit, sube una rama nueva a origin y abre un PR en draft. --here
trabaja en la rama actual y deja los cambios sin commit; si los pasos cambiaron package.json, corre
el install. En una terminal, sin ninguna de las dos, pregunta; con --yes o sin terminal, usa
--here. apply --pieces elige qué piezas usa el repo y lo guarda en .agents/kitchen.json
(en una terminal, sin --yes ni --dry-run). Córrelo en la copia principal del
repo, desde tu terminal. Sin subcomando hace lo mismo que apply, por ahora.

En un Mac y en una terminal, apply también ofrece el panel de temas, su link para el iPhone y su
app. Un no se recuerda para todos los repos. --yes nunca instala nada de eso.

--ask-again vuelve a preguntar todo lo que dejaste fuera con un no, del repo y de este Mac.
Lo ya instalado queda igual.

doctor corre las revisiones de cada pieza en la versión del repo, sin cambiar nada.

Idioma: --lang es|en, o la variable AGENT_KITCHEN_LANG; por defecto, español. El commit y el PR
de --pr quedan siempre en español.`,
    handOver: (latest, own) => `agent-kitchen: uso ${latest}, la última (esta es ${own}).`,
    noCommand: (words) => `no existe el comando ${words}.`,
    doctorNoOptions: "doctor no lleva opciones, salvo --lang.",
    runnerValue: (value) => `--runner espera bun o node: ${value}`,
    commitGone: "--commit ya no existe: usa --pr para abrir un PR desde una copia de origin, o --here para dejar los cambios sin commit en la rama actual.",
    bare: "agent-kitchen: usa 'agent-kitchen apply'; sin subcomando dejará de instalar en una versión mayor.",
    lang: (source, value) => `${source} espera es o en: ${value}`,
    unknownPiece: (name, all) => `no existe la pieza ${name}; son ${all.join(", ")}.`,
    yesAndDryRun: "usa --yes o --dry-run, no los dos.",
    prAndHere: "usa --pr o --here, no los dos.",
    piecesAlone: "usa --pieces solo, sin --yes ni --dry-run.",
    piecesNeedsTerminal: "--pieces pregunta qué piezas usa el repo; córrelo en una terminal.",
    askAgainAlone: "usa --ask-again sin --yes, --dry-run ni --pieces.",
    askAgainNeedsTerminal: "--ask-again vuelve a preguntar todo; córrelo en una terminal.",
    prNeedsOrigin: "--pr necesita un remoto origin, y este repo no tiene. Usa --here.",
    stopped: "No pude seguir",
  },
  menu: {
    keys: { move: "moverse", mark: "marcar", next: "seguir", choose: "elegir", space: "Espacio:" },
    whatNow: "¿Qué hago?",
    all: (count) => `Todo lo sugerido (${count} ${count === 1 ? "paso" : "pasos"})`,
    recommended: "recomendado",
    pick: "Elegir qué hacer",
    leave: "Salir sin cambiar nada",
    nothing: "Nada de esto",
    yes: "Sí",
    no: "No",
    whichSteps: "¿Qué pasos hago?",
    whichPieces: "¿Qué piezas usa este repo?",
    whichSkills: "¿Qué skills instalo?",
    replace: (own) => `El repo ya tiene su propia versión de: ${own.join(", ")}. ¿Las reemplazo por las del catálogo? Su project.md se conserva.`,
    replaceYes: "Sí, reemplazar",
    replaceNo: "No, dejarlas fuera",
    where: "¿Dónde aplico los cambios?",
    inPr: "En un PR nuevo",
    inPrHint: (base) => `recomendado · parte de origin/${base}, no toca tu rama ni tus archivos`,
    inHere: "En la rama actual, sin commit",
    inHereHint: "los revisas con git diff y haces commit tú",
    noBun: "Bun no está instalado. ¿Con qué corro las herramientas de este repo?",
    useNode: "Con Node (npx)",
    useNodeHint: "puedes pasar a Bun después con \"runner\": \"bun\" en .agents/runner.json",
    leaveNoBun: "Salir; instalo Bun y vuelvo",
  },
  doctor: {
    allOk: "Ninguna revisión falló.",
    failed: (count) => (count === 1 ? "Falló 1 revisión." : `Fallaron ${count} revisiones.`),
  },
  repo: {
    outside: (command) => `corre ${command} dentro del repo.`,
    worktree: (command, main) => `corre ${command} en la copia principal, ${main}, no en un worktree.`,
    badJson: (path, why) => `${path} no es JSON válido (${why}); arréglalo y corre otra vez.`,
    notObject: (path) => `${path} no es un objeto JSON; arréglalo y corre otra vez.`,
    noPackage: "no hay package.json.",
    notBoolean: (file, name) => `${file}: "${name}" no es true ni false; se trata como sin decisión.`,
  },
  pr: {
    noOrigin: "--pr necesita un remoto origin, y este repo no tiene.",
    gitStatus: (error) => `no pude leer git status: ${error}`,
    fetch: "no pude bajar origin con git fetch; revisa la conexión o las credenciales y corre otra vez.",
    noBranch: (base) => `origin no tiene la rama ${base}.`,
    clone: (error) => `no pude preparar la copia temporal: ${error}`,
    noRestVersion: (name) => `no sé qué versión de ${name} usar.`,
    restSilent: "github-rest falló sin decir por qué.",
    commit: "No pude hacer el commit.",
    push: (branch) => `No pude subir la rama ${branch} a origin.`,
    open: (branch, error) => `La rama ${branch} está en origin, pero no pude abrir el PR: ${error}`,
    byHand: "Para abrirlo a mano:",
    opened: "PR en draft abierto.",
  },
  pieces: {
    common: {
      notInstalled: "no instalado",
      upToDate: (version) => `${version}, al día`,
      behind: (version, latest) => `${version}, hay ${latest}`,
      npmDown: " (npm no responde)",
      notExactKept: (spec) => `package.json tiene ${spec}, no una versión exacta; no se toca`,
      notExact: (spec) => `package.json tiene ${spec}, no una versión exacta`,
      readsRunner: (spec) => `package.json tiene ${spec}, que ya lee .agents/runner.json; no se toca hasta pasar el repo a runner.json`,
      inPackage: (name, version) => `${name} ${version} en package.json`,
      inRunner: (name, version) => `${name} ${version} en .agents/runner.json`,
      alreadyFine: "package.json ya tenía una versión que sirve",
      failed: (what, command) => `${what} falló; corre '${command}'.`,
      doctorFailed: (command) => `no se pudo correr su doctor; corre '${command}'`,
      behindRun: (version, latest) => `${version}, hay ${latest}: corre npx agent-kitchen apply`,
    },
    runner: {
      summary: "las versiones de las herramientas, en .agents/runner.json",
      inRunner: (runner) => `${runner}, en .agents/runner.json`,
      ready: "modo viejo; todas tienen versión que lee .agents/runner.json",
      legacy: "modo viejo",
      waiting: (missing) => `modo viejo; para pasar a .agents/runner.json falta en npm ${list(missing)}`,
      notExact: (spec) => `modo viejo; package.json tiene issue-flow ${spec}, no una versión exacta: fíjala para pasar a .agents/runner.json`,
      leftOut: (pieces) => `modo viejo; pasar a .agents/runner.json lleva todas las herramientas, y esta corrida deja fuera ${list(pieces)}`,
      changeLeftOut: (pieces) => `cambiar el ejecutor lleva todas las herramientas, y esta corrida deja fuera ${list(pieces)}`,
      packageManagerSet: (value) => `packageManager de package.json: ${value}`,
      packageManagerRemoved: "packageManager quitado de package.json",
      bunVersionUnknown: "no pude leer la versión de bun (bun --version); packageManager de package.json queda como estaba",
      movedByRunner: " (va en el paso de runner)",
      written: (file, runner) => `${file} escrito con el ejecutor ${runner}`,
      cleaned: (names) => `quitado de package.json: ${list(names)}`,
      versionRemoved: (file) => `"version" quitado de ${file}`,
      removed: (paths) => `borrado: ${list(paths)}`,
      installLater: (manager) => `el repo tiene dependencias propias: '${manager} install' corre al final`,
      notRun: (names) => `No corrieron: ${list(names)}.`,
      leftovers: "; quedan restos del modo viejo",
      leftPackage: (names) => `${list(names)} en package.json`,
      leftVersion: (file) => `"version" en ${file}`,
      leftHook: "el hook session-notice",
      scriptKept: (name) => `scripts.${name} corre skills-manager sin versión junto con otros comandos; no se toca: cámbialo a mano`,
      cleanup: "la limpieza de package.json, node_modules y el lockfile",
    },
    skillsManager: {
      summary: "el CLI de las skills, que corre agent-kitchen",
      noPackage: "no hay package.json",
      missing: "no está en package.json",
      below: (version, minimum) => `${version}, bajo ${minimum}`,
      rangeKept: (spec, runs, minimum) => `package.json tiene ${spec}, no una versión exacta; no se toca${runs === null ? "" : `; corre ${runs}, bajo ${minimum}`}`,
      checkMissing: (minimum) => `no está en package.json; corre npx agent-kitchen apply para fijar ${minimum}`,
      missingInRunner: "no está en .agents/runner.json",
      checkMissingInRunner: "no está en .agents/runner.json; corre agent-kitchen apply para fijarlo",
      checkHook: (hook, command) => `el hook session-notice corre ${hook}; agent-kitchen apply lo deja en ${command}`,
      hookPinned: (command) => `hook SessionStart: ${command}`,
      checkBelow: (version, minimum) => `${version}, bajo ${minimum}, el mínimo de agent-kitchen: corre npx agent-kitchen apply`,
      checkOk: (version, minimum) => `${version} (mínimo ${minimum})`,
      checkRangeBelow: (spec, runs, minimum) => `${spec} corre ${runs}, bajo ${minimum}, el mínimo de agent-kitchen: sube el rango`,
      checkRange: (spec, runs) => `${spec}${runs === null ? "" : `, corre ${runs}`}`,
    },
    flow: {
      summary: "rama, worktree y PR en draft por issue",
      labelsUnread: " (no se pudieron leer los labels de GitHub)",
      skillAt: (name, tag) => `${name} en ${tag ?? "sin tag"}`,
      catalogAt: (ref) => `el catálogo en ${ref ?? "la última"}`,
      skillsMoved: (version, names) => `skills del flujo en v${version}: ${list(names)}`,
      skillsFailed: (command) => `skills-manager no actualizó las skills del flujo; corre '${command}' y luego agent-kitchen apply otra vez.`,
      silent: (command) => `issue-flow apply no dijo qué hizo; corre '${command}'.`,
      labelsSkipped: (version) => `no se crearon: el repo no tiene issue-flow ${version}`,
      restSkipped: (version) => `no se subió: el repo no tiene issue-flow ${version}`,
      noJsonDoctor: (version) => `${version} no tiene doctor --json: corre npx agent-kitchen apply para actualizarlo`,
      noSkills: "ninguna instalada",
      skillsAt: (count, version) => `${count} en v${version}`,
      skillsBehind: (off, version) => `${list(off)}; issue-flow está en ${version}: corre npx agent-kitchen apply`,
      labelsCheckUnread: "no se pudieron leer de GitHub",
      labelsMissing: (missing) => `faltan ${list(missing)} en GitHub; corre npx agent-kitchen apply`,
      labelsOk: "GitHub tiene los que espera el flujo",
    },
    cloud: {
      summary: "sesiones en la nube de Claude",
      unpinned: (config) => `${config} no fija versión`,
      checkUnpinned: (config, example) => `${config} no fija una versión exacta: pon en "version" la que se usa, como "${example}"`,
      checkUnpinnedInRunner: (file) => `${file} no fija agent-cloud-kit: corre agent-kitchen apply`,
    },
    guard: {
      summary: "barandas: modo auto con sandbox",
      sandbox: (command) => `claude-repo-guard no se instaló: no tuvo permiso para escribir en el repo. Si corres agent-kitchen dentro de una sesión de Claude, su sandbox bloquea .claude/settings.json; corre '${command}' desde tu terminal.`,
      failed: (command) => `claude-repo-guard no se instaló; su error está abajo. Para reintentar a mano: '${command}'.`,
      explainsFlow: "le explica al modo auto el flujo de issues y de temas, y que mergear pide tu «ok» en la conversación",
      protects: (paths) => `Claude no puede editar ${paths}: lo cambia una persona`,
      integration: (branch) => `rama de integración ${branch}`,
      weaker: (option) => `${option} activado, para que gh funcione en el sandbox de macOS`,
      optionsFine: "sus opciones ya tienen lo que necesita el flujo",
      noTag: " (GitHub no tiene una versión)",
      unknown: "versión desconocida",
      checkNotInstalled: "no instalado (Claude se abre con tus propios permisos)",
      checkWeaker: (config) => `no está activado en ${config}, así que gh falla en el sandbox de macOS: corre npx agent-kitchen apply`,
      checkUnmapped: (hooks) => `"${hooks}" puede no quedar protegido con protectedPaths (fuera del repo, su raíz, con caracteres de patrón o a través de un symlink, que se puede reemplazar o llevar fuera): usa una carpeta real dentro del repo`,
      checkUnprotected: (config, paths) => `faltan en protectedPaths de ${config}: ${paths}; corren fuera del sandbox y Claude puede editarlos: corre npx agent-kitchen apply`,
      checkOk: (version) => `${version}, su doctor pasa`,
      checkUnpinnedInRunner: "está instalado, pero .agents/runner.json no lo fija: corre agent-kitchen apply",
    },
    skills: {
      summary: "skills del flujo, planes y auditorías",
      notInstalled: "no instaladas",
      catalogsUnread: " (no se pudieron leer los catálogos)",
      installed: (count, behind) => `${count} instaladas${behind ? ", algunas atrasadas" : ", al día"}`,
      withoutFlow: "sin las skills del flujo, porque issue-flow no está instalado",
      none: "ninguna skill que instalar",
      count: (count) => `${count} skills`,
      replaced: (names) => `reemplazadas (con su project.md): ${list(names)}`,
      installFailed: (command) => `skills-manager no instaló las skills; corre '${command}'.`,
      updateFailed: (catalog, command) => `skills-manager no actualizó ${catalog}; corre '${command}' y luego agent-kitchen apply otra vez.`,
      checkOk: "skills-manager check pasa",
      checkFailed: (command) => `el disco, el lock y el manifiesto no coinciden: corre '${command}'`,
      unlinked: ", sin enlazar para Claude",
      linkedElsewhere: (path) => `${path} no se tocó: esa ruta, o la de las skills, no es una carpeta propia del repo; puede que Claude no las vea`,
      linkFailed: (path, reason) => `no se pudieron enlazar las skills en ${path}: ${reason}`,
      checkUnlinked: (path) => `faltan skills en ${path}, donde Claude las busca: corre agent-kitchen apply`,
    },
    topicsBoard: {
      answers: (port) => `el panel responde en el puerto ${port}`,
      silent: (port, command) => `el panel está instalado y no responde en el puerto ${port}; revísalo con '${command}'`,
      portTaken: (port, command) => `el panel está instalado, pero otro programa usa el puerto ${port}; revísalo con '${command}'`,
      missing: "el panel de temas no está en segundo plano en este Mac: ábrelo con npx topics-board serve, o déjalo siempre abierto con npx topics-board service install",
    },
    linter: {
      summary: "reglas del linter contra atajos sin explicar",
      installed: "instaladas",
      ask: "¿Sumo al linter las reglas contra atajos sin explicar (TODO sin issue, reglas apagadas o tests saltados sin motivo)? Pueden dar errores en código que ya tienes.",
      configured: "reglas activadas en la configuración del linter; córrelo para ver si marca algo que ya tenías",
      byHand: (lines) => `no toqué la configuración del linter, porque no pude cambiarla con seguridad. Súmale: ${lines}`,
      missing: "el linter no tiene las reglas contra atajos sin explicar: corre npx agent-kitchen apply en una terminal",
    },
    topics: {
      summary: "temas: docs/topics/, su chequeo en la CI y antes del push",
      upToDate: "al día",
      missing: "falta una parte",
      unread: "no se pudo revisar",
      skipped: (version) => `no se preparó: el repo no tiene issue-flow ${version} o superior`,
      silent: (command) => `issue-flow topics setup no dijo qué hizo; corre '${command}'.`,
      checkNeedsFlow: (version) => `piden issue-flow ${version} o superior en .agents/runner.json: corre agent-kitchen apply`,
      checkUnread: (command) => `no se pudo revisar; corre '${command}'`,
      checkMissing: (changes) => `cambios pendientes de topics setup: ${list(changes)}; corre agent-kitchen apply`,
      unregistered: "al día, sin registrar en este computador",
      registered: (path, was) => `repo registrado en este computador: ${path}${was === null ? "" : ` (antes en ${was})`}`,
      notRegistered: (reason, command) => `no se registró el repo en este computador: ${reason}; para reintentar, corre '${command}'`,
      registerSilent: "issue-flow topics register no dijo qué hizo",
      checkUnregistered: (was, command) => `${was === null ? "el repo no está registrado en este computador" : `el repo está registrado en este computador en otra carpeta, ${was}`}; corre '${command}'`,
      noSkill: "falta la skill topics: corre npx agent-kitchen apply en una terminal y marca el paso de skills nuevas",
      checkNoHook: "ningún hook de push corre topics check",
      checkNoCi: "ningún workflow corre topics check",
    },
    agentsMd: {
      summary: "regla de versiones instaladas en AGENTS.md",
      upToDate: "al día",
      noRule: "falta la regla",
      noImport: "CLAUDE.md no importa AGENTS.md",
      noPackage: "sin package.json: no se agregó nada",
      ruleSkipped: "la regla no se agregó: el repo corre sus herramientas desde .agents/runner.json y no tiene dependencias propias",
      checkNoRule: "falta la regla de versiones en AGENTS.md; corre npx agent-kitchen apply",
      checkNoImport: "CLAUDE.md no importa AGENTS.md, así que Claude Code no lo lee; corre npx agent-kitchen apply",
      checkOk: "regla de versiones en AGENTS.md",
    },
  },
};
