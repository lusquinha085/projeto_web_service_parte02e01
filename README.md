
# Projeto Integrador - Web Services IFMS

Sistema distribuído de gerenciamento de pedidos, desenvolvido com uma arquitetura de microsserviços utilizando Node.js, Express e TypeScript.

O projeto utiliza PostgreSQL e Prisma ORM para persistência de dados, comunicação HTTP síncrona entre serviços, tratamento de falhas, controle de timeout e rastreabilidade por meio de Correlation ID.

## Tecnologias Utilizadas

- Node.js
- Express
- TypeScript
- PostgreSQL
- Prisma ORM
- Docker e Docker Compose
- API REST

## Arquitetura do Sistema

O sistema é composto por três microsserviços independentes, cada um com seu próprio banco de dados.

| Microsserviço | Porta | Banco de dados | Responsabilidade |
|---|---|---|---|
| `catalogo-service` | 3001 | `catalogo_db` | Gerenciamento de produtos, preços e reservas de estoque |
| `pedidos-service` | 3000 | `pedidos_db` | Criação e consulta de pedidos |
| `notificacoes-service` | 3002 | `notificacoes_db` | Registro e consulta de notificações |

O serviço de pedidos realiza a comunicação HTTP com os demais serviços, considerando duas categorias de dependência:

- **Dependência crítica:** serviço de catálogo, necessário para a reserva de estoque e confirmação do pedido.
- **Dependência secundária:** serviço de notificações, cuja indisponibilidade não impede a criação do pedido.

### Fluxo de Comunicação

```text
Cliente
   |
   v
pedidos-service (:3000)
   |
   +--> catalogo-service (:3001)
   |    Reserva de estoque
   |
   +--> Persistência do pedido
   |
   +--> notificacoes-service (:3002)
   |    Registro da notificação
   |
   v
201 Created
```

## Como Executar o Projeto

### 1. Configuração do PostgreSQL

Na raiz do projeto, onde está localizado o arquivo `compose.yml`, execute:

```bash
docker compose up -d
```

Crie os bancos de dados utilizados pelos microsserviços:

```bash
docker exec -it webservices-postgres psql -U postgres -c "CREATE DATABASE catalogo_db;"
docker exec -it webservices-postgres psql -U postgres -c "CREATE DATABASE pedidos_db;"
docker exec -it webservices-postgres psql -U postgres -c "CREATE DATABASE notificacoes_db;"
```

### 2. Serviço de Catálogo

Acesse o diretório e instale as dependências:

```bash
cd catalogo-service
npm install
```

Crie um arquivo `.env` com as seguintes configurações:

```env
PORT=3001
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/catalogo_db"
```

Execute as migrations e inicie o serviço:

```bash
npx prisma migrate dev --name init_catalogo
npm run dev
```

### 3. Serviço de Notificações

Em outro terminal, a partir da raiz do projeto:

```bash
cd notificacoes-service
npm install
```

Crie um arquivo `.env`:

```env
PORT=3002
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/notificacoes_db"
```

Execute as migrations e inicie o serviço:

```bash
npx prisma migrate dev --name init_notificacoes
npm run dev
```

### 4. Serviço de Pedidos

Em um terceiro terminal, a partir da raiz do projeto:

```bash
cd pedidos-service
npm install
```

Crie um arquivo `.env`:

```env
PORT=3000
CATALOG_URL=http://localhost:3001
NOTIFICATION_URL=http://localhost:3002
HTTP_TIMEOUT_MS=2000
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/pedidos_db"
```

Execute as migrations e inicie o serviço:

```bash
npx prisma migrate dev --name init_pedidos
npm run dev
```

## Documentação da API

### Catálogo

