# CARF

Marca fictícia de automóveis elétricos portugueses, criada como projeto de demonstração.
Site estático (HTML/CSS/JS puro, sem dependências), com configurador, reservas e uma
simulação de mercado com mapa de Portugal.

- **Fundador / dono:** Filipe Pereira
- **Contacto:** filipepereira8708311@hotmail.com · 928 037 083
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

Marca, modelos, especificações, preços e moradas são fictícios. O site não vende veículos
reais e não recolhe dados para terceiros.
