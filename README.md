# GesImo — Frontend

## Sobre o projeto

O **GesImo** nasceu como o Projeto Integrador V do curso de Análise e Desenvolvimento de Sistemas (ADS) — um trabalho acadêmico com prazo e escopo de disciplina, pensado para demonstrar competências de desenvolvimento full-stack no cenário da gestão de imóveis para locação.

Visando além do âmbito acadêmico, o projeto também nasceu de uma demanda real de uma administradora de imóveis que precisava de controle de contratos, cálculo de impostos, reajuste de aluguel, repasses a proprietários, emissão de recibos, entre outros. Após o término do projeto integrador, o escopo foi expandido e GesImo passou a ser aprimorado com o objetivo de evoluir até um nível de qualidade e robustez aplicável a uma empresa real do ramo imobiliário. Isso significa que decisões de arquitetura, segurança (como a autenticação com access/refresh token e cookies `httpOnly`) e resiliência (retries automáticos, tratamento de erros rastreável) foram incorporadas mesmo quando iam além do que a disciplina exigia no primeiro momento, porque fazem sentido para um sistema que um dia pode rodar em produção.

O sistema cobre o fluxo operacional de uma administradora de imóveis:

- Cadastro de **locadores** (proprietários) e **locatários** (inquilinos pessoa física ou jurídica);
- Cadastro de **imóveis** e dos **contratos de locação** vinculados a eles;
- Lançamento e controle de **despesas** (incluindo o aluguel mensal);
- **Agendamento de visitas** aos imóveis;
- Cálculo de **IRRF** sobre o aluguel, com tabelas progressivas versionadas por vigência;
- Registro de **índices econômicos** (IGP-M/IPCA) para reajuste de aluguel;
- Registro de **repasses** (pagamentos) feitos aos locadores;
- Emissão de **recibos de aluguel**, tanto para o locador (comprovando o repasse líquido) quanto para o locatário (comprovando o pagamento do aluguel).

Este repositório contém **apenas o frontend**. Ele não funciona isoladamente: depende do API Gateway e dos microsserviços de backend do GesImo, descritos na seção de arquitetura abaixo.

## Sumário

