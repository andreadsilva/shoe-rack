function preparaCollegamento() {
  const el = (id) => document.getElementById(id);
  const dialogo = el("collegamento");
  const bottone = el("collega-android");
  const supportato = typeof window.RTCPeerConnection === "function";
  const CONFIG_STUN = {
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  };
  const PROTOCOLLO = "shoe-rack-collection-2";
  let sessione = null;
  let entrata = null;
  let sincronizzazione = Promise.resolve();
  let invioAccodato = false;

  function stato(testo) {
    el("peer-status").textContent = testo;
  }

  function feedback(testo = "") {
    el("peer-feedback").textContent = testo;
  }

  function aggiornaTrasferimento() {
    const aperto = sessione?.canale?.readyState === "open";
    el("peer-transfer").hidden = !aperto;
    bottone.textContent = aperto
      ? "Dispositivi collegati"
      : "Collega dispositivi";
    bottone.dataset.state = aperto ? "connected" : "idle";
  }

  function apri() {
    if (Archivio.condiviso) return;
    if (!supportato) {
      el("peer-setup").hidden = true;
      stato(
        "Questo browser non offre WebRTC. Apri la pagina in un browser compatibile.",
      );
    }
    aggiornaTrasferimento();
    if (!dialogo.open) dialogo.showModal();
  }

  function ripristina(messaggio = "") {
    entrata = null;
    const precedente = sessione;
    sessione = null;
    precedente?.attesa?.abort();
    precedente?.canale?.close();
    precedente?.pc.close();
    el("peer-setup").hidden = !supportato;
    el("peer-out").hidden =
      el("peer-in").hidden =
      el("peer-reset").hidden =
        true;
    el("peer-local").value = el("peer-remote").value = "";
    stato(messaggio);
    feedback();
    aggiornaTrasferimento();
  }

  function configuraInput(tipo) {
    const invito = tipo === "offer";
    el("peer-remote-label").textContent = invito
      ? "Codice d’invito ricevuto"
      : "Codice di risposta ricevuto";
    el("peer-apply").textContent = invito
      ? "Genera risposta"
      : "Collega i telefoni";
    el("peer-apply").disabled = false;
    el("peer-in").hidden = false;
  }

  function pubblicaCodice(descrizione) {
    el("peer-local-label").textContent =
      descrizione.type === "offer"
        ? "Invito da mandare"
        : "Risposta da mandare";
    el("peer-local").value = JSON.stringify({
      protocollo: PROTOCOLLO,
      tipo: descrizione.type,
      sdp: descrizione.sdp,
    });
    el("peer-out").hidden = false;
  }

  function leggiCodice(tipo) {
    const testo = el("peer-remote").value.trim();
    let codice;
    try {
      codice = JSON.parse(testo);
    } catch {
      return null;
    }
    if (
      codice?.protocollo !== PROTOCOLLO ||
      codice.tipo !== tipo ||
      typeof codice.sdp !== "string" ||
      !codice.sdp.startsWith("v=0") ||
      !/^m=application /m.test(codice.sdp) ||
      /^m=(audio|video) /m.test(codice.sdp)
    )
      return null;
    return { type: tipo, sdp: codice.sdp };
  }

  async function ricevi(evento) {
    if (typeof evento.data !== "string" || evento.data.length > 20000) return;
    try {
      const pacchetto = JSON.parse(evento.data);
      if (pacchetto.tipo === "inizio") {
        if (
          !Number.isInteger(pacchetto.dimensione) ||
          pacchetto.dimensione < 1 ||
          pacchetto.dimensione > 40000000
        )
          throw new Error("Collezione ricevuta troppo grande.");
        entrata = { dimensione: pacchetto.dimensione, testo: "" };
      } else if (pacchetto.tipo === "parte" && entrata) {
        if (
          typeof pacchetto.testo !== "string" ||
          entrata.testo.length + pacchetto.testo.length > entrata.dimensione
        )
          throw new Error("Trasferimento incompleto.");
        entrata.testo += pacchetto.testo;
      } else if (pacchetto.tipo === "fine" && entrata) {
        const ricevuto = entrata;
        entrata = null;
        if (ricevuto.testo.length !== ricevuto.dimensione)
          throw new Error("Trasferimento incompleto.");
        await Archivio.unisci(JSON.parse(ricevuto.testo));
        feedback(
          "Collezione, registro e regole aggiornati." +
            (Archivio.stato.conflitti.length
              ? " Ci sono registrazioni da verificare nel registro."
              : ""),
        );
      }
    } catch (errore) {
      entrata = null;
      feedback(errore.message || "Dati ricevuti non leggibili.");
    }
  }

  async function inviaArchivio(corrente) {
    if (Archivio.condiviso) return;
    const canale = corrente?.canale;
    if (sessione !== corrente || canale?.readyState !== "open") return;
    const testo = JSON.stringify(Archivio.esporta());
    if (testo.length > 40000000)
      throw new Error(
        "Collezione troppo grande per un solo trasferimento. Esporta i dati.",
      );
    canale.bufferedAmountLowThreshold = 64000;
    canale.send(JSON.stringify({ tipo: "inizio", dimensione: testo.length }));
    for (let i = 0; i < testo.length; i += 12000) {
      if (canale.bufferedAmount > 128000) {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(
            () =>
              finisci(
                new Error("Trasferimento interrotto. Ricollega i dispositivi."),
              ),
            15000,
          );
          function finisci(err) {
            clearTimeout(timer);
            canale.removeEventListener("bufferedamountlow", pronto);
            canale.removeEventListener("close", chiuso);
            if (err) reject(err);
            else resolve();
          }
          function pronto() {
            finisci();
          }
          function chiuso() {
            finisci(new Error("Collegamento chiuso."));
          }
          canale.addEventListener("bufferedamountlow", pronto, { once: true });
          canale.addEventListener("close", chiuso, { once: true });
          if (canale.bufferedAmount <= 64000) pronto();
        });
      }
      if (sessione !== corrente || canale.readyState !== "open") return;
      canale.send(
        JSON.stringify({ tipo: "parte", testo: testo.slice(i, i + 12000) }),
      );
    }
    canale.send(JSON.stringify({ tipo: "fine" }));
  }
  function accodaInvio() {
    if (invioAccodato) return;
    invioAccodato = true;
    const corrente = sessione;
    sincronizzazione = sincronizzazione
      .catch(() => {})
      .then(async () => {
        invioAccodato = false;
        try {
          await inviaArchivio(corrente);
        } catch (errore) {
          if (sessione === corrente) feedback(errore.message);
        }
      });
  }

  function impostaCanale(corrente, canale) {
    if (canale.label !== PROTOCOLLO || corrente.canale) {
      canale.close();
      return;
    }
    corrente.canale = canale;
    canale.addEventListener("open", () => {
      if (sessione !== corrente) return;
      el("peer-out").hidden = el("peer-in").hidden = true;
      stato("Dispositivi collegati. Sincronizzazione attiva.");
      feedback();
      aggiornaTrasferimento();
      accodaInvio();
    });
    canale.addEventListener("message", (evento) => {
      if (sessione === corrente) ricevi(evento);
    });
    canale.addEventListener("close", () => {
      if (sessione === corrente)
        ripristina(
          "Collegamento chiuso. Create un nuovo invito per riconnettervi.",
        );
    });
  }

  function avvia(tipo) {
    const internet = el("peer-network").value === "internet";
    const pc = new RTCPeerConnection(internet ? CONFIG_STUN : {});
    const corrente = { pc, tipo, attesa: new AbortController() };
    sessione = corrente;
    el("peer-setup").hidden = true;
    el("peer-reset").hidden = false;
    el("peer-remote").value = "";
    feedback();
    pc.addEventListener("connectionstatechange", () => {
      if (sessione !== corrente) return;
      if (pc.connectionState === "failed") {
        ripristina("Collegamento non riuscito. Riprova sulla stessa Wi-Fi.");
      } else if (pc.connectionState === "disconnected") {
        stato("Collegamento interrotto. Resto in attesa della rete.");
      } else if (
        pc.connectionState === "connected" &&
        corrente.canale?.readyState === "open"
      ) {
        stato("Dispositivi collegati. Sincronizzazione attiva.");
      }
    });
    pc.addEventListener("datachannel", (evento) =>
      impostaCanale(corrente, evento.channel),
    );
    return corrente;
  }

  async function raccogliCandidati(corrente, descrizione) {
    const { pc, attesa } = corrente;
    await pc.setLocalDescription(descrizione);
    if (pc.iceGatheringState !== "complete") {
      await new Promise((resolve, reject) => {
        const { signal } = attesa;
        const timer = setTimeout(
          () => termina(new Error("Timeout ICE")),
          15000,
        );
        function termina(errore) {
          clearTimeout(timer);
          pc.removeEventListener("icegatheringstatechange", controlla);
          signal.removeEventListener("abort", annulla);
          if (errore) reject(errore);
          else resolve();
        }
        function controlla() {
          if (pc.iceGatheringState === "complete") termina();
        }
        function annulla() {
          termina(new Error("Connessione interrotta"));
        }
        pc.addEventListener("icegatheringstatechange", controlla);
        signal.addEventListener("abort", annulla, { once: true });
        if (signal.aborted) annulla();
        else controlla();
      });
    }
    if (!/^a=candidate:/m.test(pc.localDescription.sdp))
      throw new Error("Nessun candidato ICE");
    return pc.localDescription;
  }

  async function creaInvito() {
    let corrente;
    try {
      corrente = avvia("offer");
      stato("Preparo l’invito…");
      impostaCanale(corrente, corrente.pc.createDataChannel(PROTOCOLLO));
      const invito = await raccogliCandidati(
        corrente,
        await corrente.pc.createOffer(),
      );
      if (corrente !== sessione) return;
      pubblicaCodice(invito);
      configuraInput("answer");
      stato(
        "Manda l’invito all’altro telefono, poi incolla qui la sua risposta.",
      );
    } catch {
      if (!corrente || corrente === sessione)
        ripristina("Invito non pronto. Controlla la rete e riprova.");
    }
  }

  function preparaRisposta() {
    try {
      avvia("answer");
      configuraInput("offer");
      stato("Incolla l’invito dell’altro telefono.");
    } catch {
      ripristina("Il browser non ha avviato il collegamento.");
    }
  }

  async function applicaCodice() {
    const corrente = sessione;
    if (!corrente) return;
    const bisognaRispondere = corrente.tipo === "answer";
    const remoto = leggiCodice(bisognaRispondere ? "offer" : "answer");
    if (!remoto) {
      feedback(
        bisognaRispondere
          ? "Incolla il codice d’invito completo."
          : "Incolla il codice di risposta completo.",
      );
      return;
    }
    el("peer-apply").disabled = true;
    feedback();
    try {
      await corrente.pc.setRemoteDescription(remoto);
    } catch {
      if (corrente !== sessione) return;
      el("peer-apply").disabled = false;
      feedback(
        "Il codice non corrisponde a questa sessione. Controlla che sia completo e appena generato.",
      );
      return;
    }
    if (corrente !== sessione) return;
    el("peer-in").hidden = el("peer-out").hidden = true;
    if (!bisognaRispondere) {
      stato("Attendo l’apertura del canale WebRTC…");
      return;
    }

    try {
      stato("Genero la risposta…");
      const risposta = await raccogliCandidati(
        corrente,
        await corrente.pc.createAnswer(),
      );
      if (corrente !== sessione || corrente.canale?.readyState === "open")
        return;
      pubblicaCodice(risposta);
      stato(
        "Manda la risposta all’altro telefono. Il canale si aprirà quando la incolla.",
      );
    } catch {
      if (corrente === sessione)
        ripristina(
          "Risposta non pronta. Controlla la rete e ricomincia con un nuovo invito.",
        );
    }
  }

  async function copiaCodice() {
    const campo = el("peer-local");
    try {
      await navigator.clipboard.writeText(campo.value);
      if (!el("peer-out").hidden)
        feedback("Codice copiato. Incollalo nella vostra chat.");
    } catch {
      if (el("peer-out").hidden) return;
      campo.focus();
      campo.select();
      feedback("Copia il codice selezionato e incollalo nella vostra chat.");
    }
  }

  bottone.addEventListener("click", apri);
  window.addEventListener("chiudi-peer", () =>
    ripristina("Connessione diretta chiusa."),
  );
  window.addEventListener("collezione-cambiata", () => {
    if (!Archivio.condiviso) accodaInvio();
  });
  el("peer-create").addEventListener("click", creaInvito);
  el("peer-join").addEventListener("click", preparaRisposta);
  el("peer-apply").addEventListener("click", applicaCodice);
  el("peer-copy").addEventListener("click", copiaCodice);
  el("peer-reset").addEventListener("click", () => {
    ripristina("Collegamento interrotto.");
    el("peer-network").focus();
  });
}