**URL base:** `http://localhost:3001`

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/produtos` | Cadastra um produto |
| GET | `/produtos` | Lista os produtos cadastrados |
| GET | `/produtos/:id` | Consulta um produto pelo ID |
| POST | `/produtos/:id/reservas` | Realiza uma reserva de estoque |

#### Cadastro de produto

`POST /produtos`

Corpo da requisição:

```json
{
  "nome": "Mouse Gamer RGB",
  "preco": 150.00,
  "estoque": 10
}
```

**Resposta:** `201 Created` — Retorna o produto cadastrado.

#### Reserva de estoque

`POST /produtos/:id/reservas`

Corpo da requisição:

```json
{
  "quantidade": 2
}
```

Resposta — `200 OK`:

```json
{
  "produtoId": 1,
  "reservado": 2,
  "precoUnitario": 150.00,
  "estoqueRestante": 8
}
```

### Pedidos

**URL base:** `http://localhost:3000`

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/pedidos` | Cria um novo pedido |
| GET | `/pedidos` | Lista os pedidos realizados |
| GET | `/pedidos/:id` | Consulta um pedido pelo ID |

#### Criação de pedido

`POST /pedidos`

Corpo da requisição:

```json
{
  "produtoId": 1,
  "quantidade": 2,
  "clienteEmail": "aluno@estudante.ifms.edu.br"
}
```

Durante a criação do pedido, o serviço realiza a reserva de estoque, calcula o valor total, persiste os dados e aciona o serviço de notificações.

**Resposta:** `201 Created` — Retorna o pedido confirmado, com o valor total calculado e o status da notificação.

Possíveis valores de `notificacaoStatus`:

| Status | Descrição |
|---|---|
| `enviada` | Notificação registrada com sucesso |
| `pendente` | Não foi possível registrar a notificação |

### Notificações

**URL base:** `http://localhost:3002`

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/notificacoes` | Registra uma notificação |
| GET | `/notificacoes` | Lista o histórico de notificações |
| GET | `/notificacoes/:id` | Consulta uma notificação pelo ID |

#### Registro de notificação

`POST /notificacoes`

Corpo da requisição:

```json
{
  "pedidoId": 1,
  "destino": "aluno@estudante.ifms.edu.br",
  "mensagem": "Pedido 1 confirmado"
}
```

**Resposta:** `201 Created` — Retorna a notificação registrada com `status: "enviada"`.

## Códigos de Status HTTP

| Código | Status | Descrição |
|---|---|---|
| 200 | OK | Requisição realizada com sucesso |
| 201 | Created | Produto, pedido ou notificação criado com sucesso |
| 400 | Bad Request | Dados inválidos ou quantidade menor ou igual a zero |
| 404 | Not Found | Recurso não encontrado |
| 409 | Conflict | Estoque insuficiente para realizar a reserva |
| 502 | Bad Gateway | Serviço de catálogo indisponível |
| 504 | Gateway Timeout | Tempo limite de comunicação com o catálogo excedido |

## Resiliência e Tratamento de Falhas

O sistema diferencia dependências críticas e secundárias, permitindo tratar falhas de comunicação de acordo com a responsabilidade de cada serviço.

### Falha em Dependência Secundária

Cenário: serviço de notificações indisponível.

1. Interrompa o `notificacoes-service` utilizando `Ctrl + C`.
2. Envie uma requisição válida para `POST /pedidos`.
3. Verifique o retorno da API.

**Resultado esperado:**

- Resposta `201 Created`.
- Pedido persistido normalmente.
- Reserva de estoque mantida.
- `notificacaoStatus: "pendente"`.

### Falha em Dependência Crítica

Cenário: serviço de catálogo indisponível.

1. Interrompa o `catalogo-service` utilizando `Ctrl + C`.
2. Envie uma requisição válida para `POST /pedidos`.
3. Verifique o retorno da API.

**Resultado esperado:**

- Resposta `502 Bad Gateway`.
- Mensagem: `Serviço dependente indisponível`.
- Nenhum pedido criado.

### Timeout na Comunicação

Cenário: serviço de catálogo excede o tempo limite de resposta.

1. Altere a variável `HTTP_TIMEOUT_MS` no `.env` do `pedidos-service`:

```env
HTTP_TIMEOUT_MS=1
```

2. Reinicie o serviço de pedidos.
3. Envie uma requisição válida para `POST /pedidos`.

**Resultado esperado, caso o tempo limite seja excedido:**

- Resposta `504 Gateway Timeout`.
- Mensagem: `Serviço dependente demorou para responder`.
- Nenhum pedido criado.

Após o teste, restaure a configuração original:

```env
HTTP_TIMEOUT_MS=2000
```

## Persistência de Dados

Cada microsserviço possui seu próprio banco de dados PostgreSQL, utilizando Prisma ORM para gerenciamento da persistência.

Para validar a persistência:

1. Inicie os três microsserviços.
2. Cadastre um produto utilizando `POST /produtos`.
3. Crie um pedido utilizando `POST /pedidos`.
4. Interrompa os serviços utilizando `Ctrl + C`.
5. Reinicie os serviços com `npm run dev`.
6. Consulte os registros por meio dos endpoints:

```text
GET /produtos
GET /pedidos
GET /notificacoes
```

Os registros criados anteriormente devem permanecer disponíveis após a reinicialização dos serviços.

## Observabilidade e Rastreabilidade

O sistema utiliza o cabeçalho HTTP `x-correlation-id` para identificar e rastrear requisições entre os microsserviços.

O identificador é recebido ou gerado durante a requisição e propagado pelo `pedidos-service` ao `catalogo-service` e ao `notificacoes-service`.

Os logs estruturados em formato JSON permitem acompanhar o fluxo de comunicação entre os serviços, facilitando a identificação de falhas e a análise das requisições.

---

Projeto desenvolvido como atividade acadêmica da disciplina de Web Services do Instituto Federal de Mato Grosso do Sul (IFMS).
****
