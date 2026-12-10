# Caderno de Memórias do 2º Ano D

Site do 2º Ano D do Colégio Estadual Rodolpho Zaninelli. Ele reúne uma carta de boas-vindas, galeria de fotos, linha do tempo, equipe da escola, professores, turma, frases, uma página só de álbuns (com fotos e vídeos) e uma despedida com o código Turma2D.java. Foi feito com HTML, CSS e JavaScript, sem precisar instalar nada. Tudo fica guardado neste repositório do GitHub e a Vercel publica sozinha.

Quem entra com o e-mail @escola.pr.gov.br vê uma cartinha logo depois de entrar. O que é salvo pelo modo de edição (textos, fotos e vídeos) vai direto para o GitHub e aparece para todo mundo.

## Estrutura

```
index.html        página principal (capa, carta, galeria, linha do tempo, equipe, professores, turma, frases, despedida)
albuns.html       página só dos álbuns (aba "Álbuns" do menu)
css/style.css     visual (cores, fontes, layout)
js/config.js      senha de edição, tamanho das fotos, repositório do GitHub e domínio do e-mail
js/github.js      grava as alterações, fotos e vídeos direto no GitHub
js/app.js         toda a lógica (exibição, edição, entrada com e-mail, cartinha, fotos)
data/dados.js     conteúdo do site (textos e caminhos das fotos)
img/enviados/     fotos e vídeos enviados pelo site
```

## Salvar no GitHub direto pelo site

1. Crie um token no GitHub: **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**. Em **Repository access** escolha só `segundo-d-memory-lane` e em **Permissions > Contents** marque **Read and write**.
2. No site, clique em **Editar**, digite a senha e clique em **🔑 Conectar GitHub**. Cole o token e clique em **Conectar**. Isso é feito uma vez por navegador.
3. Edite o que quiser (textos, fotos, vídeos nos álbuns) e clique em **Salvar e concluir**. O site grava tudo num commit só, e em cerca de 1 minuto a Vercel publica para todo mundo.

Se duas gravações acontecerem quase juntas, o site tenta de novo sozinho (até 3 vezes). Ao conectar, o site testa se o token consegue gravar. Se aparecer erro, o token foi criado sem a permissão **Contents: Read and write** ou sem marcar o repositório: crie outro.

Se clicar em **Salvar e concluir** sem o GitHub conectado, o site pede o token antes. Cancelando, as alterações ficam só naquele navegador (aviso no topo da página). Fotos que tinham ficado só no navegador são transformadas em arquivos na pasta `img/enviados` no próximo salvamento com o GitHub conectado.

O token fica guardado só no navegador de quem colou e nunca vai para o código. Não compartilhe o token. Para tirar de um navegador, abra **Conectar GitHub** e clique em **Desconectar**.

Vídeos: MP4 de até 50 MB (o GitHub recusa arquivos acima de 100 MB). Vídeos só podem ser enviados com o GitHub conectado.

## Equipe da escola e professores

Antes da turma há duas áreas com cartões iguais aos dos alunos: uma para diretores, pedagogos e coordenadores e outra para professores. Para preencher, entre em **Editar**, clique em **+ Adicionar diretor, pedagogo ou coordenador** ou **+ Adicionar professor**, escreva nome, cargo ou matéria e frase, clique na foto para escolher a imagem e use **Salvar e concluir**. No `data/dados.js` elas ficam nas listas `equipe` e `professores`.

## Cadastro de acesso e cartinha

- Para ver o site é preciso fazer o **cadastro da turma**: nome, e-mail @escola.pr.gov.br e o **código da turma**. O código padrão é `turma2D`. Para trocar, abra o site, aperte F12, vá em Console, digite `gerarHashSenha("novoCodigo")` e cole o resultado no campo `CODIGO_TURMA_HASH` do `js/config.js`.
- O cadastro fica guardado no navegador da pessoa. O botão **Sair** do topo apaga o cadastro daquele navegador.
- Logo depois do cadastro aparece a cartinha. O texto fica nos campos `cartinhaTitulo`, `cartinhaTexto` e `cartinhaAssinatura`. Para mudar, entre em **Editar**, clique em **✉ Cartinha**, escreva e depois **Salvar e concluir**.
- Limite: como o site é só de arquivos (sem servidor), o cadastro esconde o conteúdo de quem não tem o código, mas quem souber o endereço exato de uma foto ainda consegue abri-la. O site antigo do Lovable tinha pedidos de acesso aprovados pelo professor porque usava um banco de dados.

## Como abrir

Dê dois cliques no `index.html`. Para usar o login de edição, abra o site por um endereço http, como o GitHub Pages, ou pelo Live Server do VS Code, porque alguns navegadores bloqueiam a verificação de senha quando o arquivo é aberto direto do disco.

## Como editar o conteúdo

1. Clique em **Editar** e digite a senha de edição. A senha padrão é `segundoD2026`.
2. Clique em qualquer texto para alterar. Clique em qualquer foto para trocar.
3. Use os botões **+ Adicionar** de cada seção e as setas ou **Remover** de cada item.
4. Clique em **Salvar e concluir**. Com o GitHub conectado, as alterações são gravadas no repositório e publicadas para todo mundo. Sem o GitHub conectado, ficam guardadas só neste navegador.
5. Sem o GitHub conectado, dá para publicar à mão: clique em **Baixar dados**, substitua o `data/dados.js` do projeto pelo arquivo baixado e envie para o GitHub. O **Baixar dados** também serve como cópia de segurança.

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
