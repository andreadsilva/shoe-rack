const NOMI = { andy: "Andy", fra: "Fra" };
const FASCE = { 1: "Base", 2: "Intermedia", 3: "Alta" };
const CALORE = { fresco: "Leggera", medio: "Intermedia", caldo: "Calda" };
const CHIAVE = "shoe-rack:eventi:v2";
const UUID = /^[0-9a-f-]{36}$/;
const NOMI_ASSET = new Set(PAIA_INIZIALI.map((p) => p.img));
const SEED = "scarpe-2026-12-17-v3";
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
  if (!["scarpa", "regola", "scambio"].includes(e.tipo))
    return modificaValida(e.tipo, d);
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
  return {
    scarpe,
    storico: STORICO_INIZIALE.map((h, i) => ({ ...h, id: "iniziale-" + i })),
    profili: { ...profiliBase },
    regole: COPPIE_FISSE.map(([a, b], i) => ({
      id: "coppia-" + i,
      tipo: "coppia",
      testo: "Da scambiare sempre insieme",
      a,
      b,
    })),
    conflitti: [],
  };
}
function motivoAbbinamento(stato, a, b) {
  if (!a || !b || a.p === b.p) return "Scegli un paio per scarpiera.";
  const coppie = coppieDi(stato);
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
  if (
    stato.profili.estremi &&
    [a.c, b.c].includes("caldo") &&
    [a.c, b.c].includes("fresco")
  )
    return "Le scarpe più leggere e le più calde non si scambiano tra loro.";
  const fissa = coppie.some((c) => c.includes(a.id) && c.includes(b.id));
  if (
    !fissa &&
    a.v != null &&
    b.v != null &&
    Math.abs(a.v - b.v) > stato.profili.distanza
  )
    return "La differenza di fascia è troppo ampia.";
  return null;
}
function accordoFasce(stato, a, b) {
  if (!a || !b) return null;
  const coppie = coppieDi(stato);
  if (coppie.some((c) => c.includes(a.id) && c.includes(b.id))) return null;
  if (a.v == null || b.v == null) return "sconosciuta";
  return a.v !== b.v ? "differente" : null;
}
function applicaEvento(stato, e) {
  const d = e.dati;
  if (!["scarpa", "regola", "scambio"].includes(e.tipo))
    return applicaModifica(stato, e);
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
    const prima = Object.fromEntries(
      [a, b].map((p) => [p.id, { p: p.p, ultimo: p.ultimo }]),
    );
    a.p = "fra";
    b.p = "andy";
    for (const p of [a, b]) {
      p.ultimo = d.giorno;
      p.revisione = e.id;
    }
    stato.storico.push({ ...d, id: e.id, prima });
  }
}
function ricostruisci(eventi) {
  let stato = baseCollezione();
  for (const e of [...eventi].sort(
    (a, b) => a.ordine - b.ordine || a.id.localeCompare(b.id),
  )) {
    try {
      const bozza = {
        ...stato,
        scarpe: stato.scarpe.map((p) => ({ ...p })),
        regole: [...stato.regole],
        storico: [...stato.storico],
      };
      applicaEvento(bozza, e);
      stato = bozza;
    } catch (errore) {
      stato.conflitti.push({
        id: e.id,
        nome:
          e.dati.n ||
          e.dati.testo ||
          (e.dati.giorno ? "Scambio del " + dataIt(e.dati.giorno) : "Modifica"),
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
const lati = ["andy", "fra"];
const elenco = (valore) => [valore].flat();
const coinvolte = (h) => lati.flatMap((k) => elenco(h[k]));
const coppieDi = (s) =>
  s.regole.filter((r) => r.tipo === "coppia").map((r) => [r.a, r.b]);
const profiliBase = {
  andy: "Andy",
  fra: "Fra",
  luogoAndy: "Milano",
  luogoFra: "Giù",
  preferenzeAndy: "Jordan 3 Black Cement e White Cement",
  preferenzeFra: "",
  stagione: "auto",
  estremi: true,
  distanza: 1,
};
function verificaRegole(s) {
  const usate = new Set();
  for (const r of s.regole) {
    if (r.tipo === "nota") continue;
    const [a, b] = [r.a, r.b].map((id) => s.scarpe.find((p) => p.id === id));
    if (!a || !b || a === b)
      throw Error("Scegli due scarpe diverse presenti nella collezione.");
    if (r.tipo !== "coppia") continue;
    if (usate.has(r.a) || usate.has(r.b))
      throw Error("Una scarpa fa già parte di una coppia fissa.");
    usate.add(r.a);
    usate.add(r.b);
    if (a.p === b.p)
      throw Error(
        "Le coppie fisse devono restare divise. Per invertirle registra uno scambio.",
      );
    const motivo = motivoAbbinamento(s, a, b);
    if (motivo) throw Error(motivo);
  }
}
function modificaValida(tipo, d) {
  const id = (v) => testo(v, 80) && /^[a-z0-9-]+$/.test(v);
  if (tipo === "preferenze")
    return (
      ["andy", "fra", "luogoAndy", "luogoFra"].every(
        (k) => testo(d[k], 40) && d[k].trim(),
      ) &&
      ["preferenzeAndy", "preferenzeFra"].every((k) => testo(d[k], 500)) &&
      ["auto", "freddo", "caldo", "neutro"].includes(d.stagione) &&
      typeof d.estremi === "boolean" &&
      [0, 1, 2].includes(d.distanza)
    );
  if (!id(d.id)) return false;
  if (tipo === "rimuovi")
    return ["scarpe", "regole", "storico"].includes(d.lista);
  if (tipo === "scheda")
    return (
      testo(d.n, 100) &&
      d.n.trim() &&
      testo(d.descrizione, 1600) &&
      lati.includes(d.p) &&
      [null, 1, 2, 3].includes(d.v) &&
      ["caldo", "medio", "fresco"].includes(d.c) &&
      (!d.data || dataValida(d.data)) &&
      (d.foto === null || testo(d.foto, 350000)) &&
      (!d.foto || /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(d.foto)) &&
      typeof d.nascondi === "boolean" &&
      typeof d.specchio === "boolean" &&
      testo(d.durata, 80)
    );
  if (tipo === "vincolo")
    return (
      testo(d.testo, 1000) &&
      d.testo.trim() &&
      (d.tipo === "nota" ||
        (["divieto", "coppia"].includes(d.tipo) && id(d.a) && id(d.b)))
    );
  if (tipo === "giro")
    return (
      lati.every((k) => Array.isArray(d[k]) && d[k].length && d[k].every(id)) &&
      dataValida(d.giorno) &&
      typeof d.fasce === "boolean" &&
      testo(d.nota, 500)
    );
  return false;
}
function controllaGiro(s, d, precedente) {
  const ids = coinvolte(d);
  if (new Set(ids).size !== ids.length)
    throw Error("Ogni paio può comparire una volta sola.");
  const gruppi = lati.map((k) =>
    d[k].map((id) => {
      const p = s.scarpe.find((p) => p.id === id);
      if (!p || (!precedente && (p.p !== k || p.ultimo > d.giorno)))
        throw Error("Controlla la scarpiera e la data dell’ultimo passaggio.");
      return p;
    }),
  );
  for (const [a, b] of coppieDi(s)) {
    if (
      ids.includes(a) !== ids.includes(b) ||
      lati.some((k) => d[k].includes(a) && d[k].includes(b))
    )
      throw Error(
        "Le coppie fisse vanno scambiate insieme in direzioni opposte.",
      );
  }
  const stesse =
    precedente &&
    lati.every(
      (k) =>
        elenco(precedente[k]).length === d[k].length &&
        d[k].every((id) => elenco(precedente[k]).includes(id)),
    );
  if (stesse) return false;
  const liberi = gruppi.map((g) =>
    g.filter((p) => !coppieDi(s).some((c) => c.includes(p.id))),
  );
  let accordo = liberi[0].length !== liberi[1].length;
  for (const a of gruppi[0])
    for (const b of gruppi[1]) {
      if (
        s.regole.some(
          (r) =>
            r.tipo === "divieto" &&
            [a.id, b.id].includes(r.a) &&
            [a.id, b.id].includes(r.b),
        )
      )
        throw Error("Abbinamento vietato dalle vostre regole.");
      if (
        s.profili.estremi &&
        [a.c, b.c].includes("caldo") &&
        [a.c, b.c].includes("fresco")
      )
        throw Error("Non scambiate scarpe calde con quelle leggere.");
      if (!liberi[0].includes(a) || !liberi[1].includes(b)) continue;
      if (
        a.v != null &&
        b.v != null &&
        Math.abs(a.v - b.v) > s.profili.distanza
      )
        throw Error("Differenza di fascia troppo ampia.");
      if (a.v == null || b.v == null || a.v !== b.v) accordo = true;
    }
  return accordo;
}
function aggiornaGiro(s, vecchio, nuovo, rev) {
  if (nuovo && controllaGiro(s, nuovo, vecchio) && !nuovo.fasce)
    throw Error("Conferma l’accordo sulle fasce e sul numero di paia.");
  const altri = s.storico.filter((h) => h !== vecchio);
  const prima = {};
  for (const id of new Set(
    [vecchio, nuovo].filter(Boolean).flatMap(coinvolte),
  )) {
    const p = s.scarpe.find((p) => p.id === id);
    const presente = vecchio && coinvolte(vecchio).includes(id);
    const resta = nuovo && coinvolte(nuovo).includes(id);
    const precedente = altri
      .filter((h) => coinvolte(h).includes(id))
      .sort((a, b) => b.giorno.localeCompare(a.giorno))[0];
    const origine = presente
      ? vecchio.prima?.[id] || {
          p: elenco(vecchio.andy).includes(id) ? "andy" : "fra",
          ultimo: precedente?.giorno || null,
        }
      : { p: p.p, ultimo: p.ultimo };
    if (presente && p.ultimo !== vecchio.giorno) {
      if (
        resta &&
        nuovo.giorno === vecchio.giorno &&
        nuovo.andy.includes(id) === elenco(vecchio.andy).includes(id)
      ) {
        prima[id] = origine;
        continue;
      }
      throw Error(
        "Per correggere " + p.n + " aggiorna prima i passaggi successivi.",
      );
    }
    if (resta) {
      const da = nuovo.andy.includes(id) ? "andy" : "fra";
      if ((!presente && p.p !== da) || origine.ultimo > nuovo.giorno)
        throw Error("Controlla data e provenienza di " + p.n + ".");
      prima[id] = { ...origine, p: da };
      p.p = da === "andy" ? "fra" : "andy";
      p.ultimo = nuovo.giorno;
    } else Object.assign(p, origine);
    p.revisione = rev;
  }
  if (nuovo) altri.push({ ...nuovo, prima });
  s.storico = altri;
}
function applicaModifica(s, e) {
  const d = e.dati;
  if (e.tipo === "preferenze") s.profili = { ...d };
  if (e.tipo === "scheda") {
    let p = s.scarpe.find((p) => p.id === d.id);
    if (!p) {
      p = { id: d.id };
      s.scarpe.push(p);
    }
    Object.assign(p, d, {
      foto: d.foto ?? p.foto ?? "",
      ultimo: d.data || null,
      revisione: e.id,
      d: d.durata,
      o: d.durata ? 3 : 0,
    });
  }
  if (e.tipo === "vincolo") {
    s.regole = s.regole.filter((r) => r.id !== d.id);
    s.regole.push({ ...d });
  }
  if (e.tipo === "giro")
    aggiornaGiro(
      s,
      s.storico.find((h) => h.id === d.id),
      d,
      e.id,
    );
  if (e.tipo === "rimuovi") {
    const item = s[d.lista].find((i) => i.id === d.id);
    if (!item) throw Error("Elemento già rimosso.");
    if (
      d.lista === "scarpe" &&
      s.storico.some((h) => coinvolte(h).includes(d.id))
    )
      throw Error(
        "Questo paio è nel registro. Correggi prima gli scambi collegati.",
      );
    if (d.lista === "storico") aggiornaGiro(s, item, null, e.id);
    else s[d.lista] = s[d.lista].filter((i) => i !== item);
  }
  verificaRegole(s);
}

const Archivio = (() => {
  let cloud = null,
    inAttesa = false,
    revisione = 0;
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
  function mostra(nuovi, remoto) {
    eventi = nuovi;
    stato = ricostruisci(nuovi);
    revisione++;
    window.dispatchEvent(
      new CustomEvent("collezione-cambiata", { detail: { remoto } }),
    );
  }
  async function salva(nuovi, remoto) {
    if (cloud) return cloud.salva(nuovi);
    if (inAttesa) throw Error("Attendi il caricamento dell’archivio.");

    if (erroreLettura) throw new Error(erroreLettura);

    try {
      localStorage.setItem(CHIAVE, JSON.stringify(nuovi));
    } catch {
      throw new Error(
        "Il browser non ha salvato la modifica. Lo spazio potrebbe essere esaurito. Esporta la collezione prima di liberare spazio.",
      );
    }
    mostra(nuovi, remoto);
  }
  async function modifica(operazione) {
    const esegui = async () => {
      if (inAttesa) throw Error("Attendi il caricamento dell’archivio.");
      if (cloud) return operazione();
      if (erroreLettura) throw new Error(erroreLettura);
      const disco = JSON.parse(localStorage.getItem(CHIAVE) || "[]");
      if (!Array.isArray(disco) || !disco.every(eventoValido))
        throw new Error("Archivio locale non leggibile.");
      if (JSON.stringify(disco) !== JSON.stringify(eventi)) {
        mostra(disco, true);
        throw Error("Dati aggiornati in un’altra scheda. Riapri la modifica.");
      }
      return operazione();
    };
    return navigator.locks ? navigator.locks.request(CHIAVE, esegui) : esegui();
  }
  return {
    get revisione() {
      return revisione;
    },
    get condiviso() {
      return !!cloud || inAttesa;
    },
    attesa(v) {
      inAttesa = v;
    },
    collega(servizio, lista) {
      cloud = servizio;
      inAttesa = false;
      mostra(lista, true);
    },
    aggiornaLocale(lista) {
      if (!cloud && !inAttesa && lista.every(eventoValido)) mostra(lista, true);
    },
    get stato() {
      return stato;
    },
    get errore() {
      return erroreLettura;
    },
    esporta: () => ({ versione: SEED, eventi }),
    registra(tipo, dati, attesa = revisione) {
      return modifica(() => {
        if (attesa !== revisione)
          throw Error(
            "Dati aggiornati. Riapri la modifica per vedere le novità.",
          );
        const evento = {
          id: crypto.randomUUID(),
          ordine: Math.max(0, ...eventi.map((e) => e.ordine)) + 1,
          tipo,
          dati,
        };
        if (!eventoValido(evento))
          throw new Error("Controlla i dati inseriti.");
        applicaEvento(ricostruisci(eventi), evento);
        return salva([...eventi, evento], false);
      });
    },
    unisci(payload) {
      if (cloud || inAttesa)
        throw Error("Collegamento diretto disponibile solo in locale.");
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
        if (unione.size !== eventi.length)
          return salva([...unione.values()], true);
      });
    },
  };
})();

window.addEventListener("storage", (evento) => {
  if (evento.key === CHIAVE && evento.newValue) {
    try {
      Archivio.aggiornaLocale(JSON.parse(evento.newValue));
    } catch {
      const avviso = document.getElementById("avviso");
      if (avviso) avviso.textContent = "Aggiornamento locale non leggibile.";
    }
  }
});
