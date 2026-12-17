(() => {
  const el = (id) => document.getElementById(id);
  const esc = (valore) =>
    String(valore ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const immagine = (p) => {
    const src =
      !p.nascondi &&
      (p.foto ||
        (NOMI_ASSET.has(p.img) ? "assets/shoes-small/" + p.img + ".webp" : ""));
    return src
      ? "<img " +
          ((p.specchio ?? p.img === "shoe-18") ? 'class="specchio" ' : "") +
          'src="' +
          esc(src) +
          '" alt="" draggable="false" loading="lazy">'
      : '<span class="senza-foto">Foto da aggiungere</span>';
  };
  const opzioni = (paia) =>
    '<option value="">Scegli un paio</option>' +
    paia
      .map((p) => '<option value="' + esc(p.id) + '">' + esc(p.n) + "</option>")
      .join("");

  const perId = (id) => Archivio.stato.scarpe.find((p) => p.id === id);
  const ridotto = matchMedia("(prefers-reduced-motion: reduce)");
  function avvisa(testo) {
    el("avviso").textContent = testo;
  }

  function disegna() {
    const stato = Archivio.stato;
    const prof = stato.profili;
    for (const k of lati) {
      NOMI[k] = prof[k];
      el("form-scarpa").elements.persona.querySelector(
        '[value="' + k + '"]',
      ).textContent = prof[k];
    }
    const nomi = prof.andy + " & " + prof.fra;
    document.querySelector(".marchio span").textContent = nomi;
    document.title = document.querySelector("footer span").textContent =
      "shoe-rack · " + nomi;
    if (el("stagione").dataset.scelta !== prof.stagione) {
      el("stagione").value =
        prof.stagione === "auto"
          ? mese >= 4 && mese <= 9
            ? "caldo"
            : "freddo"
          : prof.stagione;
      el("stagione").dataset.scelta = prof.stagione;
    }
    const cerca = el("cerca").value.toLocaleLowerCase("it").trim();
    el("scarpieri").innerHTML = Object.entries(NOMI)
      .map(([lato, nome]) => {
        const tutte = stato.scarpe.filter((p) => p.p === lato);
        const paia = tutte.filter((p) =>
          p.n.toLocaleLowerCase("it").includes(cerca),
        );
        return (
          '<section class="scarpiera ' +
          lato +
          '" data-lato="' +
          lato +
          '" aria-labelledby="nome-' +
          lato +
          '">' +
          '<div class="shelf-head"><h2 id="nome-' +
          lato +
          '">' +
          esc(nome) +
          "</h2><span>" +
          esc(lato === "andy" ? prof.luogoAndy : prof.luogoFra) +
          " · " +
          tutte.length +
          " paia</span></div>" +
          '<div class="mobile"><div class="vani">' +
          paia
            .map(
              (p) =>
                '<article class="vano" data-id="' +
                esc(p.id) +
                '">' +
                '<button class="scarpa" data-scarpa="' +
                esc(p.id) +
                '" aria-label="Apri ' +
                esc(p.n) +
                '"><span class="shoe-stage">' +
                immagine(p) +
                '</span><span class="shoe-name">' +
                esc(p.n) +
                '</span><span class="shoe-date">' +
                (p.ultimo
                  ? "Ultimo scambio · " + dataIt(p.ultimo)
                  : esc(p.durata || "Ultimo scambio sconosciuto")) +
                "</span></button>" +
                '<button type="button" class="trascina" data-trascina="' +
                esc(p.id) +
                '" aria-label="Trascina ' +
                esc(p.n) +
                ' sull’altra scarpiera" title="Trascina per registrare uno scambio">⠿</button></article>',
            )
            .join("") +
          (!paia.length ? '<p class="vuoto">Nessun paio trovato.</p>' : "") +
          "</div></div></section>"
        );
      })
      .join("");
    const latoStorico = (ids, direzione) =>
      "<div>" +
      [ids]
        .flat()
        .map((id, i) => {
          const paio = perId(id);
          return (
            '<div class="paio-storico">' +
            immagine(paio) +
            "<span>" +
            (i === 0 ? "<small>" + direzione + "</small>" : "") +
            esc(paio.n) +
            "</span></div>"
          );
        })
        .join("") +
      "</div>";
    el("storico").innerHTML = stato.storico
      .map(
        (h) =>
          '<article class="riga-storico"><time datetime="' +
          h.giorno +
          '">' +
          dataIt(h.giorno) +
          "</time>" +
          latoStorico(h.andy, esc(prof.andy + " → " + prof.fra)) +
          '<span class="scambio-segno" aria-hidden="true">⇄</span>' +
          latoStorico(h.fra, esc(prof.fra + " → " + prof.andy)) +
          '<div class="azioni"><span>' +
          esc(h.nota) +
          '</span><button type="button" data-giro="' +
          esc(h.id) +
          '">Modifica scambio</button></div></article>',
      )
      .join("");
    el("regole-lista").innerHTML =
      '<p class="nota">Differenza massima di fascia per scambi facoltativi · ' +
      prof.distanza +
      (prof.estremi ? " · Vietato scambiare leggere con calde" : "") +
      "</p>" +
      stato.regole
        .map((r) => {
          const titolo =
            r.tipo === "nota"
              ? "Nota"
              : (r.tipo === "coppia" ? "Coppia fissa · " : "Divieto · ") +
                perId(r.a).n +
                " / " +
                perId(r.b).n;
          return (
            '<details class="regola"><summary>' +
            esc(titolo) +
            "</summary><p>" +
            esc(r.testo) +
            '</p><button data-regola="' +
            esc(r.id) +
            '">Modifica regola</button></details>'
          );
        })
        .join("");
    el("conflitti").hidden = !stato.conflitti.length;
    el("conflitti-lista").innerHTML = stato.conflitti
      .map((c) => "<li>" + esc(c.nome) + " · " + esc(c.motivo) + "</li>")
      .join("");
    consigli();
  }
  function consigli() {
    const stato = Archivio.stato,
      stagione = el("stagione").value;
    const note = [];
    const anziane = stato.scarpe
      .filter((p) => p.ultimo || (p.p === "andy" && p.o >= 3))
      .sort((a, b) =>
        (a.ultimo || "2026-10-21").localeCompare(b.ultimo || "2026-10-21"),
      );
    if (anziane.length) {
      const p = anziane[0];
      note.push([
        "Rotazione",
        p.n +
          " è con " +
          NOMI[p.p] +
          (p.ultimo
            ? " dal " + dataIt(p.ultimo)
            : " · " +
              p.d +
              (p.durata ? "" : " alla rilevazione del 21 ottobre")) +
          ". Valutate se è il momento di farla tornare sull’altra scarpiera.",
      ]);
    }
    const gruppo =
      stagione === "freddo" ? "caldo" : stagione === "caldo" ? "fresco" : null;
    const adatte = stato.scarpe.filter((p) => p.c === gruppo);
    if (adatte.length)
      note.push([
        stagione === "freddo" ? "Per i mesi freddi" : "Per i mesi caldi",
        adatte.map((p) => p.n).join(", ") +
          ". Considerate questi paia per la stagione, rispettando coppie fisse e fasce.",
      ]);
    for (const k of lati) {
      const testo =
        stato.profili[k === "andy" ? "preferenzeAndy" : "preferenzeFra"];
      if (testo) note.push(["Preferenze di " + NOMI[k], testo]);
    }
    note.push(
      ...stato.regole
        .filter((r) => r.tipo === "nota")
        .map((r) => ["Una vostra nota", r.testo]),
    );
    el("consigli-lista").innerHTML = note
      .map(
        ([t, d]) =>
          '<article class="consiglio"><h3>' +
          esc(t) +
          "</h3><p>" +
          esc(d) +
          "</p></article>",
      )
      .join("");
  }
  function apriScheda(id) {
    const p = perId(id);
    el("scheda-titolo").textContent = p.n;
    el("scheda-corpo").innerHTML =
      '<div class="detail-photo">' +
      immagine(p) +
      "</div><p>" +
      esc(p.descrizione) +
      "</p><dl><div><dt>Scarpiera</dt><dd>" +
      esc(NOMI[p.p]) +
      "</dd></div><div><dt>Ultimo scambio</dt><dd>" +
      (p.ultimo ? dataIt(p.ultimo) : esc(p.durata || "Sconosciuto")) +
      "</dd></div><div><dt>Fascia</dt><dd>" +
      (FASCE[p.v] ?? "Sconosciuta") +
      "</dd></div><div><dt>Calore</dt><dd>" +
      CALORE[p.c] +
      '</dd></div></dl><button class="primario" id="modifica-scarpa">Modifica scarpa</button> <button id="registra-da-scheda" type="button">Registra scambio avvenuto</button>';
    el("modifica-scarpa").onclick = () => {
      el("scheda").close();
      apriScarpa(p);
    };
    el("registra-da-scheda").onclick = () => {
      el("scheda").close();
      apriScambio(p.id);
    };
    el("scheda").showModal();
  }
  function prepara(id, oggetto = {}) {
    const dialog = el(id),
      form = dialog.querySelector("form.campi");
    form.reset();
    form.dataset.id = oggetto.id || "";
    form.dataset.rev = Archivio.revisione;
    form.querySelector("[role=alert]").textContent = "";
    for (const campo of form.elements) {
      if (!campo.name || !(campo.name in oggetto)) continue;
      if (campo.type === "checkbox") campo.checked = oggetto[campo.name];
      else campo.value = oggetto[campo.name] ?? "";
    }
    const elimina = form.querySelector(".elimina");
    if (elimina) elimina.hidden = !oggetto.id;
    dialog.showModal();
  }
  function apriScarpa(p) {
    el("aggiungi-titolo").textContent = p
      ? "Modifica scarpa"
      : "Aggiungi una scarpa";
    prepara(
      "aggiungi",
      p
        ? {
            ...p,
            nome: p.n,
            persona: p.p,
            valore: p.v,
            calore: p.c,
            data: p.ultimo,
            durata: p.durata ?? (p.o >= 3 ? p.d : ""),
            specchio: p.specchio ?? p.img === "shoe-18",
          }
        : {},
    );
    el("form-scarpa").elements.data.max = oggi();
  }
  function apriRegola(r) {
    el("regola-titolo").textContent = r
      ? "Modifica regola"
      : "Aggiungi una regola";
    el("regola-a").innerHTML = el("regola-b").innerHTML = opzioni(
      Archivio.stato.scarpe,
    );
    prepara("regola", r);
    el("tipo-regola").onchange();
  }
  function apriScambio(id, controparte, h) {
    const s = Archivio.stato;
    const scelti = h
      ? coinvolte(h)
      : [
          id,
          controparte ||
            coppieDi(s)
              .find((c) => c.includes(id))
              ?.find((i) => i !== id),
        ];
    el("scambio-titolo").textContent = h
      ? "Modifica scambio"
      : "Registra uno scambio avvenuto";
    prepara("scambio", h);
    for (const lato of lati) {
      const altro = lato === "andy" ? "fra" : "andy";
      el("scambio-" + lato).innerHTML =
        "<legend>" +
        esc(NOMI[lato]) +
        " → " +
        esc(NOMI[altro]) +
        "</legend>" +
        s.scarpe
          .filter((p) => h || p.p === lato)
          .map(
            (p) =>
              '<label class="check"><input type="checkbox" value="' +
              esc(p.id) +
              '" ' +
              ((h ? elenco(h[lato]) : scelti).includes(p.id) ? "checked" : "") +
              ">" +
              esc(p.n) +
              "</label>",
          )
          .join("");
    }
    el("scambio-data").max = oggi();
    el("scambio-data").value = h?.giorno || oggi();
    el("nota-giro").value = h?.nota || "";
    aggiornaVincolo();
  }
  function giro() {
    const lista = (k) =>
      Array.from(
        el("scambio-" + k).querySelectorAll(":checked"),
        (c) => c.value,
      );
    return {
      id: el("form-scambio").dataset.id || crypto.randomUUID(),
      andy: lista("andy"),
      fra: lista("fra"),
      giorno: el("scambio-data").value,
      nota: el("nota-giro").value.trim(),
      fasce: el("fasce-confermate").checked,
    };
  }
  function aggiornaVincolo() {
    const d = giro(),
      s = Archivio.stato;
    el("fasce-confermate").checked = false;
    el("accordo-fasce").hidden = true;
    try {
      if (!d.andy.length || !d.fra.length)
        throw Error("Scegli almeno un paio per lato.");
      el("accordo-fasce").hidden = !controllaGiro(
        s,
        d,
        s.storico.find((h) => h.id === d.id),
      );
      el("accordo-fasce-testo").textContent =
        "Abbiamo concordato le fasce e il numero di paia.";
      el("vincolo-scambio").textContent =
        "Selezione: " + d.andy.length + " ⇄ " + d.fra.length;
    } catch (err) {
      el("vincolo-scambio").textContent = err.message;
    }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.scarpa && (!e.detail || performance.now() > ignoraClickFino))
      apriScheda(d.scarpa);
    if (d.giro)
      apriScambio(
        null,
        null,
        Archivio.stato.storico.find((h) => h.id === d.giro),
      );
    if (d.regola)
      apriRegola(Archivio.stato.regole.find((r) => r.id === d.regola));
    if (d.dialog === "aggiungi") apriScarpa();
    if (d.dialog === "regola") apriRegola();
    if (d.dialog === "profili") prepara("profili", Archivio.stato.profili);
    if (d.dialog === "accesso") el("accesso").showModal();
  });
  el("nuovo-scambio").onclick = () => apriScambio();
  for (const k of lati) el("scambio-" + k).onchange = aggiornaVincolo;
  el("scambio-data").onchange = aggiornaVincolo;
  async function salva(form, tipo, crea) {
    const buttons = form.querySelectorAll("button");
    buttons.forEach((b) => (b.disabled = true));
    const msg = form.querySelector("[role=alert]");
    msg.textContent = "Salvataggio…";
    try {
      const rev = Number(form.dataset.rev);
      const dati = await crea(
        new FormData(form),
        form.dataset.id || crypto.randomUUID(),
      );
      await Archivio.registra(tipo, dati, rev);
      form.closest("dialog").close();
      avvisa(
        Archivio.condiviso
          ? "Modifica salvata nell’archivio condiviso."
          : "Modifica salvata sul dispositivo.",
      );
    } catch (err) {
      msg.textContent = err.message;
    } finally {
      buttons.forEach((b) => (b.disabled = false));
    }
  }
  function gestisci(id, tipo, crea, lista) {
    const form = el("form-" + id);
    form.onsubmit = (e) => {
      e.preventDefault();
      salva(form, tipo, crea);
    };
    if (lista)
      form.querySelector(".elimina").onclick = () => {
        if (
          confirm(
            lista === "storico"
              ? "Eliminare lo scambio e ripristinare le assegnazioni precedenti?"
              : "Eliminare questo elemento dalla collezione?",
          )
        )
          salva(form, "rimuovi", (_, id) => ({ lista, id }));
      };
  }
  gestisci(
    "scambio",
    "giro",
    () => {
      const d = giro();
      if (!d.andy.length || !d.fra.length || !el("avvenuto").checked)
        throw Error("Conferma i paia e lo scambio avvenuto.");
      return d;
    },
    "storico",
  );
  async function leggiFoto(file) {
    if (!file) return "";
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 15000000
    )
      throw new Error("Scegli una foto PNG, JPEG o WebP fino a 15 MB.");
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = document.createElement("canvas"),
        scala = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scala));
      canvas.height = Math.max(1, Math.round(bitmap.height * scala));
      canvas
        .getContext("2d")
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const foto = canvas.toDataURL("image/webp", 0.8);
      if (foto.length > 350000)
        throw new Error(
          "La foto è troppo dettagliata. Scegli un’immagine più piccola.",
        );
      return foto;
    } finally {
      bitmap.close();
    }
  }
  gestisci(
    "scarpa",
    "scheda",
    async (f, id) => {
      const foto = await leggiFoto(el("foto-nuova").files[0]);
      return {
        id,
        n: f.get("nome").trim(),
        descrizione: f.get("descrizione").trim(),
        p: f.get("persona"),
        v: Number(f.get("valore")) || null,
        c: f.get("calore"),
        data: f.get("data"),
        durata: f.get("durata").trim(),
        foto: foto || (f.has("nascondi") ? "" : null),
        nascondi: !foto && f.has("nascondi"),
        specchio: f.has("specchio"),
      };
    },
    "scarpe",
  );
  el("tipo-regola").onchange = () => {
    el("regola-paia").hidden = el("tipo-regola").value === "nota";
  };
  gestisci(
    "regola",
    "vincolo",
    (f, id) => ({ id, ...Object.fromEntries(f), testo: f.get("testo").trim() }),
    "regole",
  );
  gestisci("profili", "preferenze", (f) => ({
    ...Object.fromEntries(f),
    estremi: f.has("estremi"),
    distanza: Number(f.get("distanza")),
  }));
  el("cerca").oninput = disegna;
  el("stagione").onchange = consigli;
  const mese = Number(oggi().slice(5, 7));
  el("stagione").value = mese >= 4 && mese <= 9 ? "caldo" : "freddo";
  window.addEventListener("collezione-cambiata", () => {
    if (presa) termina({ pointerId: presa.pointer }, false);
    disegna();
    if (el("scheda").open) el("scheda").close();
    if (el("scambio").open)
      el("vincolo-scambio").textContent =
        "La collezione è stata aggiornata. Verifica le selezioni prima di confermare.";
  });
  el("esporta").onclick = () => {
    const stato = Archivio.stato;
    const dati = {
      ...Archivio.esporta(),
      profili: stato.profili,
      scarpe: stato.scarpe,
      storico: stato.storico,
      regole: stato.regole,
    };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(dati, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "shoe-rack-" + oggi() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  let presa = null;
  let ignoraClickFino = 0;
  let scorrimento = 0;
  document.addEventListener("pointerdown", (e) => {
    const handle =
      e.target.closest("[data-trascina]") ||
      (e.pointerType === "mouse" ? e.target.closest("[data-scarpa]") : null);
    if (!handle || !e.isPrimary || e.button !== 0) return;
    const scarpa = handle.closest(".vano").querySelector(".shoe-stage > *");
    presa = {
      id: handle.dataset.trascina || handle.dataset.scarpa,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      scarpa,
      handle,
    };
    handle.setPointerCapture(e.pointerId);
  });
  document.addEventListener(
    "pointermove",
    (e) => {
      if (!presa || presa.pointer !== e.pointerId) return;
      if (!presa.ombra) {
        if (Math.hypot(e.clientX - presa.x, e.clientY - presa.y) < 6) return;
        const rect = presa.scarpa.getBoundingClientRect();
        const ombra = presa.scarpa.cloneNode(true);
        ombra.classList.add("drag-shoe");
        ombra.setAttribute("aria-hidden", "true");
        ombra.inert = true;
        ombra.style.width = rect.width + "px";
        ombra.style.height = rect.height + "px";
        if (ombra instanceof HTMLImageElement) ombra.loading = "eager";
        document.body.append(ombra);
        presa.dx = presa.x - rect.left;
        presa.dy = presa.y - rect.top;
        presa.ombra = ombra;
        presa.scarpa.classList.add("in-presa");
      }
      presa.ombra.style.transform =
        "translate(" +
        (e.clientX - presa.dx) +
        "px," +
        (e.clientY - presa.dy) +
        "px)";
      presa.ultimoX = e.clientX;
      presa.ultimoY = e.clientY;
      aggiornaBersaglio();
      if (!scorrimento) scorrimento = requestAnimationFrame(scorriDurantePresa);
      e.preventDefault();
    },
    { passive: false },
  );
  function aggiornaBersaglio() {
    document
      .querySelectorAll(".drop-target")
      .forEach((n) => n.classList.remove("drop-target"));
    const sotto = document.elementFromPoint(presa.ultimoX, presa.ultimoY);
    const target = sotto?.closest("[data-lato]");
    presa.target =
      target && target.dataset.lato !== perId(presa.id).p ? target : null;
    presa.controparte = sotto?.closest("[data-id]")?.dataset.id;
    presa.target?.classList.add("drop-target");
  }
  function scorriDurantePresa() {
    scorrimento = 0;
    if (!presa?.ombra) return;
    const y = presa.ultimoY;
    const passo = y > innerHeight - 65 ? 14 : y < 65 ? -14 : 0;
    if (!passo) return;
    window.scrollBy(0, passo);
    aggiornaBersaglio();
    scorrimento = requestAnimationFrame(scorriDurantePresa);
  }
  function termina(e, conferma) {
    if (!presa || presa.pointer !== e.pointerId) return;
    const p = presa;
    if (p.ombra) ignoraClickFino = performance.now() + 300;
    cancelAnimationFrame(scorrimento);
    scorrimento = 0;
    presa = null;
    p.ombra?.remove();
    p.scarpa.classList.remove("in-presa");
    p.target?.classList.remove("drop-target");
    if (conferma && p.target && p.ombra) apriScambio(p.id, p.controparte);
    else if (conferma && !p.ombra && p.handle.dataset.trascina)
      apriScambio(p.id);
  }
  document.addEventListener("pointerup", (e) => termina(e, true));
  document.addEventListener("pointercancel", (e) => termina(e, false));
  window.addEventListener("blur", () => {
    if (presa) termina({ pointerId: presa.pointer }, false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && presa)
      termina({ pointerId: presa.pointer }, false);
  });
  el("scarpieri").addEventListener("keydown", (e) => {
    if (e.target.dataset.trascina && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      apriScambio(e.target.dataset.trascina);
    }
  });
  if (Archivio.errore) avvisa(Archivio.errore);
  disegna();
  preparaCollegamento();
  if (!ridotto.matches && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (voci) =>
        voci.forEach((v) => {
          if (v.isIntersecting) {
            v.target.classList.add("entrata");
            observer.unobserve(v.target);
          }
        }),
      { threshold: 0.08 },
    );
    document.querySelectorAll(".sezione").forEach((s) => observer.observe(s));
  }
})();
