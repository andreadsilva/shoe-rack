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
      p.foto ||
      (NOMI_ASSET.has(p.img) ? "assets/shoes-small/" + p.img + ".webp" : "");
    return src
      ? '<img src="' + esc(src) + '" alt="" draggable="false" loading="lazy">'
      : '<span class="senza-foto">Foto da aggiungere</span>';
  };
  const opzioni = (paia) =>
    '<option value="">Scegli un paio</option>' +
    paia
      .map((p) => '<option value="' + esc(p.id) + '">' + esc(p.n) + "</option>")
      .join("");
  const errore = (id, e) => {
    el(id).textContent = e.message || "Salvataggio non riuscito. Riprova.";
  };
  const perId = (id) => Archivio.stato.scarpe.find((p) => p.id === id);
  const ridotto = matchMedia("(prefers-reduced-motion: reduce)");
  function avvisa(testo) {
    el("avviso").textContent = testo;
  }

  function disegna() {
    const stato = Archivio.stato;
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
          nome +
          "</h2><span>" +
          (lato === "andy" ? "Milano" : "Giù") +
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
                  : "Ultimo scambio sconosciuto") +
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
      [ids].flat().map((id, i) => {
        const paio = perId(id);
        return (
          '<div class="paio-storico">' + immagine(paio) +
          "<span>" + (i === 0 ? "<small>" + direzione + "</small>" : "") +
          esc(paio.n) + "</span></div>"
        );
      }).join("") +
      "</div>";
    el("storico").innerHTML = stato.storico
      .map((h) =>
        '<article class="riga-storico"><time datetime="' +
        h.giorno + '">' + dataIt(h.giorno) + "</time>" +
        latoStorico(h.andy, "Andy → Fra") +
        '<span class="scambio-segno" aria-hidden="true">⇄</span>' +
        latoStorico(h.fra, "Fra → Andy") +
        "</article>"
      )
      .join("");
    el("regole-lista").innerHTML = [
      [
        "Coppie fisse",
        COPPIE_FISSE.map((c) => c.map((id) => perId(id).n).join(" ↔ ")).join(
          ". ",
        ),
      ],
      [
        "Valore e stagione",
        "Le coppie facoltative rispettano le fasce di valore. Le differenze di una fascia richiedono un accordo. Le scarpe più leggere e le più calde non si scambiano tra loro.",
      ],
      ...stato.regole.map((r) => [
        r.tipo === "nota"
          ? "Nota"
          : r.tipo === "coppia"
            ? "Coppia fissa"
            : "Abbinamento vietato",
        r.testo +
          (r.tipo === "nota"
            ? ""
            : " · " + perId(r.a).n + " / " + perId(r.b).n),
      ]),
    ]
      .map(
        ([titolo, testo]) =>
          '<details class="regola"><summary>' +
          esc(titolo) +
          "</summary><p>" +
          esc(testo) +
          "</p></details>",
      )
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
            : " da " + p.d + " alla rilevazione del 21 ottobre") +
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
    note.push([
      "Da concordare",
      "Le Jordan 3 Cement sono le preferite di Andy. Le differenze di fascia vanno concordate per ogni scambio facoltativo.",
    ]);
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
      NOMI[p.p] +
      "</dd></div><div><dt>Ultimo scambio</dt><dd>" +
      (p.ultimo ? dataIt(p.ultimo) : "Sconosciuto") +
      "</dd></div><div><dt>Fascia</dt><dd>" +
      (FASCE[p.v] ?? "Sconosciuta") +
      "</dd></div><div><dt>Calore</dt><dd>" +
      CALORE[p.c] +
      '</dd></div></dl><button id="registra-da-scheda" type="button">Registra scambio avvenuto</button>';
    el("registra-da-scheda").onclick = () => {
      el("scheda").close();
      apriScambio(p.id);
    };
    el("scheda").showModal();
  }
  function apriScambio(id, controparte) {
    el("form-scambio").reset();
    for (const lato of ["andy", "fra"])
      el("scambio-" + lato).innerHTML = opzioni(
        Archivio.stato.scarpe.filter((p) => p.p === lato),
      );
    const paio = perId(id);
    if (paio) {
      el("scambio-" + paio.p).value = paio.id;
      const coppie = [
        ...COPPIE_FISSE,
        ...Archivio.stato.regole
          .filter((r) => r.tipo === "coppia")
          .map((r) => [r.a, r.b]),
      ];
      const coppia = coppie.find((c) => c.includes(id));
      const altro = perId(controparte) || perId(coppia?.find((i) => i !== id));
      if (altro && altro.p !== paio.p)
        el("scambio-" + altro.p).value = altro.id;
    }
    el("scambio-data").max = oggi();
    el("scambio-data").value = oggi();
    el("scambio-errore").textContent = "";
    aggiornaVincolo();
    el("scambio").showModal();
  }
  function aggiornaVincolo() {
    const a = perId(el("scambio-andy").value),
      b = perId(el("scambio-fra").value);
    const accordo = accordoFasce(Archivio.stato, a, b);
    el("vincolo-scambio").textContent =
      motivoAbbinamento(Archivio.stato, a, b) ||
      (accordo === "sconosciuta"
        ? "La fascia di almeno un paio è sconosciuta."
        : "L’abbinamento rispetta le regole registrate.");
    el("accordo-fasce").hidden = !accordo;
    el("accordo-fasce-testo").textContent =
      accordo === "sconosciuta"
        ? "Abbiamo concordato lo scambio anche se manca una fascia."
        : "Abbiamo concordato questa differenza di fascia.";
    el("fasce-confermate").checked = false;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.scarpa && (!e.detail || performance.now() > ignoraClickFino))
      apriScheda(b.dataset.scarpa);
    if (b.dataset.dialog) {
      el(b.dataset.dialog + "-errore")?.replaceChildren();
      if (b.dataset.dialog === "regola") {
        el("regola-a").innerHTML = el("regola-b").innerHTML = opzioni(
          Archivio.stato.scarpe,
        );
      }
      el(b.dataset.dialog).showModal();
    }
  });
  el("nuovo-scambio").onclick = () => apriScambio();
  for (const lato of ["andy", "fra"])
    el("scambio-" + lato).onchange = aggiornaVincolo;
  el("form-scambio").onsubmit = async (e) => {
    e.preventDefault();
    try {
      const a = perId(el("scambio-andy").value),
        b = perId(el("scambio-fra").value);
      if (!a || !b || !el("avvenuto").checked)
        throw new Error("Conferma i paia e lo scambio avvenuto.");
      await Archivio.registra("scambio", {
        andy: a.id,
        fra: b.id,
        giorno: el("scambio-data").value,
        fasce: el("fasce-confermate").checked,
        primaAndy: a.revisione,
        primaFra: b.revisione,
      });
      el("scambio").close();
      avvisa("Scambio registrato. Entrambe le scarpiere sono aggiornate.");
    } catch (err) {
      errore("scambio-errore", err);
    }
  };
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
  el("form-scarpa").onsubmit = async (e) => {
    e.preventDefault();
    const bottone = e.target.querySelector("[type=submit]");
    bottone.disabled = true;
    try {
      const f = new FormData(e.target);
      const foto = await leggiFoto(el("foto-nuova").files[0]);
      await Archivio.registra("scarpa", {
        id: crypto.randomUUID(),
        n: f.get("nome").trim(),
        descrizione: f.get("descrizione").trim(),
        p: f.get("persona"),
        v: Number(f.get("valore")),
        c: f.get("calore"),
        data: f.get("data"),
        foto,
      });
      el("aggiungi").close();
      e.target.reset();
      avvisa("Scarpa aggiunta alla collezione.");
    } catch (err) {
      errore("scarpa-errore", err);
    } finally {
      bottone.disabled = false;
    }
  };
  el("tipo-regola").onchange = () => {
    el("regola-paia").hidden = el("tipo-regola").value === "nota";
  };
  el("form-regola").onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target),
      tipo = f.get("tipo");
    try {
      await Archivio.registra("regola", {
        tipo,
        testo: f.get("testo").trim(),
        ...(tipo === "nota" ? {} : { a: f.get("a"), b: f.get("b") }),
      });
      el("regola").close();
      e.target.reset();
      el("regola-paia").hidden = true;
      avvisa("Regola salvata.");
    } catch (err) {
      errore("regola-errore", err);
    }
  };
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
