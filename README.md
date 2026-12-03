Para atualizar o seu `README.md` mantendo exatamente a mesma estrutura limpa, clara e sem emojis que você já aprovou, basta adicionar o **notificacoes-service**, o terceiro banco (`notificacoes_db`), as novas variáveis de ambiente (`NOTIFICATION_URL` e `HTTP_TIMEOUT_MS`), os endpoints de notificações, os cenários de timeout (`504`) e resiliência, além da observabilidade via `x-correlation-id`.

Abaixo está o texto completo atualizado, preservando intacto tudo o que não mudou nas partes anteriores:

```markdown
# Projeto Integrador - Web Services IFMS

Sistema distribuído de pedidos composto por microsserviços em Node.js com Express e TypeScript, utilizando PostgreSQL e Prisma ORM para persistência de dados, comunicação HTTP síncrona com timeout, resiliência a falhas remotas e rastreabilidade via Correlation ID.

---

## Arquitetura do Sistema

- **catalogo-service (Porta 3001)**: Microsserviço responsável por gerenciar produtos, preços e reservas de estoque. Conecta-se ao banco de dados `catalogo_db`.
- **pedidos-service (Porta 3000)**: Microsserviço responsável pela criação e listagem de pedidos. Faz comunicação síncrona via HTTP com o `catalogo-service` (dependência crítica) para reservar o estoque antes de salvar o pedido e, após persistir, dispara a notificação para o `notificacoes-service` (dependência secundária). Conecta-se ao banco de dados `pedidos_db`.
- **notificacoes-service (Porta 3002)**: Microsserviço responsável por registrar e consultar o histórico de notificações enviadas. Conecta-se ao banco de dados `notificacoes_db`.

### Fluxo de Comunicação

Cliente -> `POST /pedidos` (:3000) -> `POST /produtos/:id/reservas` (:3001) -> Persiste Pedido -> `POST /notificacoes` (:3002) -> Resposta `201 Created`.

---

## Como Executar o Projeto

### 1. Iniciar o PostgreSQL no Docker

Na raiz do repositório (onde está o arquivo `compose.yml`), execute:

```bash
docker compose up -d

```

Em seguida, crie os três bancos de dados lógicos:

```bash
docker exec -it webservices-postgres psql -U postgres -c "CREATE DATABASE catalogo_db;"
docker exec -it webservices-postgres psql -U postgres -c "CREATE DATABASE pedidos_db;"
docker exec -it webservices-postgres psql -U postgres -c "CREATE DATABASE notificacoes_db;"

```

---

### 2. Configurar o Catalogo Service

No terminal:

```bash
cd catalogo-service
npm install

```

Crie o arquivo `.env` na pasta `catalogo-service`:

```env
PORT=3001
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/catalogo_db"

```

Execute a migration do Prisma e inicie o serviço:

```bash
npx prisma migrate dev --name init_catalogo
npm run dev

```

---

### 3. Configurar o Notificacoes Service

Em outro terminal:

```bash
cd notificacoes-service
npm install

```

Crie o arquivo `.env` na pasta `notificacoes-service`:

```env
PORT=3002
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/notificacoes_db"

```

Execute a migration do Prisma e inicie o serviço:

```bash
npx prisma migrate dev --name init_notificacoes
npm run dev

```

---

### 4. Configurar o Pedidos Service

Em um terceiro terminal:

```bash
cd pedidos-service
npm install

```

Crie o arquivo `.env` na pasta `pedidos-service`:

```env
PORT=3000
CATALOG_URL=http://localhost:3001
NOTIFICATION_URL=http://localhost:3002
HTTP_TIMEOUT_MS=2000
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/pedidos_db"

```

Execute as migrations do Prisma e inicie o serviço:

```bash
npx prisma migrate dev --name init_pedidos
npm run dev

```

---

## Endpoints e Formato das Requisições

### Catalogo Service (`http://localhost:3001`)

* **POST /produtos** — Cria um novo produto.
* Body:
```json
{
  "nome": "Mouse Gamer RGB",
  "preco": 150.00,
  "estoque": 10
}

```


* Resposta (201 Created): Retorna o produto criado.


* **GET /produtos** — Lista todos os produtos cadastrados.
* **GET /produtos/:id** — Retorna os dados de um produto pelo ID.
* **POST /produtos/:id/reservas** — Reserva estoque de um produto.
* Body: `{"quantidade": 2}`
* Resposta (200 OK): `{"produtoId": 1, "reservado": 2, "precoUnitario": 150.00, "estoqueRestante": 8}`



---

### Pedidos Service (`http://localhost:3000`)

