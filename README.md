# Caderno de Memórias do 2º Ano D

Site do 2º Ano D do Colégio Estadual Rodolpho Zaninelli. Ele reúne uma carta de boas-vindas, galeria de fotos, linha do tempo, turma, frases, uma página só de álbuns (com fotos e vídeos) e uma despedida com o código Turma2D.java. Foi feito com HTML, CSS e JavaScript, sem precisar instalar nada, e está publicado na Vercel.

Com a nuvem ligada (Supabase), quem entra com o e-mail @escola.pr.gov.br vê uma cartinha logo depois do login, e o que é salvo pelo modo de edição (textos, fotos e vídeos) aparece para todo mundo.

## Estrutura

```
index.html        página principal (capa, carta, galeria, linha do tempo, turma, frases, despedida)
albuns.html       página só dos álbuns (aba "Álbuns" do menu)
css/style.css     visual (cores, fontes, layout)
js/config.js      senha de edição, tamanho das fotos e dados da nuvem (Supabase)
js/nuvem.js       login com o e-mail da escola, conteúdo publicado e envio de fotos e vídeos
js/app.js         toda a lógica (exibição, edição, login, fotos, cartinha)
data/dados.js     conteúdo inicial do site (usado enquanto a nuvem não tiver nada publicado)
```

## Nuvem (Supabase)

- **Login:** o botão **Entrar** no topo pede o e-mail @escola.pr.gov.br. A pessoa recebe um código de 6 números (ou um link) no e-mail. E-mails de outros domínios são recusados.
- **Cartinha:** aparece logo depois do login, uma vez a cada login. O texto fica nos campos `cartinhaTitulo`, `cartinhaTexto` e `cartinhaAssinatura`. Para mudar, entre em **Editar**, clique em **✉ Cartinha**, escreva e depois **Salvar e concluir**.
- **Publicar:** no modo de edição, **Salvar e concluir** publica para todo mundo na hora (tabela `conteudo`, linha 1). Precisa estar logado com o e-mail da escola e saber a senha de edição.
- **Fotos e vídeos:** vão para o armazenamento `midias` do Supabase. Nos álbuns dá para mandar vídeos MP4 de até 50 MB (limite do plano grátis).
- **Limite de e-mails:** o envio de e-mail embutido do Supabase manda poucos e-mails por hora. Se muita gente for entrar ao mesmo tempo, configure um SMTP próprio no painel do Supabase (Authentication > Emails > SMTP).
- Depois que algo foi publicado na nuvem, o `data/dados.js` deixa de ser usado. Ele só vale se a nuvem estiver desligada (campos `SUPABASE_URL` e `SUPABASE_CHAVE` vazios em `js/config.js`) ou fora do ar.

## Como abrir

Dê dois cliques no `index.html`. Para usar o login de edição, abra o site por um endereço http, como o GitHub Pages, ou pelo Live Server do VS Code, porque alguns navegadores bloqueiam a verificação de senha quando o arquivo é aberto direto do disco.

## Como editar o conteúdo

1. Clique em **Editar**. Com a nuvem ligada, entre primeiro com o e-mail da escola. Depois digite a senha de edição (a padrão é `segundoD2026`).
2. Clique em qualquer texto para alterar. Clique em qualquer foto para trocar.
3. Use os botões **+ Adicionar** de cada seção e as setas ou **Remover** de cada item.
4. Clique em **Salvar e concluir**. Com a nuvem ligada e logado com o e-mail da escola, as alterações são publicadas na hora para todo mundo. Sem a nuvem, ficam guardadas só neste navegador.
5. Sem a nuvem, para publicar, entre em **Editar**, clique em **Baixar dados** e substitua o arquivo `data/dados.js` do projeto pelo que foi baixado. Depois envie para o GitHub. O **Baixar dados** também serve como cópia de segurança do conteúdo.

Quando uma versão nova do `dados.js` é publicada, o navegador descarta sozinho o rascunho antigo e mostra o conteúdo novo. Por isso, baixe e publique suas alterações antes de alguém enviar outra versão.

O botão **Carregar dados** abre um `dados.js` salvo antes. O **Descartar rascunho** apaga o que foi salvo no navegador e volta ao conteúdo publicado.

## Como trocar a senha

Abra o site, aperte F12, vá em Console e digite `gerarHashSenha("novaSenha")`. Copie o código que aparecer para o campo `SENHA_HASH` do arquivo `js/config.js`.

A senha só libera o modo de edição. O site publicado só muda quando alguém com acesso ao repositório envia um novo `data/dados.js`.

## Como publicar no GitHub Pages

1. Crie um repositório e envie todos os arquivos desta pasta.
2. No repositório, vá em **Settings → Pages**.
3. Em **Branch**, escolha `main` e a pasta `/ (root)` e salve.
4. Em alguns minutos o site fica disponível no endereço mostrado nessa página.

## Fotos e vídeos

As fotos e o vídeo trazidos do site antigo (Lovable) ficam na pasta `img/`, e o `dados.js` aponta para eles pelo caminho, por exemplo `img/turma-capa.jpg`.

As fotos enviadas pelo modo de edição são reduzidas automaticamente para no máximo 1400 px e ficam dentro do `dados.js`. Em um álbum com muitas fotos o arquivo fica grande. Se passar de 25 MB, o envio pelo site do GitHub falha, então coloque as fotos na pasta `img/` e use o caminho no lugar da imagem dentro do `dados.js`.

Os álbuns também mostram vídeos. Para colocar um, salve o arquivo `.mp4` na pasta `img/` e acrescente no álbum um item assim: `{ "id": "v1", "src": "img/meu-video.mp4", "tipo": "video", "legenda": "" }`.
