# CARF

Marca fictícia de automóveis elétricos portugueses, criada como projeto de demonstração.
Site estático (HTML/CSS/JS puro, sem dependências), com configurador, reservas e uma
simulação de mercado com mapa de Portugal.

- **Fundador / dono:** Filipe Pereira
- **Contacto:** filipepereira8708311@hotmail.com · 928 037 083
- **Morada:** CARF STAND (FLDA) · Estrada dos Luizes, 17, 2070-388 Pontével
- **Produção:** https://carf-sage.vercel.app
- **Código:** https://github.com/filipepereira411/carf

## Páginas

| Ficheiro | Descrição |
| --- | --- |
| `index.html` | Página inicial: herói, manifesto, gama, tecnologia, chamada à reserva |
| `modelos.html` | Detalhe dos três modelos + tabela comparativa |
| `tecnologia.html` | Plataforma Axis 800 V, CARF OS, segurança |
| `configurador.html` | Configurador com preço em tempo real (guarda em `localStorage`) |
| `reservar.html` | Formulário de reserva com validação (guarda em `localStorage`) |
| `mercado.sim.html` | Simulação de mercado: mapa de Portugal, compra, venda, carteira e garagem |
| `anuncios.html` | Classificados com fotos: grelha, pesquisa, filtro por modelo e ordenação |
| `anunciar.html` | Publicar/editar anúncio com upload de fotos (cliente ou admin) |
| `detalhes.html` | Detalhe do anúncio: galeria com miniaturas, preço, especificações e contactos |
| `aifilipe.html` | AI Filipe: assistente virtual local (FAQ/chat por regras) + painel de acesso ao PC |
| `interruptor.html` | Interruptor da permissão local do AI Filipe (`localStorage: carf:pc-access`) |
| `test-drive-virtual.html` | Test drive virtual em canvas, com teclado e botões táteis |
| `lojas.html` | CARF STAND (FLDA): morada, horário, contactos e mapa esquemático |
| `login.html` / `registo.html` / `conta.html` | Área de cliente: entrar, criar conta e ver dados locais |
| `admin/login.html` / `admin/registo.html` / `admin/index.html` | Administração separada: login, registo por convite e painel |

## Gama

| Modelo | Carroçaria | Autonomia | 0–100 km/h | Potência | Desde |
| --- | --- | --- | --- | --- | --- |
| CARF ONE | Berlina | 640 km | 3,1 s | 450 kW | 54 900 € |
| CARF ATLÂNTICO | SUV | 590 km | 4,2 s | 400 kW | 62 400 € |
| CARF MINHO | Citadino | 420 km | 6,8 s | 170 kW | 29 900 € |

## Como correr localmente

### Com o servidor Express (recomendado)

O `server.js` serve o site **e** guarda anúncios/fotos no disco. Precisa de Node 18+.

```powershell
cd "C:\Users\JCPereira\Desktop\Filipe Pereira\carf"
npm install
npm start          # ou: npm run dev  (reinicia ao guardar)
```

Abrir <http://localhost:3000>. A API fica na mesma origem (`/api/...`), por isso não há CORS.
Alterar a porta: `$env:PORT=8080; npm start`.

Este servidor é **só para uso local**: `server.js`, `package*.json`, `node_modules/`, `dados/`
e `uploads/` estão no `.vercelignore`, portanto a Vercel continua a publicar o site estático.

### Sem servidor (só ficheiros)

Também funciona sem Node: abrir o `index.html` no browser ou servir a pasta,
por exemplo `npx --yes serve . -l 4173` → <http://localhost:4173>. Nesse caso os anúncios
ficam no navegador (ver abaixo).

## Servidor local (`server.js`)

| Rota | Descrição |
| --- | --- |
| `GET /api/estado` | `{ ok: true, modo: "servidor", total }` — usado pelo frontend para detetar o modo |
| `GET /api/anuncios` | Lista de anúncios (filtro opcional `?autor=email`) |
| `GET /api/anuncios/:id` | Um anúncio (404 se não existir) |
| `POST /api/anuncios` | Cria anúncio; `multipart/form-data` com `dados` (JSON) e `fotos` (até 8) |
| `PUT /api/anuncios/:id` | Atualiza; `manter` (JSON com `src` das fotos a manter) + novas `fotos` |
| `PATCH /api/anuncios/:id/estado` | Muda o estado (`publicado`/`reservado`/`vendido`) |
| `DELETE /api/anuncios/:id` | Apaga o anúncio e as fotos em `uploads/` |
| `/uploads/*` | Fotos enviadas (estáticas) |

- **Onde ficam os dados:** metadados em `dados/anuncios.json`; ficheiros em `uploads/`
  (ambos ignorados pelo git e pela Vercel). Apagar `dados/anuncios.json` recria os 3 exemplos.
- **Limites:** 8 MB por ficheiro, 8 fotos, só `image/*`; título com 4+ caracteres e preço mínimo 100 €.
- **Bloqueios:** `/server.js`, `/package*.json`, `/dados/*` e `/.env*` devolvem 404.
- **Sem autenticação no servidor:** tal como o resto do site, o login é uma simulação no browser.
  Não expor este servidor na Internet sem antes acrescentar autenticação e HTTPS.


