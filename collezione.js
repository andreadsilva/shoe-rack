const NOMI = { andy: "Andy", fra: "Fra" };
const FASCE = { 1: "Base", 2: "Intermedia", 3: "Alta" };
const CALORE = { fresco: "Leggera", medio: "Intermedia", caldo: "Calda" };
const CHIAVE = "shoe-rack:eventi:v2";
const UUID = /^[0-9a-f-]{36}$/;
const NOMI_ASSET = new Set(PAIA_INIZIALI.map((p) => p.img));
const SEED = "scarpe-2026-12-08-v2";
const testo = (v, max) => typeof v === "string" && v.length <= max;
const oggi = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(
    new Date(),
  );
function dataValida(v) {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().slice(0, 10) === v &&
    v <= oggi()
  );
}
function dataIt(v) {
  return new Intl.DateTimeFormat("it-IT", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(v));
}
function eventoValido(e) {
  if (!e || !UUID.test(e.id) || !Number.isSafeInteger(e.ordine) || e.ordine < 1)
    return false;
  const d = e.dati;
  if (!d || typeof d !== "object") return false;
  if (e.tipo === "scarpa")
    return (
      UUID.test(d.id) &&
      testo(d.n, 100) &&
      d.n.trim() &&
      testo(d.descrizione, 1600) &&
      ["andy", "fra"].includes(d.p) &&
      [1, 2, 3].includes(d.v) &&
      ["caldo", "medio", "fresco"].includes(d.c) &&
      (!d.data || dataValida(d.data)) &&
      testo(d.foto, 350000) &&
      (!d.foto || /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(d.foto))
    );
  if (e.tipo === "scambio")
    return (
      testo(d.andy, 80) &&
      testo(d.fra, 80) &&
      d.andy !== d.fra &&
      dataValida(d.giorno) &&
      typeof d.fasce === "boolean" &&
      testo(d.primaAndy, 80) &&
      testo(d.primaFra, 80)
    );
  return (
    e.tipo === "regola" &&
    ["nota", "coppia", "divieto"].includes(d.tipo) &&
    testo(d.testo, 1000) &&
    d.testo.trim() &&
    (d.tipo === "nota" || (testo(d.a, 80) && testo(d.b, 80) && d.a !== d.b))
  );
}
function baseCollezione() {
  const scarpe = PAIA_INIZIALI.map((p) => ({
    ...p,
    descrizione: DESCRIZIONI[p.id] || "",
    ultimo: null,
    revisione: "iniziale",
  }));
  for (const h of STORICO_INIZIALE) {
    for (const id of [h.andy, h.fra].flat()) {
      const p = scarpe.find((p) => p.id === id);
      if (!p.ultimo || h.giorno > p.ultimo) p.ultimo = h.giorno;
    }
  }
  return { scarpe, storico: [...STORICO_INIZIALE], regole: [], conflitti: [] };
}
function motivoAbbinamento(stato, a, b) {
  if (!a || !b || a.p === b.p) return "Scegli un paio per scarpiera.";
  const coppie = [
    ...COPPIE_FISSE,
    ...stato.regole.filter((r) => r.tipo === "coppia").map((r) => [r.a, r.b]),
  ];
  for (const [x, y] of coppie) {
    if ([a.id, b.id].includes(x) !== [a.id, b.id].includes(y))
      return "Questi paia appartengono a una coppia fissa.";
  }
  if (
    stato.regole.some(
      (r) =>
        r.tipo === "divieto" &&
        [a.id, b.id].includes(r.a) &&
        [a.id, b.id].includes(r.b),
    )
  )
    return "Questo abbinamento è vietato da una vostra regola.";
  if ([a.c, b.c].includes("caldo") && [a.c, b.c].includes("fresco"))
    return "Le scarpe più leggere e le più calde non si scambiano tra loro.";
  const fissa = coppie.some((c) => c.includes(a.id) && c.includes(b.id));
  if (!fissa && a.v != null && b.v != null && Math.abs(a.v - b.v) > 1)
    return "La differenza di fascia è troppo ampia.";
  return null;
}
function accordoFasce(stato, a, b) {
  if (!a || !b) return null;
  const coppie = [
    ...COPPIE_FISSE,
    ...stato.regole.filter((r) => r.tipo === "coppia").map((r) => [r.a, r.b]),
  ];
  if (coppie.some((c) => c.includes(a.id) && c.includes(b.id))) return null;
  if (a.v == null || b.v == null) return "sconosciuta";
  return a.v !== b.v ? "differente" : null;
}
function applicaEvento(stato, e) {
  const d = e.dati;
  if (e.tipo === "scarpa") {
    if (stato.scarpe.some((p) => p.id === d.id))
      throw new Error("Scarpa già presente.");
    stato.scarpe.push({ ...d, ultimo: d.data || null, revisione: e.id });
  } else if (e.tipo === "regola") {
    if (d.tipo !== "nota") {
      const a = stato.scarpe.find((p) => p.id === d.a),
        b = stato.scarpe.find((p) => p.id === d.b);
      if (!a || !b)
        throw new Error("La regola fa riferimento a scarpe mancanti.");
      const coppie = [
        ...COPPIE_FISSE,
        ...stato.regole
          .filter((r) => r.tipo === "coppia")
          .map((r) => [r.a, r.b]),
      ];
      if (
        d.tipo === "coppia" &&
        (a.p === b.p ||
          coppie.some((c) => c.includes(a.id) || c.includes(b.id)))
      )
        throw new Error("Coppia già assegnata o paia sulla stessa scarpiera.");
      if (
        d.tipo === "divieto" &&
        coppie.some((c) => c.includes(a.id) && c.includes(b.id))
      )
        throw new Error("Questi paia sono una coppia obbligatoria.");
      if (
        d.tipo === "coppia" &&
        (([a.c, b.c].includes("caldo") && [a.c, b.c].includes("fresco")) ||
          stato.regole.some(
            (r) =>
              r.tipo === "divieto" &&
              [a.id, b.id].includes(r.a) &&
              [a.id, b.id].includes(r.b),
          ))
      )
        throw new Error("La coppia contraddice un divieto già registrato.");
    }
    stato.regole.push({ ...d, id: e.id });
  } else {
    const a = stato.scarpe.find((p) => p.id === d.andy),
      b = stato.scarpe.find((p) => p.id === d.fra);
    if (
      !a ||
      !b ||
      a.p !== "andy" ||
      b.p !== "fra" ||
      a.revisione !== d.primaAndy ||
      b.revisione !== d.primaFra
    )
      throw new Error(
        "Le assegnazioni sono cambiate. Verifica lo scambio e registralo di nuovo con le scarpe attuali.",
      );
    const motivo = motivoAbbinamento(stato, a, b);
    if (motivo) throw new Error(motivo);
    if (
      d.giorno < "2026-11-23" ||
      [a, b].some((p) => p.ultimo && d.giorno < p.ultimo)
    )
      throw new Error("La data precede l’ultimo stato conosciuto.");
    const accordo = accordoFasce(stato, a, b);
    if (accordo && !d.fasce)
      throw new Error(
        accordo === "sconosciuta"
          ? "Conferma che avete concordato lo scambio anche senza conoscere la fascia."
          : "Conferma l’accordo sulla differenza di fascia.",
      );
    a.p = "fra";
    b.p = "andy";
    for (const p of [a, b]) {
      p.ultimo = d.giorno;
      p.revisione = e.id;
    }
    stato.storico.push({ ...d, id: e.id });
  }
}
function ricostruisci(eventi) {
  const stato = baseCollezione();
  for (const e of [...eventi].sort(
    (a, b) => a.ordine - b.ordine || a.id.localeCompare(b.id),
  )) {
    try {
      applicaEvento(stato, e);
    } catch (errore) {
      stato.conflitti.push({
        id: e.id,
        nome:
          e.dati.n || e.dati.testo || "Scambio del " + dataIt(e.dati.giorno),
        motivo: errore.message,
      });
    }
  }
  stato.storico.sort(
    (a, b) =>
      b.giorno.localeCompare(a.giorno) ||
      (a.id || "").localeCompare(b.id || ""),
  );
  return stato;
}
const Archivio = (() => {
  let eventi = [],
    erroreLettura = "";
  try {
    const salvato = JSON.parse(localStorage.getItem(CHIAVE) || "[]");
    if (
      !Array.isArray(salvato) ||
      !salvato.every(eventoValido) ||
      new Set(salvato.map((e) => e.id)).size !== salvato.length
    )
      throw new Error();
    eventi = salvato;
  } catch {
    erroreLettura =
      "Archivio locale non leggibile. Le registrazioni salvate sono conservate, ma i nuovi salvataggi sono sospesi.";
  }
  let stato = ricostruisci(eventi);
  function salva(nuovi, remoto) {
    if (erroreLettura) throw new Error(erroreLettura);
    const aggiornato = ricostruisci(nuovi);
    try {
      localStorage.setItem(CHIAVE, JSON.stringify(nuovi));
    } catch {
      throw new Error(
        "Il browser non ha salvato la modifica. Lo spazio potrebbe essere esaurito. Esporta la collezione prima di liberare spazio.",
      );
    }
    eventi = nuovi;
    stato = aggiornato;
    window.dispatchEvent(
      new CustomEvent("collezione-cambiata", { detail: { remoto } }),
    );
  }
  async function modifica(operazione) {
    const esegui = async () => {
      if (erroreLettura) throw new Error(erroreLettura);
      const disco = JSON.parse(localStorage.getItem(CHIAVE) || "[]");
      if (!Array.isArray(disco) || !disco.every(eventoValido))
        throw new Error("Archivio locale non leggibile.");
      const unione = new Map([...eventi, ...disco].map((e) => [e.id, e]));
      eventi = [...unione.values()];
      stato = ricostruisci(eventi);
      return operazione();
    };
    return navigator.locks ? navigator.locks.request(CHIAVE, esegui) : esegui();
  }
  return {
    get stato() {
      return stato;
    },
    get errore() {
      return erroreLettura;
    },
    esporta: () => ({ versione: SEED, eventi }),
    registra(tipo, dati) {
      return modifica(() => {
        const evento = {
          id: crypto.randomUUID(),
          ordine: Math.max(0, ...eventi.map((e) => e.ordine)) + 1,
          tipo,
          dati,
        };
        if (!eventoValido(evento))
          throw new Error("Controlla i dati inseriti.");
        applicaEvento(ricostruisci(eventi), evento);
        salva([...eventi, evento], false);
      });
    },
    unisci(payload) {
      return modifica(() => {
        if (
          payload?.versione !== SEED ||
          !Array.isArray(payload.eventi) ||
          payload.eventi.length > 2000 ||
          !payload.eventi.every(eventoValido)
        )
          throw new Error("Dati ricevuti incompatibili o incompleti.");
        const unione = new Map(eventi.map((e) => [e.id, e]));
        for (const e of payload.eventi) {
          if (
            unione.has(e.id) &&
            JSON.stringify(unione.get(e.id)) !== JSON.stringify(e)
          )
            throw new Error(
              "Registrazioni con lo stesso identificativo e contenuto diverso.",
            );
          unione.set(e.id, e);
        }
        if (unione.size !== eventi.length) salva([...unione.values()], true);
      });
    },
  };
})();

window.addEventListener("storage", (evento) => {
  if (evento.key === CHIAVE && evento.newValue) {
    try {
      const payload = { versione: SEED, eventi: JSON.parse(evento.newValue) };
      Archivio.unisci(payload)
        .then(() =>
          window.dispatchEvent(
            new CustomEvent("collezione-cambiata", {
              detail: { remoto: true },
            }),
          ),
        )
        .catch((errore) => {
          const avviso = document.getElementById("avviso");
          if (avviso) avviso.textContent = errore.message;
        });
    } catch {
      const avviso = document.getElementById("avviso");
      if (avviso) avviso.textContent = "Aggiornamento locale non leggibile.";
    }
  }
});
