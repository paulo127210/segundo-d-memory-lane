/*
 * Nuvem do Caderno de Memórias (Supabase).
 *
 * - Login com o e-mail da escola (@escola.pr.gov.br): a pessoa recebe um
 *   código de 6 números (ou um link) no e-mail.
 * - Conteúdo publicado: tabela "conteudo", linha id = 1, coluna "dados".
 * - Fotos e vídeos: bucket público "midias".
 *
 * Se SUPABASE_URL ou SUPABASE_CHAVE estiverem vazios em js/config.js,
 * a nuvem fica desligada e o site funciona só com data/dados.js.
 */
(function () {
  "use strict";

  const CONFIG = window.CONFIG || {};
  const DOMINIO = (CONFIG.DOMINIO_EMAIL || "escola.pr.gov.br").toLowerCase();
  const ativo = !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_CHAVE && window.supabase && window.supabase.createClient);
  const cliente = ativo
    ? window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_CHAVE, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "implicit" }
      })
    : null;

  let usuarioAtual = null;
  const ouvintes = [];

  function emailValido(email) {
    return new RegExp("^[^@\\s]+@" + DOMINIO.replace(/\./g, "\\.") + "$", "i").test((email || "").trim());
  }

  function avisar(evento) {
    ouvintes.forEach((fn) => {
      try { fn(evento, usuarioAtual); } catch (erro) { console.error(erro); }
    });
  }

  if (cliente) {
    cliente.auth.onAuthStateChange((evento, sessao) => {
      const usuario = sessao ? sessao.user : null;
      // Por segurança, quem não for do domínio da escola é desconectado na hora.
      if (usuario && !emailValido(usuario.email)) {
        cliente.auth.signOut();
        usuarioAtual = null;
        avisar("DOMINIO_INVALIDO");
        return;
      }
      usuarioAtual = usuario;
      avisar(evento);
    });
  }

  function extensao(tipo, nome) {
    const doNome = /\.([a-z0-9]{2,5})$/i.exec(nome || "");
    if (doNome) return doNome[1].toLowerCase();
    if (tipo === "image/jpeg") return "jpg";
    if (tipo === "video/mp4") return "mp4";
    return (tipo.split("/")[1] || "bin").toLowerCase();
  }

  function idAleatorio() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  window.Nuvem = {
    ativo,
    dominio: DOMINIO,
    emailValido,

    /** Recebe avisos de login/logout: fn(evento, usuario). */
    ouvir(fn) {
      ouvintes.push(fn);
    },

    usuario() {
      return usuarioAtual;
    },

    async carregarSessao() {
      if (!cliente) return null;
      const { data } = await cliente.auth.getSession();
      const usuario = data && data.session ? data.session.user : null;
      usuarioAtual = usuario && emailValido(usuario.email) ? usuario : null;
      return usuarioAtual;
    },

    /** Manda o código de acesso para o e-mail da escola. */
    async pedirCodigo(email) {
      if (!cliente) throw new Error("Nuvem desligada");
      const limpo = email.trim().toLowerCase();
      if (!emailValido(limpo)) throw new Error("DOMINIO");
      const volta = window.location.origin + window.location.pathname;
      const { error } = await cliente.auth.signInWithOtp({ email: limpo, options: { shouldCreateUser: true, emailRedirectTo: volta } });
      if (error) throw error;
    },

    /** Confere o código de 6 números que chegou no e-mail. */
    async confirmarCodigo(email, codigo) {
      if (!cliente) throw new Error("Nuvem desligada");
      const { data, error } = await cliente.auth.verifyOtp({ email: email.trim().toLowerCase(), token: codigo.trim(), type: "email" });
      if (error) throw error;
      return data.user;
    },

    async sair() {
      if (cliente) await cliente.auth.signOut();
      usuarioAtual = null;
    },

    /** Conteúdo publicado na nuvem (ou null se ainda não houver). */
    async carregarConteudo() {
      if (!cliente) return null;
      const { data, error } = await cliente.from("conteudo").select("dados, atualizado_em").eq("id", 1).maybeSingle();
      if (error) throw error;
      return data && data.dados ? data : null;
    },

    /** Publica o conteúdo para todo mundo ver. Precisa estar logado com @escola. */
    async publicar(dados) {
      if (!cliente) throw new Error("Nuvem desligada");
      if (!usuarioAtual) throw new Error("LOGIN");
      const { error } = await cliente.from("conteudo").upsert({
        id: 1,
        dados: dados,
        atualizado_em: new Date().toISOString(),
        atualizado_por: usuarioAtual.email
      });
      if (error) throw error;
    },

    /** Envia uma foto ou vídeo e devolve o endereço público. */
    async enviarArquivo(arquivo, pasta) {
      if (!cliente) throw new Error("Nuvem desligada");
      if (!usuarioAtual) throw new Error("LOGIN");
      const tipo = arquivo.type || "application/octet-stream";
      const caminho = (pasta || "fotos") + "/" + idAleatorio() + "." + extensao(tipo, arquivo.name);
      const { error } = await cliente.storage.from("midias").upload(caminho, arquivo, { contentType: tipo, cacheControl: "31536000", upsert: false });
      if (error) throw error;
      return cliente.storage.from("midias").getPublicUrl(caminho).data.publicUrl;
    }
  };
})();
