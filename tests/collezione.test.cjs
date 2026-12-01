const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
const { webcrypto } = require("node:crypto");

function archivio() {
  const storage = new Map();
  const context = vm.createContext({
    crypto: webcrypto,
    Intl,
    Date,
    navigator: {},
    localStorage: {
      getItem: (key) => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value),
    },
    window: { addEventListener() {}, dispatchEvent() {} },
    CustomEvent: class {
      constructor(type, data) {
        this.type = type;
        this.detail = data.detail;
      }
    },
  });
  for (const file of ["dati.js", "descrizioni.js", "collezione.js"]) {
    vm.runInContext(readFileSync(join(__dirname, "..", file), "utf8"), context);
  }
  return vm.runInContext("Archivio", context);
}

function scambio(store, andy = "j1-ol", fra = "j1-nl") {
  const scarpa = (id) => store.stato.scarpe.find((p) => p.id === id);
  return {
    andy,
    fra,
    giorno: "2026-11-30",
    fasce: false,
    primaAndy: scarpa(andy).revisione,
    primaFra: scarpa(fra).revisione,
  };
}

test("registrazione atomica e invio ripetuto senza duplicati", async () => {
  const a = archivio(),
    b = archivio();
  await a.registra("scambio", scambio(a));
  assert.equal(a.stato.scarpe.find((p) => p.id === "j1-ol").p, "fra");
  await b.unisci(a.esporta());
  await b.unisci(a.esporta());
  assert.equal(b.stato.storico.length, 4);
  assert.equal(b.stato.conflitti.length, 0);
});

test("vincoli e date errate non modificano il registro", async () => {
  const a = archivio();
  await assert.rejects(
    a.registra("scambio", scambio(a, "j3-wc", "j1-nl")),
    /coppia fissa/,
  );
  await assert.rejects(
    a.registra("scambio", scambio(a, "sacai", "j4-bc")),
    /leggere/,
  );
  await assert.rejects(
    a.registra("scambio", { ...scambio(a), giorno: "2026-02-31" }),
    /Controlla/,
  );
  assert.equal(a.stato.storico.length, 3);
});

test("eventi concorrenti convergono e segnalano il conflitto", async () => {
  const a = archivio(),
    b = archivio();
  await a.registra("scambio", scambio(a));
  await b.registra("scambio", scambio(b));
  const uno = structuredClone(a.esporta()),
    due = structuredClone(b.esporta());
  await a.unisci(due);
  await b.unisci(uno);
  assert.equal(a.stato.storico.length, 4);
  assert.equal(a.stato.conflitti.length, 1);
  assert.equal(JSON.stringify(a.stato), JSON.stringify(b.stato));
});

test("regole strutturate e nuove scarpe sono condivise e applicate", async () => {
  const a = archivio(),
    b = archivio();
  await a.registra("regola", {
    tipo: "divieto",
    a: "j1-ol",
    b: "j1-nl",
    testo: "Questo abbinamento è escluso.",
  });
  await b.unisci(a.esporta());
  await assert.rejects(b.registra("scambio", scambio(b)), /vietato/);
  await a.registra("scarpa", {
    id: webcrypto.randomUUID(),
    n: "Paio aggiunto",
    p: "andy",
    v: 1,
    c: "medio",
    descrizione: "",
    data: "",
    foto: "",
  });
  await b.unisci(a.esporta());
  assert.equal(b.stato.scarpe.length, 19);
  await assert.rejects(
    b.unisci({ versione: "incompatibile", eventi: [] }),
    /incompatibili/,
  );
});

test("le Bred partono da Fra con fascia e data sconosciute", async () => {
  const a = archivio();
  const bred = a.stato.scarpe.find((p) => p.id === "j4-bred");
  assert.equal(bred.p, "fra");
  assert.equal(bred.v, null);
  assert.equal(bred.ultimo, null);
  const dati = scambio(a, "j1-ol", bred.id);
  await assert.rejects(
    a.registra("scambio", dati),
    /senza conoscere la fascia/,
  );
  await a.registra("scambio", { ...dati, fasce: true });
  assert.equal(a.stato.scarpe.find((p) => p.id === bred.id).p, "andy");
});

test("una coppia nuova non può contraddire i divieti", async () => {
  const a = archivio();
  await assert.rejects(
    a.registra("regola", {
      tipo: "coppia",
      a: "sacai",
      b: "j4-bc",
      testo: "Coppia incompatibile",
    }),
    /contraddice/,
  );
  assert.equal(a.stato.regole.length, 0);
});
