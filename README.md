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
| `login.html` / `registo.html` / `conta.html` | Área de cliente: entrar, criar conta e ver dados locais |
| `2fa.html` | Verificação em dois passos (TOTP) para todas as contas |
| `admin/login.html` / `admin/registo.html` / `admin/index.html` | Administração separada: login, registo por convite e painel |

## Gama

| Modelo | Carroçaria | Autonomia | 0–100 km/h | Potência | Desde |
| --- | --- | --- | --- | --- | --- |
| CARF ONE | Berlina | 640 km | 3,1 s | 450 kW | 54 900 € |
| CARF ATLÂNTICO | SUV | 590 km | 4,2 s | 400 kW | 62 400 € |
| CARF MINHO | Citadino | 420 km | 6,8 s | 170 kW | 29 900 € |

## Como correr localmente

Não há build nem instalação. Basta abrir o `index.html` no browser ou servir a pasta:

```powershell
cd "C:\Users\JCPereira\Desktop\Filipe Pereira\carf"
npx --yes serve . -l 4173
```

Depois abrir <http://localhost:4173>.

## Dados guardados no browser

Tudo é local; nenhum dado é enviado para servidores.

| Chave `localStorage` | Conteúdo |
| --- | --- |
| `carf:config` | Configuração do carro (modelo, cor, jantes, interior, pack) |
| `carf:reservas` | Reservas submetidas no formulário |
| `carf:sim` | Estado da simulação de mercado (saldo, anúncios, garagem, movimentos) |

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
- Sem fontes ou bibliotecas externas; SVGs próprios em `img/`.
- Acessibilidade: navegação por teclado, `aria-*`, foco visível, `prefers-reduced-motion`.

## Deploy

GitHub e Vercel já configurados:

```powershell
gh repo view filipepereira411/carf --web
cmd /c vercel --prod          # a partir da pasta do projeto
```

O projeto Vercel é estático (`cleanUrls` ativo via `vercel.json`); não é preciso framework
nem comando de build.

## Aviso

Marca, modelos, especificações e preços são fictícios. A morada indicada é a única morada
comercial: **CARF STAND (FLDA), Estrada dos Luizes, 17, 2070-388 Pontével**. O site não vende
veículos reais e não recolhe dados para terceiros.

## Contas (demonstração local)

- **Cliente:** `/login.html` e `/registo.html` → `/2fa.html` → `/conta.html`
- **Admin (separado):** `/admin/login.html` e `/admin/registo.html?convite=CARF-ADMIN-2026` → `/2fa.html` → `/admin/`
- **Admin principal de demonstração:** email central `filipepereira8708311@hotmail.com` (ou utilizador `admin`) / palavra-passe `admin`. Criado automaticamente no primeiro login.
- O registo de admin exige convite (link ou código). Nesta demo o código base é `CARF-ADMIN-2026`.
- **2FA (email/SMS):** depois da palavra-passe é pedido um código de 6 dígitos.
  - Email: envio por EmailJS (`service_2ybe3nm` / `template_a8tobfq`). Para ativar envio real, definir a **Public Key** do EmailJS em `js/auth.js`.
  - SMS: modo demonstração até configurar um backend/Twilio (site estático, sem envio real).
  - Sem Public Key/configuração, o código é mostrado no ecrã para teste (demonstração).
- Os dados ficam apenas no browser (`localStorage`), sem backend. Isto é uma simulação, não segurança real.