- [Arquitetura do sistema](#arquitetura-do-sistema)
- [Tecnologias utilizadas (frontend)](#tecnologias-utilizadas-frontend)
- [Pré-requisitos](#pré-requisitos)
- [Como executar o projeto completo](#como-executar-o-projeto-completo)
  - [Opção 1 — Docker Compose](#opção-1--docker-compose-mais-simples)
  - [Opção 2 — Scripts PowerShell (dev, com hot reload)](#opção-2--scripts-powershell-dev-com-hot-reload)
  - [Opção 3 — Manual, serviço por serviço](#opção-3--manual-serviço-por-serviço)
- [Executando só o frontend](#executando-só-o-frontend)
- [Scripts disponíveis](#scripts-disponíveis)
- [Estrutura do projeto (frontend)](#estrutura-do-projeto-frontend)

## Arquitetura do sistema

O GesImo é dividido em microsserviços independentes (cada um com seu próprio banco de dados), um API Gateway que centraliza o acesso a eles, e este frontend:

| Repositório | Serviço | Porta padrão | Responsabilidade |
|---|---|---|---|
| `gesimo-gateway` | API Gateway | 4000 | Porta de entrada única; encaminha as requisições aos microsserviços e valida os tokens JWT |
| `gesimo-auth` | Autenticação | 3000 | Usuários, papéis (roles), login e emissão de tokens |
| `gesimo-locador` | Locadores | 3001 | Locadores (proprietários) e seus endereços |
| `gesimo-locatario` | Locatários | 3002 | Locatários (pessoa física/jurídica), CPF/CNPJ |
| `gesimo-imoveis` | Imóveis | 3003 | Imóveis, contratos, despesas, tabelas de IRRF, índices de reajuste e recibos de aluguel |
| `api-agendamento-visitas` | Agendamentos | 3004 | Agendamento de visitas aos imóveis |
| `gesimo-repasses` | Repasses | 3005 | Registro dos repasses (pagamentos) feitos aos locadores |
| `gesimo-front` | **Frontend (este repositório)** | 5173 (dev) / 80 (docker) | Interface web consumida pelos usuários finais |

O frontend **nunca** fala diretamente com os microsserviços — todas as requisições passam pelo `gesimo-gateway`, que valida o token JWT e encaminha para o serviço correto.

**Autenticação:** o login gera um *access token* de curta duração (15 minutos). Ao marcar "Manter-se conectado", um *refresh token* de 15 dias é emitido e guardado pelo navegador em um cookie `httpOnly` (nunca acessível via JavaScript), permitindo renovar a sessão automaticamente sem exigir um novo login.

## Tecnologias utilizadas (frontend)

- **[React 19](https://react.dev/)** — biblioteca para construção da interface (SPA)
- **[Vite](https://vite.dev/)** — build tool e servidor de desenvolvimento
- **[React Router](https://reactrouter.com/)** — roteamento entre páginas
- **[Tailwind CSS](https://tailwindcss.com/)** — estilização utilitária
- **[Axios](https://axios-http.com/)** + **[axios-retry](https://github.com/JustinBeckwith/axios-retry)** — cliente HTTP com retries automáticos (backoff exponencial) para maior resiliência a falhas transitórias de rede
- **[Recharts](https://recharts.org/)** — gráficos do dashboard
- **[date-fns](https://date-fns.org/)** — manipulação de datas
- **[Lucide React](https://lucide.dev/)** — ícones
- **ESLint** — padronização e qualidade do código

> O restante do sistema (gateway e microsserviços) é construído em **NestJS** (Node.js/TypeScript), com **Prisma ORM** sobre bancos **MySQL/MariaDB** independentes por serviço.

## Pré-requisitos

- [Node.js](https://nodejs.org/) 18 ou superior e npm
- [MySQL ou MariaDB](https://mariadb.org/) rodando localmente (um usuário `root` sem senha e um banco por serviço, conforme os `.env.example` de cada repositório)
- Para a Opção 1: [Docker](https://www.docker.com/) e Docker Compose
- Repositórios dos demais serviços do GesImo clonados na mesma pasta raiz: `gesimo-gateway`, `auth-api`, `api-locador`, `api-microservico-locatario`, `microsservico-imoveis`, `api-agendamento-visitas`, `api-repasses`

## Como executar o projeto completo

### Opção 1 — Docker Compose (mais simples)

Com todos os repositórios dos serviços clonados na mesma pasta e um arquivo `Docker-compose.yml` na raiz:

```bash
docker compose -f Docker-compose.yml up --build
```

Isso constrói e inicia os oito serviços em uma mesma rede Docker. O frontend fica disponível em `http://localhost` (porta 80) e o gateway em `http://localhost:4000`. É necessário um MySQL/MariaDB acessível em `host.docker.internal:3306`, com os bancos `db_auth`, `db_locadores`, `db_locatarios`, `db_imoveis`, `db_agendamentos` e `db_repasses` já criados.


### Opção 2 — Manual, serviço por serviço

Para cada backend (`gesimo-auth`, `gesimo-locador`, `gesimo-locatario`, `gesimo-imoveis`, `api-agendamento-visitas`, `gesimo-repasses`, `gesimo-gateway`):

```bash
cd <pasta-do-serviço>
npm install
# configure o .env a partir do .env.example
npx prisma generate            # quando o serviço usa Prisma
npm run start:dev
```

E para este frontend:

```bash
cd gesimo-front
npm install
npm run dev
```

Inicie os serviços nesta ordem recomendada: primeiro `auth-api`, depois os demais microsserviços, depois `gesimo-gateway` e, por último, `gesimo-front` — o gateway precisa do `auth-api` disponível para validar qualquer requisição autenticada.

## Executando só o frontend

Se o gateway e os demais serviços já estiverem no ar (de outra forma), basta:

```bash
npm install
npm run dev
```

O frontend espera encontrar o gateway em `http://localhost:4000` (endereço fixo em `src/services/api.js`).

## Scripts disponíveis

```bash
npm run dev        # servidor de desenvolvimento (Vite), com hot reload
npm run build       # build de produção em dist/
npm run lint        # ESLint sobre o projeto
npm run preview     # serve localmente o build de produção, para testes
```

## Estrutura do projeto (frontend)

```
src/
├── pages/            # páginas, uma pasta por domínio (Login, Locadores, Imoveis, ...)
├── components/        # componentes reutilizáveis (formulários, modais, layout)
├── services/           # instância única do Axios (api.js) e chamadas HTTP por domínio
├── utils/              # helpers (autenticação/sessão, formatação, mensagens de erro)
└── App.jsx            # definição de rotas e layout de topo
```
