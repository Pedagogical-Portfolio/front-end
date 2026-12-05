# SIPED — Front-end

Interface web do SIPED (Sistema Integrado Pedagógico de Educação e Desenvolvimento), um portfólio pedagógico para a Educação Infantil e os anos iniciais do Ensino Fundamental. Projeto de TCC.

A API fica em outro repositório (`back-end`).

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, TanStack Query, react-hook-form com zod, React Router. É um PWA (vite-plugin-pwa) pensado primeiro para o celular de Professores e Responsáveis, com tela de computador para a coordenação.

## Como o código se organiza

Em camadas técnicas, nunca por módulo de negócio:

| Pasta | Conteúdo |
|---|---|
| `src/pages` | Uma tela por rota, agrupadas por perfil (`teacher`, `guardian`, `coordinator`, `principal`, `support`) |
| `src/components` | `ui` (botões, campos, modais), `data` (tabelas, cards, gráficos), `layout`, `print` (relatórios em PDF), `routing` |
| `src/services` | Chamadas à API e tipos de resposta |
| `src/hooks` | Hooks reutilizáveis (filtros na URL, ordenação, fila offline...) |
| `src/contexts` | Sessão, avisos e tamanho da fonte |
| `src/utils` | Funções puras e geradores de PDF |
| `e2e` | Testes de interface com Playwright |

Pontos de decisão:

- **Dados do servidor** só passam pelo TanStack Query, e o cache é persistido para leitura offline. **Registros pedagógicos e conteúdo diário** têm fila de escrita offline (IndexedDB), reenviada ao voltar a conexão com um `offlineId` que a API usa para não duplicar.
- **Identidade visual** definida em tokens de cor e tipografia em `src/index.css`, em tema de sala de aula (quadro-negro, madeira, lápis, giz). Componentes só usam os tokens, nunca hex solto nem valores arbitrários do Tailwind.
- **Relatórios em PDF** são desenhados com jsPDF e autoTable (texto vetorial). O relatório oficial de avaliação reproduz o documento da secretaria.
- **Regras de negócio ficam na API.** A tela só exibe o resultado (por exemplo, quais dias são letivos).

## Como rodar

Requisitos: Node 22 e a API rodando (veja o README do `back-end`).

```bash
npm install
cp .env.example .env     # VITE_API_URL=http://localhost:3000
npm run dev              # http://localhost:5173
```

As contas de demonstração estão no README do `back-end`.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Checagem de tipos e build de produção |
| `npm run typecheck` | Só a checagem de tipos |
| `npm run lint` | Oxlint |
| `npm test` | Testes de componente e de unidade (Vitest) |
| `npm run test:e2e` | Testes de interface (Playwright) |
| `npm run test:prints` | Tira prints das telas principais (não é teste) |

## Testes

- **Vitest e Testing Library:** `npm test`. No Windows, rode a partir de um terminal aberto com a letra do drive em maiúscula (`C:\...`); com minúscula o Vitest não acha o runner.
- **Playwright (caixa-preta, no navegador):** `npm run test:e2e`. Na primeira vez, instale o navegador com `npx playwright install chromium`. Os testes sobem a API (porta 3100) e o front-end (porta 5174) sozinhos, contra o **banco de teste** do `back-end`, e exigem o Docker com o Postgres no ar e o `DATABASE_URL_TEST` definido no `.env` do backend. Os prints de cada passo ficam em `test-results/prints`.
- **Cobertura:** `npx vitest run --coverage`.

## Variáveis de ambiente

| Variável | Para quê |
|---|---|
| `VITE_API_URL` | URL da API. Entra no build: mudar exige novo build |

## Deploy

Site estático no Render, em plano gratuito:

- Build `npm ci && npm run build`, pasta publicada `dist`.
- Regra de reescrita `/*` → `/index.html` (sem ela, recarregar uma rota interna dá 404).
- Cabeçalho `Cache-Control: no-cache` em `/index.html`, `/sw.js`, `/registerSW.js` e `/manifest.webmanifest`, e `public, max-age=31536000, immutable` em `/assets/*`. Sem isso o CDN guarda o `index.html` antigo e o app demora a ver a versão nova.
- Quem está com o app aberto vê o aviso "Nova versão disponível" em até 5 minutos e atualiza sem limpar o cache.