* **POST /pedidos** — Processa a reserva com o catálogo, calcula o total, salva o pedido e aciona o serviço de notificações.
* Body:
```json
{
  "produtoId": 1,
  "quantidade": 2,
  "clienteEmail": "aluno@estudante.ifms.edu.br"
}

```


* Resposta (201 Created): Retorna o pedido confirmado com o total calculado (`300.00`) e o status da notificação (`notificacaoStatus: "enviada"` ou `"pendente"`).


* **GET /pedidos** — Lista todos os pedidos realizados.
* **GET /pedidos/:id** — Busca um pedido específico pelo ID.

---

### Notificacoes Service (`http://localhost:3002`)

* **POST /notificacoes** — Registra uma nova notificação.
* Body:
```json
{
  "pedidoId": 1,
  "destino": "aluno@estudante.ifms.edu.br",
  "mensagem": "Pedido 1 confirmado"
}

```


* Resposta (201 Created): Retorna a notificação registrada com `status: "enviada"`.


* **GET /notificacoes** — Lista o histórico de todas as notificações registradas.
* **GET /notificacoes/:id** — Busca uma notificação específica pelo ID.

---

## Cenários de Teste e Códigos de Status

* **201 Created**: Pedido, produto ou notificação criado com sucesso. Quando todos os serviços estão ativos, o pedido retorna `notificacaoStatus: "enviada"`.
* **400 Bad Request**: Dados do body inválidos ou quantidade menor/igual a zero (não chama outros serviços).
* **404 Not Found**: Produto, pedido ou notificação não encontrado no banco.
* **409 Conflict**: Estoque insuficiente para realizar a reserva no catálogo.
* **502 Bad Gateway**: O serviço de pedidos tenta acessar o catálogo e ele está fora do ar (`"Serviço dependente indisponível"`). Nenhum pedido é criado.
* **504 Gateway Timeout**: O serviço dependente excede o limite de tempo configurado em `HTTP_TIMEOUT_MS` (`"Serviço dependente demorou para responder"`). Nenhum pedido é criado.

---

## Testes de Resiliência e Persistência

### 1. Falha em Dependência Secundária (`notificacoes-service` fora do ar)

1. Pare o `notificacoes-service` (`:3002`) no terminal utilizando `Ctrl + C`.
2. Envie uma requisição válida para `POST /pedidos` (`:3000`).
3. O pedido é criado normalmente (`201 Created`) sem rollback de estoque, retornando `notificacaoStatus: "pendente"`.

### 2. Falha em Dependência Crítica (`catalogo-service` fora do ar ou lento)

1. **Fora do ar**: Pare o `catalogo-service` (`:3001`) e envie `POST /pedidos`. A API responde `502 Bad Gateway` e não cria o pedido.
2. **Timeout**: Altere `HTTP_TIMEOUT_MS=1` no `.env` do `pedidos-service`, reinicie o serviço e envie `POST /pedidos`. A API responde `504 Gateway Timeout` e não cria o pedido (retorne o valor para `2000` após o teste).

### 3. Persistência Após Restart

1. Crie um produto em `POST /produtos` e um pedido em `POST /pedidos` (com os três serviços ativos).
2. Pare os três serviços nos terminais utilizando `Ctrl + C`.
3. Inicie os serviços novamente com `npm run dev`.
4. Faça a consulta via `GET /produtos`, `GET /pedidos` e `GET /notificacoes`. Todos os registros criados anteriormente devem continuar disponíveis, confirmando a persistência no PostgreSQL.

---

## Observabilidade e Rastreabilidade

Todas as requisições recebem ou geram um identificador único através do header HTTP `x-correlation-id`. Esse identificador é propagado automaticamente de `pedidos-service` para `catalogo-service` e `notificacoes-service`, permitindo acompanhar o fluxo completo de um pedido nos logs estruturados JSON exibidos nos terminais.

```

### Principais pontos adicionados em relação à versão anterior:
* **Arquitetura e Fluxo**: Inclusão do `notificacoes-service` (`:3002`) com distinção entre dependência crítica (Catálogo) e secundária (Notificações), além do diagrama de fluxo em linha.
* **Execução**: Criação do banco `notificacoes_db`, bloco de instalação/migration do `notificacoes-service` e as novas variáveis `NOTIFICATION_URL` e `HTTP_TIMEOUT_MS` no `.env` do `pedidos-service`.
* **Contratos**: Documentação das rotas `POST /notificacoes`, `GET /notificacoes` e `GET /notificacoes/:id`.
* **Status e Testes**: Inclusão do código `504 Gateway Timeout`, roteiro para reproduzir falha de notificação (`notificacaoStatus: "pendente"`), falha/timeout do catálogo (`502` e `504`), persistência nos três bancos e rastreabilidade via `x-correlation-id`.

```