## Dados guardados no browser

Sem servidor, tudo é local; nenhum dado é enviado para terceiros. Com `npm start` os anúncios
e as fotos passam a ser servidos pelo Express (ver secção anterior).

| Chave `localStorage` | Conteúdo |
| --- | --- |
| `carf:config` | Configuração do carro (modelo, cor, jantes, interior, pack) |
| `carf:reservas` | Reservas submetidas no formulário |
| `carf:sim` | Estado da simulação de mercado (saldo, anúncios, garagem, movimentos) |
| `carf:anuncios` | Metadados dos classificados (título, preço, km, estado, lista de fotos) |
| `carf:pc-access` | Permissão local do AI Filipe (`on`/`off`) |

As fotos dos anúncios **não** ficam no `localStorage`: são comprimidas no browser
(máx. 1400 px, JPEG ~0,78) e guardadas em **IndexedDB** (`carf-anuncios` → loja `fotos`).
Assim evita-se o limite de ~5 MB do `localStorage`.

## Classificados com fotos (`anuncios.html`)

- **Quem pode publicar:** cliente com sessão (`login.html`) ou administrador (`admin/login.html`);
  a sessão é a mesma chave, pelo que o papel é detetado automaticamente em `anunciar.html`.
- **Upload:** arrastar e largar ou escolher ficheiros (JPG/PNG/WebP), até 8 fotos. A primeira é a capa;
  qualquer foto pode passar a capa com o botão **Capa**.
- **Detalhe:** `detalhes.html?id=…` (em produção `/detalhes?id=…`) com galeria, miniaturas,
  especificações, contactos por email/telefone e, para o dono ou admin, editar/estado/apagar.
- **Dois modos (`js/dados.js`):** o frontend tenta `GET /api/estado` no arranque.
  - **`servidor`** (quando corre `node server.js`): anúncios em `dados/anuncios.json`, fotos em
    `uploads/` — ficam guardados no PC e são visíveis em qualquer navegador que abra `localhost`.
  - **`local`** (Vercel ou ficheiros abertos diretamente): metadados em `localStorage`,
    fotos em IndexedDB. Só existem no navegador onde foram criados.
  As páginas não precisam de saber o modo: usam sempre `CARFDados.listar/obter/criar/atualizar/remover`.

## Simulação de mercado (`mercado.sim.html`)

- Mapa SVG de Portugal continental desenhado a partir de coordenadas reais (projeção linear lat/lon).
- 8 anúncios iniciais distribuídos por distrito; pinos laranja (outros) e verdes (teus).
- **Comprar**: debita a carteira virtual e envia o carro para a garagem.
- **Vender**: publica o teu carro no mapa com preço sugerido por depreciação (86%/ano + fator km).
- **Avançar 1 mês**: todos os anúncios depreciam 1,5% e somam 1 200 km.
- **Reiniciar**: repõe o estado inicial (carteira de 75 000 €).
- Contacto do vendedor nos anúncios do utilizador: Filipe Pereira.

## Estilo

- `css/estilo.css` — folha única, tema escuro com acento cobre (`#e39a4a`).
- `css/anuncios.css` — grelha de classificados, galeria e zona de upload de fotos.
- Sem fontes ou bibliotecas externas; SVGs próprios em `img/`.
- Acessibilidade: navegação por teclado, `aria-*`, foco visível, `prefers-reduced-motion`.

## Deploy

GitHub e Vercel já configurados:

```powershell
gh repo view filipepereira411/carf --web
cmd /c vercel --prod          # a partir da pasta do projeto
```

O projeto Vercel é estático (`cleanUrls` ativo via `vercel.json`); não é preciso framework
nem comando de build. O `.vercelignore` mantém o servidor Express fora do deploy
(`server.js`, `package.json`, `package-lock.json`, `node_modules/`, `dados/`, `uploads/`).
Em produção `/api/estado` devolve 404 e o site usa automaticamente o modo local.

## Aviso

Marca, modelos, especificações e preços são fictícios. A morada indicada é a única morada
comercial: **CARF STAND (FLDA), Estrada dos Luizes, 17, 2070-388 Pontével**. O site não vende
veículos reais e não recolhe dados para terceiros.

## Contas (demonstração local)

- **Cliente:** `/login.html` e `/registo.html` → `/conta.html`
- **Admin (separado):** `/admin/login.html` e `/admin/registo.html?convite=CARF-ADMIN-2026` → `/admin/`
- **Admin principal de demonstração:** email central `filipepereira8708311@hotmail.com` (ou utilizador `admin`) / palavra-passe `admin`. Criado automaticamente no primeiro login.
- O registo de admin exige convite (link ou código). Nesta demo o código base é `CARF-ADMIN-2026`.
- Os dados ficam apenas no browser (`localStorage`), sem backend. Isto é uma simulação, não segurança real.
