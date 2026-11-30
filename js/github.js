/*
 * Publicação direto no GitHub.
 *
 * No modo de edição, quem tem o token do GitHub (só o dono do site) clica em
 * "Conectar GitHub" e cola o token uma vez. Depois disso, "Salvar e concluir"
 * grava num único commit o data/dados.js e as fotos e vídeos novos (pasta
 * img/enviados). A Vercel publica sozinha em cerca de 1 minuto.
 *
 * O token fica guardado só no navegador de quem colou. Ele nunca vai para o
 * código do site. Crie em github.com > Settings > Developer settings >
 * Fine-grained tokens, só para este repositório, com "Contents: Read and write".
 */
(function () {
  "use strict";

  const CONFIG = window.CONFIG || {};
  const REPO = CONFIG.GITHUB_REPO || "";
  const RAMO = CONFIG.GITHUB_BRANCH || "main";
  const CHAVE = "segundoD.githubToken";
  const API = "https://api.github.com/repos/" + REPO;

  function token() {
    try { return localStorage.getItem(CHAVE) || ""; } catch (e) { return ""; }
  }

  async function chamar(caminho, opcoes) {
    // cache: "no-store" evita que o navegador reaproveite uma resposta antiga do GitHub
    // (a API guarda respostas por 60 s, o que fazia o segundo "Salvar" falhar).
    const resposta = await fetch(API + caminho, Object.assign({ cache: "no-store" }, opcoes, {
      headers: Object.assign({
        Authorization: "Bearer " + token(),
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      }, opcoes && opcoes.body ? { "Content-Type": "application/json" } : {})
    }));
    if (!resposta.ok) {
      const erro = new Error("GitHub respondeu " + resposta.status);
      erro.status = resposta.status;
      try { erro.detalhe = (await resposta.json()).message; } catch (e) { /* sem corpo */ }
      throw erro;
    }
    return resposta.status === 204 ? null : resposta.json();
  }

  function paraBase64(blob) {
    return new Promise((resolve, reject) => {
      const leitor = new FileReader();
      leitor.onload = () => resolve(String(leitor.result).split(",")[1] || "");
      leitor.onerror = () => reject(leitor.error);
      leitor.readAsDataURL(blob);
    });
  }

  function textoBase64(texto) {
    const bytes = new TextEncoder().encode(texto);
    let binario = "";
    for (let i = 0; i < bytes.length; i += 0x8000) binario += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(binario);
  }

  window.GitHub = {
    repo: REPO,
    temToken: () => !!token(),

    salvarToken(valor) {
      try { localStorage.setItem(CHAVE, valor.trim()); } catch (e) { /* sem armazenamento */ }
    },

    esquecerToken() {
      try { localStorage.removeItem(CHAVE); } catch (e) { /* sem armazenamento */ }
    },

    /** Confere se o token funciona e pode gravar no repositório. */
    async testar() {
      await chamar("", {}); // o token enxerga o repositório?
      // Testa de verdade a permissão de gravar (Contents: Read and write) criando um arquivo
      // solto, que não entra em nenhum commit e o GitHub descarta sozinho.
      await chamar("/git/blobs", { method: "POST", body: JSON.stringify({ content: "teste", encoding: "utf-8" }) });
      return true;
    },

    /**
     * Grava tudo num commit só.
     * arquivos: [{ caminho: "data/dados.js", texto: "..." } ou { caminho: "img/enviados/x.jpg", blob: Blob }]
     * aoProgredir(n, total): chamado a cada arquivo enviado.
     */
    async publicar(arquivos, mensagem, aoProgredir) {
      const itens = [];
      let feitos = 0;
      for (const arquivo of arquivos) {
        const conteudo = arquivo.blob ? await paraBase64(arquivo.blob) : textoBase64(arquivo.texto);
        const blob = await chamar("/git/blobs", { method: "POST", body: JSON.stringify({ content: conteudo, encoding: "base64" }) });
        itens.push({ path: arquivo.caminho, mode: "100644", type: "blob", sha: blob.sha });
        feitos += 1;
        if (aoProgredir) aoProgredir(feitos, arquivos.length);
      }
      // Se outra gravação entrou no meio (erro 422 "not a fast forward"), lê de novo e tenta outra vez.
      for (let tentativa = 1; ; tentativa++) {
        const ref = await chamar("/git/ref/heads/" + RAMO, {});
        const commitAtual = await chamar("/git/commits/" + ref.object.sha, {});
        const arvore = await chamar("/git/trees", { method: "POST", body: JSON.stringify({ base_tree: commitAtual.tree.sha, tree: itens }) });
        const novo = await chamar("/git/commits", { method: "POST", body: JSON.stringify({ message: mensagem, tree: arvore.sha, parents: [ref.object.sha] }) });
        try {
          await chamar("/git/refs/heads/" + RAMO, { method: "PATCH", body: JSON.stringify({ sha: novo.sha }) });
          return novo.sha;
        } catch (erro) {
          if (erro.status !== 422 || tentativa >= 3) throw erro;
          await new Promise((r) => setTimeout(r, 1500 * tentativa));
        }
      }
    }
  };
})();
