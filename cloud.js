(() => {
  const el = (id) => document.getElementById(id);
  const chiave = "shoe-rack:raccolta";
  const dalLink = () => location.hash.match(/^#raccolta=([a-f0-9]{64})$/)?.[1];
  let memorizzata;
  try {
    memorizzata = localStorage.getItem(chiave);
  } catch {
    /* Il link funziona anche senza memoria locale. */
  }
  const raccolta = dalLink() || memorizzata;
  window.addEventListener("hashchange", () => {
    if (dalLink() && dalLink() !== raccolta) location.reload();
  });
  if (!/^[a-f0-9]{64}$/.test(raccolta)) return;
  const link = new URL(location.pathname, location.origin);
  link.hash = "raccolta=" + raccolta;
  el("copia-link").hidden = false;
  el("copia-link").onclick = async () => {
    try {
      await navigator.clipboard.writeText(link.href);
      el("copia-link").textContent = "Link copiato";
    } catch {
      prompt("Copia il link condiviso", link.href);
    }
  };
  el("riprova").onclick = () => location.reload();
  const locali = Archivio.esporta();
  let api,
    db,
    stop,
    connesso = false,
    attivo = false,
    occupato = false;
  let ricevuti = [];
  const sdk = "https://www.gstatic.com/firebasejs/13.5.1/";
  const messaggio = (t) => (el("stato-cloud").textContent = t);
  function stato(testo, nota) {
    el("archivio").textContent = testo;
    el("salvataggio").textContent = nota;
    messaggio(nota);
  }
  function errore() {
    stato(
      "Non connesso",
      "Archivio non raggiungibile. Controlla la rete e riapri il link condiviso.",
    );
    el("riprova").hidden = false;
  }
  function mancanti() {
    const presenti = new Set(ricevuti.map((e) => e.id));
    return locali.eventi.filter((e) => !presenti.has(e.id));
  }
  function riepilogo() {
    if (!attivo) return;
    const n = mancanti().length;
    el("importa").hidden = !n;
    el("importa").textContent = "Aggiungi registrazioni locali (" + n + ")";
    stato(
      connesso ? "Condiviso" : "Offline",
      connesso
        ? "Chi ha il link può vedere e modificare la raccolta." +
            (n ? " · " + n + " modifiche solo su questo dispositivo." : "")
        : "Connessione interrotta. Attendi prima di salvare.",
    );
  }
  // Ogni posizione è scrivibile una sola volta. Due salvataggi concorrenti
  // non possono sostituirsi, neanche se il browser perde la connessione.
  const posizione = (i) => "e" + String(i).padStart(8, "0");
  const servizio = {
    async salva(nuovi) {
      if (!attivo || !connesso || occupato)
        throw Error("Archivio occupato o offline. Attendi e riprova.");
      const patch = {};
      for (let i = ricevuti.length; i < nuovi.length; i++) {
        patch[posizione(i)] = JSON.stringify(nuovi[i]);
      }
      occupato = true;
      try {
        await api.update(db, patch);
      } catch {
        throw Error(
          "Salvataggio rifiutato. Controlla i permessi o riapri la modifica se l’altro dispositivo ha salvato prima.",
        );
      } finally {
        occupato = false;
      }
    },
  };
  function ascolta(app) {
    const base = api.getDatabase(app);
    db = api.ref(base, "raccolte/" + raccolta);
    api.onValue(api.ref(base, ".info/connected"), (snap) => {
      connesso = snap.val() === true;
      riepilogo();
    });
    stop = api.onValue(
      db,
      (snap) => {
        try {
          const lista = [];
          snap.forEach((child) => {
            if (child.key !== posizione(lista.length)) throw Error();
            const e = JSON.parse(child.val());
            if (!eventoValido(e)) throw Error();
            lista.push(e);
          });
          if (new Set(lista.map((e) => e.id)).size !== lista.length)
            throw Error();
          if (!attivo) {
            try {
              localStorage.setItem(chiave, raccolta);
            } catch {}
          }
          ricevuti = lista;
          attivo = true;
          Archivio.collega(servizio, lista);
          riepilogo();
        } catch {
          attivo = false;
          Archivio.attesa(true);
          stato("Verifica archivio", "Dati incompatibili. Salvataggi sospesi.");
        }
      },
      (err) => {
        attivo = false;
        Archivio.attesa(true);
        errore(err);
      },
    );
  }
  async function avvia() {
    Archivio.attesa(true);
    el("collega-android").hidden = true;
    el("esci").hidden = false;
    stato("Connessione…", "Apertura dell’archivio condiviso…");
    const [core, database] = await Promise.all([
      import(sdk + "firebase-app.js"),
      import(sdk + "firebase-database.js"),
    ]);
    api = database;
    ascolta(
      core.initializeApp(
        {
          projectId: "shoe-rack-6e970",
          databaseURL:
            "https://shoe-rack-6e970-default-rtdb.europe-west1.firebasedatabase.app",
        },
        "shoe-rack",
      ),
    );
  }
  el("esci").onclick = () => {
    if (occupato) return messaggio("Attendi il completamento del salvataggio.");
    stop?.();
    try {
      localStorage.removeItem(chiave);
    } catch {}
    history.replaceState(null, "", location.pathname);
    location.reload();
  };
  el("importa").onclick = async () => {
    if (
      !confirm(
        "Aggiungere le modifiche locali mancanti? Controlla prima che non siano già state registrate a mano sull’altro dispositivo.",
      )
    )
      return;
    try {
      const eventi = [...ricevuti];
      let ordine = Math.max(0, ...eventi.map((e) => e.ordine));
      for (const e of mancanti()) eventi.push({ ...e, ordine: ++ordine });
      if (
        ricostruisci(eventi).conflitti.length > Archivio.stato.conflitti.length
      )
        throw Error(
          "Importazione sospesa per conflitti. Esporta la copia locale e confronta le registrazioni.",
        );
      await servizio.salva(eventi);
    } catch (err) {
      messaggio(err.message);
    }
  };
  avvia().catch(errore);
})();
