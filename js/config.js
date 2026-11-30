/*
 * Configurações do Caderno de Memórias.
 *
 * SENHA DE EDIÇÃO
 * A senha padrão é: segundoD2026
 * Para trocar, gere o SHA-256 da nova senha e cole abaixo.
 * Jeito fácil: abra o site, aperte F12, vá em "Console" e digite:
 *   gerarHashSenha("minhaNovaSenha")
 * Copie o resultado para SENHA_HASH.
 *
 * Importante: esta senha só libera o modo de edição no navegador.
 * O que vai para o ar é o arquivo data/dados.js que você envia ao GitHub,
 * então quem não tem acesso ao repositório não consegue mudar o site publicado.
 */
window.CONFIG = {
  // Repositório onde o botão "Salvar e concluir" grava as alterações
  // (precisa do token do GitHub colado no modo de edição, botão "Conectar GitHub").
  GITHUB_REPO: "paulo127210/segundo-d-memory-lane",
  GITHUB_BRANCH: "main",
  // Para ver o site é preciso se cadastrar com um e-mail deste domínio...
  DOMINIO_EMAIL: "escola.pr.gov.br",
  // ...e com o código da turma. O código padrão é: turma2D
  // Para trocar, use gerarHashSenha("novoCodigo") no Console (F12) e cole o resultado aqui.
  CODIGO_TURMA_HASH: "7c9a92bb48bdbe2e181b9f8057f4048b9e57728e01553b6ee816a58b7d9cfa75",
  // Tamanho máximo de vídeo enviado pelo site (o GitHub recusa arquivos acima de 100 MB).
  VIDEO_MAX_MB: 50,

  SENHA_HASH: "18f76ac3feea41a5d5295294ef6524fc6ca3532214d8dc59ddc91cbebc27c99f",
  // Tamanho máximo (em pixels) das fotos enviadas pelo modo de edição.
  LARGURA_MAXIMA_FOTO: 1400,
  QUALIDADE_FOTO: 0.8
};
