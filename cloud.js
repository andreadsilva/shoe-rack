(() => {
  const el = (id) => document.getElementById(id);
  const chiave = "shoe-rack:firebase";
  const form = el("login");
  let config;
  try {
    config = JSON.parse(localStorage.getItem(chiave) || "null");
  } catch {
    el("stato-cloud").textContent =
      "Impostazioni non leggibili. Riconfigura l’accesso.";
  }
  const locali = Archivio.esporta();
  let auth,
    api,
    db,
    stop,
    connesso = false,
    utente,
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
  function errore(err) {
    const msg =
      err.code === "auth/invalid-credential"
        ? "Email o password errata."
        : err.code?.startsWith("auth/")
          ? "Accesso non riuscito. Controlla configurazione ed email."
          : "Archivio non raggiungibile. Controlla la rete e i permessi Firebase.";
    stato("Accesso richiesto", msg);
    el("esci").hidden = false;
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
        ? "Archivio condiviso · " +
            utente.email +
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
  function ascolta(user, app) {
    utente = user;
    form.hidden = true;
    el("esci").hidden = false;
    el("collega-android").hidden = true;
    Archivio.attesa(true);
    window.dispatchEvent(new Event("chiudi-peer"));
    const base = api.getDatabase(app);
    db = api.ref(base, "scarpe/v3");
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
  async function avvia(c) {
    Archivio.attesa(true);
    el("collega-android").hidden = true;
    el("esci").hidden = false;
    stato("Connessione…", "Apertura dell’archivio condiviso…");
    const [core, login, database] = await Promise.all(
      ["app", "auth", "database"].map(
        (n) => import(sdk + "firebase-" + n + ".js"),
      ),
    );
    const app = core.initializeApp(c, "shoe-rack");
    api = { ...login, ...database };
    auth = api.getAuth(app);
    await auth.authStateReady();
    api.onAuthStateChanged(auth, (user) => {
      if (user && !utente) ascolta(user, app);
      if (!user && utente) {
        stop?.();
        location.reload();
      }
      if (!user && !utente)
        stato(
          "Accedi",
          "Accedi per continuare oppure torna all’archivio locale.",
        );
    });
  }
  el("esci").onclick = async () => {
    if (
      occupato &&
      !confirm("Il salvataggio è ancora in corso. Uscire comunque?")
    )
      return;
    stop?.();
    localStorage.removeItem(chiave);
    if (auth) await api.signOut(auth);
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
  form.onsubmit = async (e) => {
    e.preventDefault();
    const { email, password, ...c } = Object.fromEntries(new FormData(form));
    if (
      !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:firebasedatabase\.app|firebaseio\.com)\/?$/.test(
        c.databaseURL,
      ) ||
      !/^[a-z0-9-]+$/.test(c.projectId) ||
      !/^AIza[\w-]+$/.test(c.apiKey)
    ) {
      el("configura").open = true;
      return messaggio(
        "Controlla ID progetto, chiave web e URL HTTPS del database Firebase.",
      );
    }
    form.querySelector("button").disabled = true;
    try {
      if (!auth) {
        locali.eventi = Archivio.esporta().eventi;
        localStorage.setItem(chiave, JSON.stringify(c));
        await avvia(c);
      } else if (JSON.stringify(c) !== localStorage.getItem(chiave)) {
        return messaggio(
          "Per cambiare progetto esci e torna all’archivio locale.",
        );
      }
      await api.signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      errore(err);
    } finally {
      form.elements.password.value = "";
      form.querySelector("button").disabled = false;
    }
  };
  if (config) {
    for (const [k, v] of Object.entries(config)) form.elements[k].value = v;
    avvia(config).catch(errore);
  } else el("configura").open = true;
})();
