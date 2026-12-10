/*
 * Caderno de Memórias do 2º Ano D
 * Lógica do site: exibe o conteúdo e permite editar tudo pelo próprio site
 * (textos, fotos, vídeos, itens).
 *
 * Com o GitHub conectado (js/github.js), "Salvar e concluir" grava o
 * data/dados.js e as fotos e vídeos novos direto no repositório, e a Vercel
 * publica para todo mundo. Sem o GitHub conectado, as alterações ficam só
 * no navegador (rascunho) e podem ser exportadas com "Baixar dados".
 */
(function () {
  "use strict";

  const CONFIG = window.CONFIG || {};
  const GitHub = window.GitHub || { temToken: () => false };
  const DOMINIO = (CONFIG.DOMINIO_EMAIL || "escola.pr.gov.br").toLowerCase();
  const CHAVE_EMAIL = "segundoD.email";
  const CHAVE_SESSAO = "segundoD.logado";
  const LISTAS = ["galeria", "linhaDoTempo", "equipe", "professores", "turma", "frases", "albuns"];

  let dados = clonar(window.DADOS || {});
  const VERSAO_PUBLICADA = resumoTexto(JSON.stringify(window.DADOS || {}));
  let copiaAntesDeEditar = null;
  let editando = false;
  let alterado = false;
  let destinoImagem = null; // função que recebe as mídias escolhidas: [{ src, tipo }]
  let aceitaVideo = false;
  // Fotos e vídeos escolhidos que ainda vão para o GitHub no próximo "Salvar": caminho -> Blob
  const pendentes = new Map();
  const previas = new Map(); // caminho -> endereço temporário para mostrar antes de publicar

  /* ---------- Utilidades ---------- */

  function resumoTexto(texto) {
    let h = 5381;
    for (let i = 0; i < texto.length; i++) h = ((h << 5) + h + texto.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + "-" + texto.length;
  }

  function clonar(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function novoId(prefixo) {
    return prefixo + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function el(tag, atributos, filhos) {
    const elemento = document.createElement(tag);
    Object.entries(atributos || {}).forEach(([chave, valor]) => {
      if (valor === undefined || valor === null) return;
      if (chave === "texto") elemento.textContent = valor;
      else if (chave === "classe") elemento.className = valor;
      else if (chave.startsWith("on")) elemento.addEventListener(chave.slice(2), valor);
      else elemento.setAttribute(chave, valor);
    });
    (filhos || []).forEach((filho) => filho && elemento.appendChild(filho));
    return elemento;
  }

  function mostrarMensagem(texto, tempo) {
    const caixa = document.getElementById("mensagem");
    caixa.textContent = texto;
    caixa.classList.add("visivel");
    clearTimeout(mostrarMensagem.timer);
    mostrarMensagem.timer = setTimeout(() => caixa.classList.remove("visivel"), tempo || 3800);
  }

  function imagemVazia(texto) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
      '<rect width="800" height="600" fill="#e9dfcc"/>' +
      '<g fill="none" stroke="#b9a98c" stroke-width="10" stroke-linejoin="round">' +
      '<rect x="310" y="230" width="180" height="130" rx="14"/><circle cx="400" cy="295" r="38"/>' +
      '<path d="M350 230l18-26h64l18 26"/></g>' +
      '<text x="400" y="420" font-family="Arial" font-size="26" fill="#8f7f63" text-anchor="middle">' +
      texto + "</text></svg>";
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  function fonteImagem(src) {
    if (src && previas.has(src)) return previas.get(src);
    return src ? src : imagemVazia(editando ? "Clique para escolher uma foto" : "Foto em breve");
  }

  function ehVideo(item) {
    return !!item && (item.tipo === "video" || /\.(mp4|webm|mov)$/i.test(item.src || ""));
  }

  function contarItens(itens) {
    const videos = itens.filter(ehVideo).length;
    const fotos = itens.length - videos;
    const partes = [];
    if (fotos || !videos) partes.push(fotos + (fotos === 1 ? " foto" : " fotos"));
    if (videos) partes.push(videos + (videos === 1 ? " vídeo" : " vídeos"));
    return partes.join(" e ");
  }

  function marcarAlterado() {
    alterado = true;
  }

  /* ---------- Rascunho no navegador (IndexedDB) ---------- */

  const banco = {
    abrir() {
      return new Promise((resolve, reject) => {
        if (!window.indexedDB) return reject(new Error("IndexedDB indisponível"));
        const pedido = indexedDB.open("caderno-segundo-d", 1);
        pedido.onupgradeneeded = () => pedido.result.createObjectStore("rascunho");
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
      });
    },
    async ler() {
      const db = await this.abrir();
      return new Promise((resolve, reject) => {
        const req = db.transaction("rascunho").objectStore("rascunho").get("dados");
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    },
    async gravar(valor) {
      const db = await this.abrir();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("rascunho", "readwrite");
        tx.objectStore("rascunho").put(valor, "dados");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async apagar() {
      const db = await this.abrir();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("rascunho", "readwrite");
        tx.objectStore("rascunho").delete("dados");
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  };

  /* ---------- Desenho da página ---------- */

  function desenharCampos() {
    document.querySelectorAll("[data-campo]").forEach((elemento) => {
      if (document.activeElement === elemento) return;
      elemento.textContent = dados[elemento.dataset.campo] || "";
    });
    document.querySelectorAll("img[data-imagem]").forEach((img) => {
      img.src = fonteImagem(dados[img.dataset.imagem]);
    });
    document.title = (dados.serie || "") + " " + (dados.letra || "") + " | " + (dados.subtitulo || "");
  }

  function ferramentas(lista, indice, extras) {
    const total = (dados[lista] || []).length;
    return el("div", { classe: "ferramentas" }, [
      ...(extras || []),
      indice > 0 ? el("button", { type: "button", texto: "↑", title: "Mover para cima", onclick: () => mover(lista, indice, -1) }) : null,
      indice < total - 1 ? el("button", { type: "button", texto: "↓", title: "Mover para baixo", onclick: () => mover(lista, indice, 1) }) : null,
      el("button", { type: "button", classe: "remover", texto: "Remover", onclick: () => remover(lista, indice) })
    ]);
  }

  function campoItem(tag, item, campo, classe) {
    return el(tag, { classe: classe, "data-item-campo": campo, texto: item[campo] || "" });
  }

  function botaoAdicionar(texto, acao) {
    return el("button", { type: "button", classe: "adicionar", texto: "+ " + texto, onclick: acao });
  }

  // Cartões da equipe da escola e dos professores, iguais aos dos alunos.
  // O campo "apelido" guarda o cargo ou a matéria.
  function desenharPessoas(container, lista, textoBotao, cargo) {
    (dados[lista] || []).forEach((pessoa, i) => {
      container.appendChild(
        el("article", { classe: "aluno", "data-id": pessoa.id }, [
          ferramentas(lista, i),
          el("img", { src: fonteImagem(pessoa.foto), alt: "Foto de " + (pessoa.nome || "pessoa"), loading: "lazy", "data-item-imagem": "foto" }),
          campoItem("h3", pessoa, "nome"),
          campoItem("p", pessoa, "apelido", "apelido"),
          campoItem("p", pessoa, "frase", "frase-aluno")
        ])
      );
    });
    if (!(dados[lista] || []).length) container.appendChild(el("p", { classe: "vazio", texto: "Ninguém cadastrado ainda." }));
    return botaoAdicionar(textoBotao, () => {
      dados[lista].push({ id: novoId("p"), nome: "Nome", apelido: cargo, frase: "Uma frase sobre a pessoa.", foto: "" });
      marcarAlterado();
      desenharListas();
    });
  }

  const desenhistas = {
    equipe(container) {
      return desenharPessoas(container, "equipe", "Adicionar diretor, pedagogo ou coordenador", "cargo");
    },

    professores(container) {
      return desenharPessoas(container, "professores", "Adicionar professor", "matéria");
    },

    galeria(container) {
      const fotos = dados.galeria || [];
      fotos.forEach((foto, i) => {
        const img = el("img", { src: fonteImagem(foto.src), alt: foto.legenda || "Foto da turma", loading: "lazy", "data-item-imagem": "src" });
        img.addEventListener("click", () => {
          if (!editando) abrirVisor(fotos, i, null);
        });
        container.appendChild(
          el("figure", { classe: "polaroid", "data-id": foto.id }, [ferramentas("galeria", i), img, campoItem("figcaption", foto, "legenda")])
        );
      });
      if (!fotos.length) container.appendChild(el("p", { classe: "vazio", texto: "Nenhuma foto ainda." }));
      return botaoAdicionar("Adicionar fotos", () => escolherImagens(true, (midias) => {
        midias.forEach((m) => dados.galeria.push({ id: novoId("g"), src: m.src, legenda: "Escreva uma legenda" }));
        marcarAlterado();
        desenharListas();
      }));
    },

    linhaDoTempo(container) {
      (dados.linhaDoTempo || []).forEach((marco, i) => {
        container.appendChild(
          el("li", { classe: "marco", "data-id": marco.id }, [
            ferramentas("linhaDoTempo", i),
            campoItem("span", marco, "data", "marco-data"),
            campoItem("h3", marco, "titulo"),
            campoItem("p", marco, "texto")
          ])
        );
      });
      if (!(dados.linhaDoTempo || []).length) container.appendChild(el("li", { classe: "vazio", texto: "Nenhum acontecimento ainda." }));
      return botaoAdicionar("Adicionar acontecimento", () => {
        dados.linhaDoTempo.push({ id: novoId("t"), data: "Mês", titulo: "Novo acontecimento", texto: "Conte o que aconteceu." });
        marcarAlterado();
        desenharListas();
      });
    },

    turma(container) {
      (dados.turma || []).forEach((aluno, i) => {
        container.appendChild(
          el("article", { classe: "aluno", "data-id": aluno.id }, [
            ferramentas("turma", i),
            el("img", { src: fonteImagem(aluno.foto), alt: "Foto de " + (aluno.nome || "aluno"), loading: "lazy", "data-item-imagem": "foto" }),
            campoItem("h3", aluno, "nome"),
            campoItem("p", aluno, "apelido", "apelido"),
            campoItem("p", aluno, "frase", "frase-aluno")
          ])
        );
      });
      if (!(dados.turma || []).length) container.appendChild(el("p", { classe: "vazio", texto: "Ninguém cadastrado ainda." }));
      return botaoAdicionar("Adicionar pessoa", () => {
        dados.turma.push({ id: novoId("a"), nome: "Nome", apelido: "apelido", frase: "Uma frase sobre a pessoa.", foto: "" });
        marcarAlterado();
        desenharListas();
      });
    },

    frases(container) {
      (dados.frases || []).forEach((frase, i) => {
        container.appendChild(
          el("figure", { classe: "bilhete", "data-id": frase.id }, [
            ferramentas("frases", i),
            campoItem("blockquote", frase, "texto"),
            campoItem("cite", frase, "autor")
          ])
        );
      });
      if (!(dados.frases || []).length) container.appendChild(el("p", { classe: "vazio", texto: "Nenhuma frase ainda." }));
      return botaoAdicionar("Adicionar frase", () => {
        dados.frases.push({ id: novoId("f"), texto: "Escreva a frase aqui", autor: "Quem disse" });
        marcarAlterado();
        desenharListas();
      });
    },

    albuns(container) {
      (dados.albuns || []).forEach((album, i) => {
        album.fotos = album.fotos || [];
        const capa = album.fotos.find((f) => f.src && !ehVideo(f));
        const adicionarFotos = el("button", {
          type: "button",
          texto: "+ Fotos e vídeos",
          onclick: (evento) => {
            evento.stopPropagation();
            escolherImagens(true, (midias) => {
              midias.forEach((m) => album.fotos.push(m.tipo === "video"
                ? { id: novoId("av"), src: m.src, tipo: "video", legenda: "" }
                : { id: novoId("af"), src: m.src, legenda: "" }));
              marcarAlterado();
              desenharListas();
            }, true);
          }
        });
        const cartao = el("article", { classe: "album", "data-id": album.id, tabindex: "0", role: "button", "aria-label": "Abrir álbum " + (album.titulo || "") }, [
          ferramentas("albuns", i, [adicionarFotos]),
          el("div", { classe: "album-pilha" }, [
            el("span"),
            el("span"),
            el("img", { src: fonteImagem(capa ? capa.src : ""), alt: "", loading: "lazy" })
          ]),
          campoItem("h3", album, "titulo"),
          el("p", { texto: contarItens(album.fotos) }),
          campoItem("p", album, "descricao")
        ]);
        const abrir = (evento) => {
          if (evento.target.closest(".ferramentas")) return;
          if (editando && evento.target.closest("[data-item-campo]")) return;
          if (!album.fotos.length) {
            mostrarMensagem(editando ? "Use o botão \"+ Fotos\" para colocar fotos neste álbum." : "Este álbum ainda não tem fotos.");
            return;
          }
          abrirVisor(album.fotos, 0, album);
        };
        cartao.addEventListener("click", abrir);
        cartao.addEventListener("keydown", (evento) => {
          if ((evento.key === "Enter" || evento.key === " ") && !evento.target.isContentEditable) {
            evento.preventDefault();
            abrir(evento);
          }
        });
        container.appendChild(cartao);
      });
      if (!(dados.albuns || []).length) container.appendChild(el("p", { classe: "vazio", texto: "Nenhum álbum ainda." }));
      return botaoAdicionar("Criar álbum", () => {
        dados.albuns.push({ id: novoId("al"), titulo: "Novo álbum", descricao: "Uma descrição curta.", fotos: [] });
        marcarAlterado();
        desenharListas();
      });
    }
  };

  function desenharListas() {
    LISTAS.forEach((lista) => {
      if (!Array.isArray(dados[lista])) dados[lista] = [];
      const container = document.querySelector('[data-lista="' + lista + '"]');
      if (!container) return;
      container.replaceChildren();
      const botao = desenhistas[lista](container);
      const anterior = container.nextElementSibling;
      if (anterior && anterior.classList.contains("adicionar")) anterior.remove();
      if (botao) container.after(botao);
    });
    aplicarEdicao();
  }

  function desenharTudo() {
    desenharCampos();
    desenharListas();
  }

  /* ---------- Edição de itens ---------- */

  function mover(lista, indice, direcao) {
    const itens = dados[lista];
    const destino = indice + direcao;
    if (destino < 0 || destino >= itens.length) return;
    [itens[indice], itens[destino]] = [itens[destino], itens[indice]];
    marcarAlterado();
    desenharListas();
  }

  function remover(lista, indice) {
    if (!window.confirm("Remover este item?")) return;
    dados[lista].splice(indice, 1);
    marcarAlterado();
    desenharListas();
  }

  function aplicarEdicao() {
    document.body.classList.toggle("editando", editando);
    document.querySelectorAll("[data-campo], [data-item-campo]").forEach((elemento) => {
      if (editando) {
        elemento.setAttribute("contenteditable", "plaintext-only");
        if (elemento.contentEditable !== "plaintext-only") elemento.setAttribute("contenteditable", "true");
        elemento.setAttribute("spellcheck", "true");
      } else {
        elemento.removeAttribute("contenteditable");
      }
    });
    document.querySelectorAll("img[data-item-imagem]").forEach((img) => {
      if (!img.getAttribute("src") || img.getAttribute("src").startsWith("data:image/svg")) {
        const item = acharItem(img);
        img.src = fonteImagem(item ? item[img.dataset.itemImagem] : "");
      }
    });
    document.querySelectorAll("img[data-imagem]").forEach((img) => {
      img.src = fonteImagem(dados[img.dataset.imagem]);
    });
  }

  function acharItem(elemento) {
    const cartao = elemento.closest("[data-id]");
    const container = elemento.closest("[data-lista]");
    if (!cartao || !container) return null;
    return (dados[container.dataset.lista] || []).find((item) => item.id === cartao.dataset.id) || null;
  }

  // Textos editados direto na página
  document.addEventListener("input", (evento) => {
    if (!editando) return;
    const alvo = evento.target;
    if (alvo.dataset && alvo.dataset.campo) {
      dados[alvo.dataset.campo] = alvo.textContent.trim();
      marcarAlterado();
    } else if (alvo.dataset && alvo.dataset.itemCampo) {
      const item = alvo.closest(".visor") ? visor.fotoAtual() : acharItem(alvo);
      if (item) {
        item[alvo.dataset.itemCampo] = alvo.textContent.trim();
        marcarAlterado();
      }
    }
  });

  // Ao sair de um campo, atualiza as outras cópias do mesmo texto (ex.: a letra da turma)
  document.addEventListener("focusout", (evento) => {
    if (editando && evento.target.dataset && evento.target.dataset.campo) desenharCampos();
  });

  // Enter não quebra linha em títulos curtos
  document.addEventListener("keydown", (evento) => {
    if (!editando || evento.key !== "Enter") return;
    const alvo = evento.target;
    const multilinha = ["P", "BLOCKQUOTE"].includes(alvo.tagName);
    if (alvo.isContentEditable && !multilinha) {
      evento.preventDefault();
      alvo.blur();
    }
  });

  // Trocar fotos clicando nelas no modo de edição
  document.addEventListener("click", (evento) => {
    if (!editando) return;
    const img = evento.target.closest("img[data-imagem], img[data-item-imagem]");
    if (!img || img.closest(".visor")) return;
    evento.preventDefault();
    if (img.dataset.imagem) {
      escolherImagens(false, ([m]) => {
        dados[img.dataset.imagem] = m.src;
        marcarAlterado();
        desenharCampos();
      });
    } else {
      const item = acharItem(img);
      if (!item) return;
      escolherImagens(false, ([m]) => {
        item[img.dataset.itemImagem] = m.src;
        marcarAlterado();
        desenharListas();
      });
    }
  });

  /* ---------- Fotos ---------- */

  const entradaImagem = document.getElementById("arquivo-imagem");

  function comGitHub() {
    return !!GitHub.temToken();
  }

  function guardarPendente(blob, pasta, ext) {
    const caminho = "img/enviados/" + pasta + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7) + "." + ext;
    pendentes.set(caminho, blob);
    previas.set(caminho, URL.createObjectURL(blob));
    return caminho;
  }

  function escolherImagens(varias, callback, permitirVideo) {
    destinoImagem = callback;
    aceitaVideo = !!permitirVideo;
    entradaImagem.multiple = varias;
    entradaImagem.accept = aceitaVideo ? "image/*,video/*" : "image/*";
    entradaImagem.value = "";
    entradaImagem.click();
  }

  function dataUrlParaBlob(dataUrl) {
    const [cabecalho, base64] = dataUrl.split(",");
    const tipo = (/data:([^;]+)/.exec(cabecalho) || [])[1] || "image/jpeg";
    const bytes = atob(base64);
    const lista = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) lista[i] = bytes.charCodeAt(i);
    return new Blob([lista], { type: tipo });
  }

  entradaImagem.addEventListener("change", async () => {
    const todos = Array.from(entradaImagem.files || []);
    const arquivos = todos.filter((f) => f.type.startsWith("image/") || (aceitaVideo && f.type.startsWith("video/")));
    if (!arquivos.length || !destinoImagem) return;
    const destino = destinoImagem;
    const limiteVideo = (CONFIG.VIDEO_MAX_MB || 50) * 1024 * 1024;
    const github = comGitHub();
    mostrarMensagem("Preparando " + arquivos.length + (arquivos.length === 1 ? " arquivo..." : " arquivos..."));
    const midias = [];
    let falhas = 0;
    for (const arquivo of arquivos) {
      try {
        if (arquivo.type.startsWith("video/")) {
          if (!github) {
            falhas += 1;
            mostrarMensagem("Para colocar vídeos, conecte o GitHub primeiro (botão Conectar GitHub).");
            continue;
          }
          if (arquivo.size > limiteVideo) {
            falhas += 1;
            mostrarMensagem("O vídeo " + arquivo.name + " passa de " + (CONFIG.VIDEO_MAX_MB || 50) + " MB. Corte ou diminua o vídeo e tente de novo.");
            continue;
          }
          const ext = ((/\.([a-z0-9]{2,4})$/i.exec(arquivo.name) || [])[1] || "mp4").toLowerCase();
          midias.push({ src: guardarPendente(arquivo, "video", ext), tipo: "video" });
        } else {
          const reduzida = await reduzirImagem(arquivo);
          const src = github ? guardarPendente(dataUrlParaBlob(reduzida), "foto", "jpg") : reduzida;
          midias.push({ src: src, tipo: "foto" });
        }
      } catch (erro) {
        console.error(erro);
        falhas += 1;
      }
    }
    destinoImagem = null;
    if (midias.length) destino(midias);
    if (falhas && !midias.length) return;
    else if (falhas) mostrarMensagem(midias.length + " enviados e " + falhas + " com problema. Lembre de salvar.");
    else mostrarMensagem((midias.length === 1 ? "Arquivo adicionado." : midias.length + " arquivos adicionados.") + " Lembre de salvar.");
  });

  function reduzirImagem(arquivo) {
    const largura = CONFIG.LARGURA_MAXIMA_FOTO || 1400;
    const qualidade = CONFIG.QUALIDADE_FOTO || 0.8;
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(arquivo);
      const img = new Image();
      img.onload = () => {
        const escala = Math.min(1, largura / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/jpeg", qualidade));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Imagem inválida"));
      };
      img.src = url;
    });
  }

  /* ---------- Visualizador de fotos ---------- */

  const visor = (function () {
    const janela = document.getElementById("visor");
    const img = janela.querySelector("img");
    const video = el("video", { controls: "", playsinline: "", preload: "metadata" });
    video.hidden = true;
    img.after(video);
    const legenda = janela.querySelector("figcaption");
    let fotos = [];
    let indice = 0;
    let album = null;
    let barraEdicao = null;

    function mostrar() {
      const foto = fotos[indice];
      if (!foto) return fechar();
      video.pause();
      if (ehVideo(foto)) {
        img.hidden = true;
        video.hidden = false;
        video.src = fonteImagem(foto.src);
      } else {
        video.hidden = true;
        video.removeAttribute("src");
        img.hidden = false;
        img.src = fonteImagem(foto.src);
        img.alt = foto.legenda || "Foto";
      }
      legenda.textContent = foto.legenda || "";
      if (album && editando) {
        legenda.dataset.itemCampo = "legenda";
        legenda.setAttribute("contenteditable", "true");
        if (!foto.legenda) legenda.textContent = "";
        legenda.setAttribute("data-dica", "Escreva uma legenda");
      } else {
        delete legenda.dataset.itemCampo;
        legenda.removeAttribute("contenteditable");
      }
      janela.querySelector(".anterior").hidden = fotos.length < 2;
      janela.querySelector(".proxima").hidden = fotos.length < 2;
      montarBarraEdicao();
    }

    function montarBarraEdicao() {
      if (barraEdicao) barraEdicao.remove();
      barraEdicao = null;
      if (!album || !editando) return;
      barraEdicao = el("div", { classe: "ferramentas", style: "display:flex;position:fixed;top:1rem;left:1rem;right:auto" }, [
        ehVideo(fotos[indice]) ? null : el("button", {
          type: "button",
          texto: "Trocar foto",
          onclick: () => escolherImagens(false, ([m]) => {
            fotos[indice].src = m.src;
            marcarAlterado();
            mostrar();
            desenharListas();
          })
        }),
        el("button", {
          type: "button",
          classe: "remover",
          texto: "Remover foto",
          onclick: () => {
            if (!window.confirm("Remover esta foto do álbum?")) return;
            fotos.splice(indice, 1);
            marcarAlterado();
            indice = Math.min(indice, fotos.length - 1);
            desenharListas();
            fotos.length ? mostrar() : fechar();
          }
        })
      ]);
      janela.appendChild(barraEdicao);
    }

    function abrir(lista, inicio, albumAtual) {
      fotos = lista;
      indice = inicio;
      album = albumAtual;
      mostrar();
      if (!janela.open) janela.showModal();
    }

    function fechar() {
      video.pause();
      if (janela.open) janela.close();
    }

    function passo(direcao) {
      if (fotos.length < 2) return;
      indice = (indice + direcao + fotos.length) % fotos.length;
      mostrar();
    }

    janela.querySelector(".visor-fechar").addEventListener("click", fechar);
    janela.querySelector(".anterior").addEventListener("click", () => passo(-1));
    janela.querySelector(".proxima").addEventListener("click", () => passo(1));
    janela.addEventListener("click", (evento) => {
      if (evento.target === janela || evento.target.tagName === "FIGURE") fechar();
    });
    janela.addEventListener("keydown", (evento) => {
      if (evento.target.isContentEditable) return;
      if (evento.key === "ArrowLeft") passo(-1);
      if (evento.key === "ArrowRight") passo(1);
    });
    janela.addEventListener("close", () => {
      video.pause();
      if (barraEdicao) barraEdicao.remove();
      barraEdicao = null;
    });

    return { abrir, fotoAtual: () => fotos[indice] };
  })();

  function abrirVisor(fotos, indice, album) {
    visor.abrir(fotos, indice, album);
  }

  /* ---------- Login e modo de edição ---------- */

  async function hashTexto(texto) {
    const bytes = new TextEncoder().encode(texto);
    const resumo = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(resumo)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  window.gerarHashSenha = async function (senha) {
    const hash = await hashTexto(String(senha));
    console.log("Cole em js/config.js, no campo SENHA_HASH:\n" + hash);
    return hash;
  };

  const janelaLogin = document.getElementById("login");
  const campoSenha = document.getElementById("senha");
  const erroLogin = document.getElementById("erro-login");

  function pedirLogin() {
    erroLogin.hidden = true;
    campoSenha.value = "";
    janelaLogin.showModal();
    campoSenha.focus();
  }

  document.getElementById("form-login").addEventListener("submit", async (evento) => {
    evento.preventDefault();
    if (!window.crypto || !crypto.subtle) {
      erroLogin.textContent = "Abra o site por http(s) ou localhost para usar o login.";
      erroLogin.hidden = false;
      return;
    }
    const hash = await hashTexto(campoSenha.value);
    if (hash === CONFIG.SENHA_HASH) {
      sessionStorage.setItem(CHAVE_SESSAO, "1");
      janelaLogin.close();
      entrarEdicao();
    } else {
      erroLogin.textContent = "Senha incorreta.";
      erroLogin.hidden = false;
      campoSenha.select();
    }
  });

  document.getElementById("cancelar-login").addEventListener("click", () => janelaLogin.close());

  const barraEdicao = document.querySelector(".barra-edicao");
  const botaoEditar = document.getElementById("btn-editar");

  function entrarEdicao() {
    copiaAntesDeEditar = clonar(dados);
    alterado = false;
    editando = true;
    botaoEditar.hidden = true;
    barraEdicao.hidden = false;
    desenharTudo();
    mostrarMensagem("Modo de edição: clique nos textos e nas fotos para alterar.");
  }

  function sairEdicao() {
    editando = false;
    botaoEditar.hidden = false;
    barraEdicao.hidden = true;
    desenharTudo();
  }

  botaoEditar.addEventListener("click", () => {
    const seguir = () => {
      if (sessionStorage.getItem(CHAVE_SESSAO) === "1") entrarEdicao();
      else pedirLogin();
    };
    seguir();
  });

  document.getElementById("btn-salvar").addEventListener("click", async () => {
    if (document.activeElement && document.activeElement.isContentEditable) document.activeElement.blur();
    if (!comGitHub() && janelaGitHub && !salvarSemGitHub) {
      // Sem o GitHub conectado, o salvamento ficaria só neste navegador: oferece conectar antes.
      depoisDeConectar = () => document.getElementById("btn-salvar").click();
      abrirConectarGitHub("Para salvar para todo mundo ver, conecte o GitHub. Se cancelar, as alterações ficam guardadas só neste navegador.");
      return;
    }
    if (comGitHub()) {
      try {
        // Fotos que ficaram guardadas dentro do conteúdo (rascunhos antigos) viram arquivos.
        converterImagensEmbutidas(dados);
        // Só sobem as fotos e vídeos que continuam sendo usados no conteúdo.
        const json = JSON.stringify(dados);
        const usados = Array.from(pendentes.entries()).filter(([caminho]) => json.includes(caminho));
        const arquivos = usados.map(([caminho, blob]) => ({ caminho: caminho, blob: blob }));
        arquivos.push({ caminho: "data/dados.js", texto: textoDadosJs() });
        mostrarMensagem("Gravando no GitHub...");
        await GitHub.publicar(arquivos, "Atualização do caderno pelo site", (n, total) => {
          if (total > 1) mostrarMensagem("Gravando no GitHub: " + n + " de " + total + "...");
        });
        pendentes.clear();
        try { await banco.apagar(); } catch (e) { /* sem rascunho */ }
        alterado = false;
        sairEdicao();
        mostrarAvisoRascunho(false);
        mostrarMensagem("Salvo no GitHub! Em cerca de 1 minuto todo mundo vê as alterações.");
        return;
      } catch (erro) {
        console.error(erro);
        const semAcesso = erro && (erro.status === 401 || erro.status === 403 || erro.status === 404);
        const detalhe = erro && erro.status ? " (GitHub " + erro.status + (erro.detalhe ? ": " + erro.detalhe : "") + ")" : "";
        mostrarMensagem((semAcesso
          ? "O GitHub recusou o token: ele precisa da permissão Contents: Read and write. Use Conectar GitHub e cole um token novo."
          : "Não consegui gravar no GitHub agora. Confira a internet e clique em Salvar de novo.") + detalhe, 12000);
        if (pendentes.size) {
          // Fotos ainda não enviadas só existem nesta página: mantém a edição aberta para tentar de novo.
          return;
        }
      }
    }
    salvarSemGitHub = false;
    try {
      await banco.gravar({ versaoBase: VERSAO_PUBLICADA, dados: dados });
      alterado = false;
      sairEdicao();
      mostrarAvisoRascunho(true);
      mostrarMensagem("Salvo neste navegador. Para publicar, entre em Editar e use Baixar dados.");
    } catch (erro) {
      console.error(erro);
      mostrarMensagem("Não consegui salvar no navegador. Use Baixar dados para não perder nada.");
    }
  });

  document.getElementById("btn-sair").addEventListener("click", () => {
    if (alterado && !window.confirm("Sair sem salvar? As alterações desta edição serão perdidas.")) return;
    if (alterado) dados = copiaAntesDeEditar;
    alterado = false;
    sessionStorage.removeItem(CHAVE_SESSAO);
    sairEdicao();
  });

  function converterImagensEmbutidas(obj) {
    Object.keys(obj).forEach((chave) => {
      const valor = obj[chave];
      if (typeof valor === "string" && valor.startsWith("data:image/") && valor.length > 200) {
        obj[chave] = guardarPendente(dataUrlParaBlob(valor), "foto", "jpg");
      } else if (valor && typeof valor === "object") {
        converterImagensEmbutidas(valor);
      }
    });
  }

  function textoDadosJs() {
    return "/*\n * Conteúdo do site. Este arquivo é gravado pelo botão \"Salvar e concluir\"\n" +
      " * (com o GitHub conectado) ou gerado pelo \"Baixar dados\" no modo de edição.\n */\n" +
      "window.DADOS = " + JSON.stringify(dados, null, 2) + ";\n";
  }

  document.getElementById("btn-baixar").addEventListener("click", () => {
    const blob = new Blob([textoDadosJs()], { type: "text/javascript" });
    const link = el("a", { href: URL.createObjectURL(blob), download: "dados.js" });
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(link.href);
      link.remove();
    }, 1000);
    mostrarMensagem("Arquivo dados.js baixado. Coloque na pasta data do projeto e envie ao GitHub.");
  });

  const entradaDados = document.getElementById("arquivo-dados");
  document.getElementById("btn-carregar").addEventListener("click", () => {
    entradaDados.value = "";
    entradaDados.click();
  });

  entradaDados.addEventListener("change", async () => {
    const arquivo = entradaDados.files && entradaDados.files[0];
    if (!arquivo) return;
    try {
      const texto = await arquivo.text();
      const inicio = texto.indexOf("{");
      const fim = texto.lastIndexOf("}");
      const novos = JSON.parse(texto.slice(inicio, fim + 1));
      if (typeof novos !== "object" || !("escola" in novos)) throw new Error("Arquivo sem os dados do site");
      dados = novos;
      marcarAlterado();
      desenharTudo();
      mostrarMensagem("Dados carregados. Clique em Salvar e concluir para guardar.");
    } catch (erro) {
      console.error(erro);
      mostrarMensagem("Esse arquivo não é um dados.js válido.");
    }
  });

  document.getElementById("btn-descartar").addEventListener("click", async () => {
    if (!window.confirm("Descartar o rascunho deste navegador e voltar ao conteúdo publicado?")) return;
    try {
      await banco.apagar();
    } catch (erro) {
      console.error(erro);
    }
    dados = clonar(window.DADOS || {});
    copiaAntesDeEditar = clonar(dados);
    alterado = false;
    mostrarAvisoRascunho(false);
    desenharTudo();
    mostrarMensagem("Rascunho descartado.");
  });

  window.addEventListener("beforeunload", (evento) => {
    if (editando && alterado) {
      evento.preventDefault();
      evento.returnValue = "";
    }
  });

  function mostrarAvisoRascunho(mostrar) {
    document.getElementById("aviso-rascunho").hidden = !mostrar;
  }

  /* ---------- Cadastro de acesso (e-mail da escola + código da turma) e cartinha ---------- */
  // Para ver o site é preciso se cadastrar com o e-mail @escola.pr.gov.br e o código da turma.
  // O site é só de arquivos (GitHub + Vercel): o cadastro fica guardado no navegador da pessoa.

  const janelaEscola = document.getElementById("login-escola");
  const janelaCartinha = document.getElementById("cartinha");
  const botaoConta = el("button", { type: "button", classe: "conta-botao", texto: "Sair" });
  const topo = document.querySelector(".topo");
  if (topo && janelaEscola) topo.appendChild(botaoConta);

  function emailValido(email) {
    return new RegExp("^[^@\\s]+@" + DOMINIO.replace(/\./g, "\\.") + "$", "i").test((email || "").trim());
  }

  function cadastroAtual() {
    try {
      const c = JSON.parse(localStorage.getItem(CHAVE_EMAIL) || "null");
      return c && c.email && emailValido(c.email) ? c : null;
    } catch (e) {
      return null;
    }
  }

  function liberarSite(liberado) {
    document.body.classList.toggle("bloqueado", !liberado);
  }

  function atualizarConta() {
    const cadastro = cadastroAtual();
    liberarSite(!!cadastro || !janelaEscola);
    botaoConta.hidden = !cadastro;
    if (cadastro) {
      botaoConta.title = "Você entrou como " + (cadastro.nome ? cadastro.nome + " (" + cadastro.email + ")" : cadastro.email);
      botaoConta.setAttribute("aria-label", "Sair. " + botaoConta.title);
    } else if (janelaEscola && !janelaEscola.open) {
      abrirCadastro();
    }
  }

  function abrirCadastro() {
    janelaEscola.querySelector(".erro").hidden = true;
    janelaEscola.showModal();
    document.getElementById("nome-escola").focus();
  }

  botaoConta.addEventListener("click", () => {
    if (editando && alterado && !window.confirm("Sair sem salvar as alterações?")) return;
    try { localStorage.removeItem(CHAVE_EMAIL); } catch (e) { /* sem armazenamento */ }
    if (editando) {
      dados = copiaAntesDeEditar || dados;
      alterado = false;
      sessionStorage.removeItem(CHAVE_SESSAO);
      sairEdicao();
    }
    atualizarConta();
  });

  if (janelaEscola) {
    // O cadastro não pode ser fechado sem preencher.
    janelaEscola.addEventListener("cancel", (evento) => evento.preventDefault());
    janelaEscola.querySelector("form").addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const nome = document.getElementById("nome-escola").value.trim();
      const email = document.getElementById("email-escola").value.trim().toLowerCase();
      const codigo = document.getElementById("codigo-turma").value.trim();
      const erro = janelaEscola.querySelector(".erro");
      const falhar = (texto) => { erro.textContent = texto; erro.hidden = false; };
      if (!nome) return falhar("Digite o seu nome.");
      if (!emailValido(email)) return falhar("Use o seu e-mail @" + DOMINIO + ".");
      if (CONFIG.CODIGO_TURMA_HASH) {
        if (!window.crypto || !crypto.subtle) return falhar("Abra o site pelo endereço da internet (https).");
        if ((await hashTexto(codigo)) !== CONFIG.CODIGO_TURMA_HASH) return falhar("Código da turma errado. Peça para o professor.");
      }
      try { localStorage.setItem(CHAVE_EMAIL, JSON.stringify({ nome: nome, email: email, quando: Date.now() })); } catch (e) { /* sem armazenamento */ }
      janelaEscola.close();
      atualizarConta();
      abrirCartinha(); // logo depois de entrar, aparece a cartinha
    });
  }

  function abrirCartinha() {
    if (!janelaCartinha) return;
    desenharCampos();
    aplicarEdicao();
    if (!janelaCartinha.open) janelaCartinha.showModal();
  }

  if (janelaCartinha) {
    janelaCartinha.querySelector("[data-fechar]").addEventListener("click", () => janelaCartinha.close());
    const botaoVerCartinha = document.getElementById("btn-cartinha");
    if (botaoVerCartinha) botaoVerCartinha.addEventListener("click", abrirCartinha);
  }

  /* ---------- Conectar o GitHub (só para quem edita) ---------- */

  const janelaGitHub = document.getElementById("janela-github");
  const botaoGitHub = document.getElementById("btn-github");

  function atualizarBotaoGitHub() {
    if (botaoGitHub) botaoGitHub.textContent = comGitHub() ? "✓ GitHub conectado" : "🔑 Conectar GitHub";
  }

  let depoisDeConectar = null;
  let salvarSemGitHub = false;

  function abrirConectarGitHub(aviso) {
    janelaGitHub.querySelector(".erro").hidden = true;
    const campoAviso = janelaGitHub.querySelector(".aviso-github");
    campoAviso.textContent = aviso || "";
    campoAviso.hidden = !aviso;
    document.getElementById("token-github").value = "";
    janelaGitHub.querySelector("[data-esquecer]").hidden = !comGitHub();
    janelaGitHub.showModal();
  }

  if (janelaGitHub && botaoGitHub) {
    atualizarBotaoGitHub();
    botaoGitHub.addEventListener("click", () => {
      depoisDeConectar = null;
      abrirConectarGitHub("");
    });
    janelaGitHub.querySelector("form").addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const valor = document.getElementById("token-github").value.trim();
      const erro = janelaGitHub.querySelector(".erro");
      if (!valor) return;
      GitHub.salvarToken(valor);
      try {
        await GitHub.testar();
        const seguir = depoisDeConectar;
        depoisDeConectar = null;
        janelaGitHub.close();
        atualizarBotaoGitHub();
        mostrarMensagem("GitHub conectado. Agora o Salvar e concluir grava direto no site.");
        if (seguir) seguir();
      } catch (e) {
        console.error(e);
        GitHub.esquecerToken();
        atualizarBotaoGitHub();
        erro.textContent = "Esse token não consegue gravar em " + GitHub.repo + ". Crie o token só para esse repositório com a permissão Contents: Read and write." + (e && e.status ? " (GitHub " + e.status + ")" : "");
        erro.hidden = false;
      }
    });
    janelaGitHub.querySelector("[data-fechar]").addEventListener("click", () => {
      const seguir = depoisDeConectar;
      depoisDeConectar = null;
      janelaGitHub.close();
      if (seguir) {
        // Cancelou: salva só neste navegador, como antes.
        salvarSemGitHub = true;
        seguir();
      }
    });
    janelaGitHub.querySelector("[data-esquecer]").addEventListener("click", () => {
      GitHub.esquecerToken();
      atualizarBotaoGitHub();
      janelaGitHub.close();
      mostrarMensagem("Token removido deste navegador.");
    });
  }

  /* ---------- Menu ---------- */

  const botaoMenu = document.querySelector(".menu-botao");
  const menu = document.getElementById("menu");
  botaoMenu.addEventListener("click", () => {
    const aberto = menu.classList.toggle("aberto");
    botaoMenu.setAttribute("aria-expanded", String(aberto));
  });
  menu.addEventListener("click", (evento) => {
    if (evento.target.tagName === "A") {
      menu.classList.remove("aberto");
      botaoMenu.setAttribute("aria-expanded", "false");
    }
  });

  if ("IntersectionObserver" in window) {
    const links = Array.from(menu.querySelectorAll("a"));
    const observador = new IntersectionObserver((entradas) => {
      entradas.forEach((entrada) => {
        if (!entrada.isIntersecting) return;
        links.forEach((link) => {
          const href = link.getAttribute("href") || "";
          if (href.includes("#")) link.classList.toggle("ativo", href.endsWith("#" + entrada.target.id));
        });
      });
    }, { rootMargin: "-40% 0px -55% 0px" });
    document.querySelectorAll("main section[id]").forEach((secao) => observador.observe(secao));
  }

  /* ---------- Início ---------- */

  async function iniciar() {
    desenharTudo();
    atualizarConta();
    try {
      const rascunho = await banco.ler();
      // Rascunhos antigos (sem versão) ou feitos sobre outra versão publicada são descartados,
      // para o navegador nunca esconder uma atualização enviada ao GitHub.
      if (rascunho && rascunho.versaoBase === VERSAO_PUBLICADA && rascunho.dados) {
        dados = rascunho.dados;
        mostrarAvisoRascunho(true);
        desenharTudo();
      } else if (rascunho) {
        await banco.apagar();
        mostrarMensagem("O site foi atualizado. O rascunho antigo deste navegador foi descartado.");
      }
    } catch (erro) {
      // Sem IndexedDB (ex.: navegação privada): o site funciona só com os dados publicados.
      console.warn("Rascunho indisponível:", erro);
    }
  }

  iniciar();
})();
