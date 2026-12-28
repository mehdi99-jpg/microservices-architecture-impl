# E-Commerce Agentic Microservices Architecture (`ecom-ms-app`)

**Author:** Hyndi Mehdi  
**Group ID:** `net.mhyndi` | **Java:** 21 | **Spring Boot:** `4.2.1` | **Spring Cloud:** `2026.0.1` | **Spring AI:** `2.1.1`  
**External Configuration Repository:** [ecom-ms-config-repo](https://github.com/mehdi99-jpg/ecom-ms-config-repo)

---

## Overview

`ecom-ms-app` is a complete **Agentic Java / Spring Boot / Spring Cloud / Spring AI microservices platform** implementing an e-commerce backend with service discovery, dynamic API gateway routing, declarative inter-service communication (OpenFeign), fault tolerance (Resilience4J), observability (Actuator), centralized externalized Git configuration, **Model Context Protocol (MCP)** tool exposure across all business services, and a conversational **AI Agent (`ecom-bot`)** powered by local **Ollama (`qwen2.5:7b`)** accessible via **REST / Swagger UI**, **API Gateway**, **Discord**, and **Telegram**.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Channels["User Channels"]
        Client["Browser / Swagger UI / HTTP Client"]
        Discord["Discord Server (JDA)<br/>#general"]
        Telegram["Telegram (@mhyndi_ecom_bot)<br/>Text + Photo Support"]
    end

    subgraph Infra["Spring Cloud Infrastructure"]
        Gateway["gateway-service :8888<br/>Reactive Gateway + Netty 120s Timeout"]
        Eureka["discovery-service :8761<br/>Netflix Eureka Server"]
        Config["config-service :9999<br/>Spring Cloud Config Server"]
        GitRepo["External Git Repo<br/>ecom-ms-config-repo"]
    end

    subgraph Agentic["Agentic AI Layer"]
        Bot["ecom-bot :8084<br/>EcomAIAgent (/chat & /chatStream)<br/>Session Memory + Guardrails + MCP Client"]
        Ollama["Local Ollama :11434<br/>qwen2.5:7b"]
    end

    subgraph Core["Business Microservices & MCP Servers"]
        Customer["customer-service :8081<br/>REST + MCP /mcp + H2 (customers-db)"]
        Inventory["inventory-service :8082<br/>REST + MCP /mcp + H2 (products-db)"]
        Billing["billing-service :8083<br/>REST + MCP /mcp + H2 (billing-db)<br/>OpenFeign + Resilience4J"]
    end

    Client --> Gateway
    Gateway -- "Dynamic Routing (Eureka)" --> Customer
    Gateway -- "Dynamic Routing (Eureka)" --> Inventory
    Gateway -- "Dynamic Routing (Eureka)" --> Billing
    Gateway -- "Dynamic Routing (Eureka)" --> Bot

    Discord <-->|"WebSocket (JDA)"| Bot
    Telegram <-->|"Long Polling (HTML + Pre Tables)"| Bot

    Bot <-->|"LLM Inference"| Ollama
    Bot <-->|"MCP Streamable HTTP /mcp"| Customer
    Bot <-->|"MCP Streamable HTTP /mcp"| Inventory
    Bot <-->|"MCP Streamable HTTP /mcp"| Billing

    Billing -- "OpenFeign + Resilience4J" --> Customer
    Billing -- "OpenFeign + Resilience4J" --> Inventory

    Customer -. "Register" .-> Eureka
    Inventory -. "Register" .-> Eureka
    Billing -. "Register" .-> Eureka
    Bot -. "Register" .-> Eureka
    Gateway -. "Fetch Registry" .-> Eureka
    Config -. "Register" .-> Eureka

    Customer -. "Fetch Config" .-> Config
    Inventory -. "Fetch Config" .-> Config
    Billing -. "Fetch Config" .-> Config
    Bot -. "Fetch Config" .-> Config
    Config -- "Git Clone / Pull (main)" --> GitRepo
```

---

## Microservices Directory

| Microservice | Port | Database / Runtime | Core Responsibility | Documentation |
| :--- | :---: | :--- | :--- | :--- |
| **`discovery-service`** | `8761` | — | Netflix Eureka Service Registry for dynamic service discovery | [discovery-service/README.md](discovery-service/README.md) |
| **`config-service`** | `9999` | — | Spring Cloud Config Server pulling profiles from [`ecom-ms-config-repo`](https://github.com/mehdi99-jpg/ecom-ms-config-repo) | [config-service/README.md](config-service/README.md) |
| **`gateway-service`** | `8888` | — | Reactive WebFlux API Gateway with dynamic Eureka route discovery & Netty `120s` Ollama timeouts | [gateway-service/README.md](gateway-service/README.md) |
| **`customer-service`** | `8081` | H2 (`customers-db`) | Customer CRUD API (`@RepositoryRestResource`), ID exposure, `@RefreshScope` demo, **MCP Server (`4` tools)** | [customer-service/README.md](customer-service/README.md) |
| **`inventory-service`** | `8082` | H2 (`products-db`) | Product catalog CRUD API (`@RepositoryRestResource`), ID exposure, 10 seeded products, **MCP Server (`4` tools)** | [inventory-service/README.md](inventory-service/README.md) |
| **`billing-service`** | `8083` | H2 (`billing-db`) | Bills & ProductItems, OpenFeign aggregation (`GET /api/bills/{id}`), Resilience4J fault tolerance, **MCP Server (`4` tools)** | [billing-service/README.md](billing-service/README.md) |
| **`ecom-bot`** | `8084` | Ollama (`qwen2.5:7b`) | Agentic AI Orchestrator (Spring AI `2.1.1` Session Memory, Guardrails, MCP Client, `/chat` & `/chatStream`, **Discord JDA**, **Telegram Bot**, `ResponseFormatter`) | [ecom-bot/README.md](ecom-bot/README.md) |

---

## End-to-End Workflows

### 1. Aggregated Invoice Request (`GET /BILLING-SERVICE/api/bills/1`)

```mermaid
sequenceDiagram
    participant C as Client
    participant G as gateway-service (8888)
    participant E as discovery-service (8761)
    participant B as billing-service (8083)
    participant CS as customer-service (8081)
    participant IS as inventory-service (8082)

    C->>G: GET /BILLING-SERVICE/api/bills/1
    G->>E: Resolve BILLING-SERVICE instance
    E-->>G: Instance IP:8083
    G->>B: Forward GET /api/bills/1
    B->>B: Load Bill + ProductItems from billing-db (H2)
    B->>CS: OpenFeign GET /customers/1 (CircuitBreaker + Retry + RateLimiter + Bulkhead)
    alt customer-service UP
        CS-->>B: Customer JSON (with id, name, email)
    else customer-service DOWN / Timeout
        B->>B: Execute fallback getDefaultCustomer()
    end
    loop For each ProductItem
        B->>IS: OpenFeign GET /products/{productId} (Resilience4J protected)
        alt inventory-service UP
            IS-->>B: Product JSON (with id, name, price, quantity)
        else inventory-service DOWN / Timeout
            B->>B: Execute fallback getDefaultProduct()
        end
    end
    B-->>G: Complete hydrated Bill JSON
    G-->>C: 200 OK (JSON response)
```

### 2. Agentic Multi-Channel MCP Flow (Discord / Telegram / Swagger)

```mermaid
sequenceDiagram
    participant U as User (Discord / Telegram / Swagger)
    participant Bot as ecom-bot (8084)
    participant LLM as Ollama qwen2.5:7b (11434)
    participant CS as customer-service (/mcp)
    participant BS as billing-service (/mcp)

    U->>Bot: "Find Mehdi's customer id and show me all of his bills"
    Bot->>Bot: Load Session Memory (sessionId) & System Guardrails
    Bot->>LLM: Prompt + 12 MCP Tool Schemas
    LLM-->>Bot: Tool Call: searchCustomersByName("Mehdi")
    Bot->>CS: MCP Streamable HTTP -> searchCustomersByName
    CS-->>Bot: Customer { id: 1, name: "Mehdi" }
    Bot->>LLM: Tool Result
    LLM-->>Bot: Tool Call: getBillsByCustomerId(1)
    Bot->>BS: MCP Streamable HTTP -> getBillsByCustomerId(1) (enriched via OpenFeign)
    BS-->>Bot: Enriched Bills + ProductItems JSON
    Bot->>LLM: Tool Result
    LLM-->>Bot: Clean Markdown Bill Table
    Bot->>Bot: Save turn to Session Memory & align table (ResponseFormatter)
    Bot-->>U: Formatted bold header + aligned monospace table
```

---

## How Everything Works Together

### 1. Centralized Configuration & Live Refresh
- Every business & agentic microservice (`customer-service`, `inventory-service`, `billing-service`, `ecom-bot`) keeps only a minimal local bootstrap `application.properties` pointing to `config-service` (`http://localhost:9999`).
- All H2, JPA/SQL, Eureka, Actuator, Resilience4J, MCP Server/Client, Ollama, and profile-specific (`default`, `dev`, `prod`) settings live in the separate Git repository **[ecom-ms-config-repo](https://github.com/mehdi99-jpg/ecom-ms-config-repo)**.
- Bot tokens are never stored in Git: `ecom-bot.properties` uses namespaced placeholders (`${ECOM_DISCORD_BOT_TOKEN:}`, `${ECOM_TELEGRAM_BOT_TOKEN:}` via `ecom.telegram.token`), resolved from a local gitignored `ecom-bot/.env` file.
- Updating a property in `ecom-ms-config-repo` and sending `POST /actuator/refresh` updates `@RefreshScope` beans and `@ConfigurationProperties` records live with zero downtime.

> **Production Remark — Automating Config Propagation (Beyond Manual `/actuator/refresh`):**  
> Calling `POST /actuator/refresh` manually per instance works well for local development, but does not scale across many microservices. In production, configuration updates can be pushed automatically using:
> - **Spring Cloud Bus (`RabbitMQ` / `Kafka`):** Replaces per-service `/actuator/refresh` calls with a single `POST /actuator/busrefresh` that broadcasts the refresh event to all subscribed microservices at once.
> - **GitHub Webhook + Spring Cloud Config Monitor + Spring Cloud Bus *(Full Zero-Touch Automation)*:** On every `git push` to `ecom-ms-config-repo`, a GitHub Webhook notifies `config-service` (`POST /monitor`), Config Monitor detects which `.properties` files changed, and Spring Cloud Bus automatically refreshes only the affected microservices in real time.
> - **Scheduled `ContextRefresher` Polling:** Lightweight alternative without a message broker where services periodically call `contextRefresher.refresh()` on a `@Scheduled` interval.
> - **Cloud-Native Alternative (Kubernetes):** Mounting Kubernetes `ConfigMap`s with Spring Cloud Kubernetes Config Watcher or Stakater Reloader.

### 2. Service Registration & Dynamic Routing
- `discovery-service` (Eureka Server) maintains a live registry of all running instances (`CUSTOMER-SERVICE`, `INVENTORY-SERVICE`, `BILLING-SERVICE`, `CONFIG-SERVICE`, `GATEWAY-SERVICE`, `ECOM-BOT`).
- `gateway-service` evolved through four routing strategies (static URL YAML → load-balanced `lb://` YAML → Java `RouteLocator` bean → **dynamic `DiscoveryClientRouteDefinitionLocator`**) and tunes Reactor Netty timeouts (`120s`) so AI inference routed through `/ECOM-BOT/**` completes cleanly.

### 3. Synchronous Aggregation & Fault Tolerance
- `billing-service` calls `customer-service` and `inventory-service` declaratively via **OpenFeign**, wrapped with **Resilience4J**:
  - **Circuit Breaker + Fallbacks** (`Default Customer` / `Default Product`), **Retry** (`3` attempts, `500ms`), **Rate Limiter** (`10` / `10s`), **Bulkhead** (`5` concurrent calls), **TimeLimiter & Feign Timeouts** (`2s`), and **Actuator Health Indicators**.

### 4. Agentic AI Layer (MCP + Ollama + Discord + Telegram)
- **Distributed MCP Servers (`12` tools total):** `customer-service`, `inventory-service`, and `billing-service` each run `spring-ai-starter-mcp-server-webmvc` (`spring.ai.mcp.server.protocol=streamable`) exposing `@McpTool` / `@McpToolParam` read & write operations at `/mcp`.
- **Conversational AI Agent (`ecom-bot`):** Connects to all 3 MCP servers via `spring-ai-starter-mcp-client`, binds tools via `ToolCallbackProvider`, runs local **Ollama (`qwen2.5:7b`)**, maintains isolated conversation history using **Spring AI `2.1.1` Session API** (`InMemorySessionRepository` + `SessionAdvisors`), enforces a strict e-commerce off-topic guardrail, and exposes both blocking (`/chat`) and streaming (`/chatStream` `Flux<String>`) endpoints.
- **Multi-Channel Bots & Table Formatting:** Both **Discord** (JDA `@DiscordController` with `MESSAGE_CONTENT` intent and `2000`-char chunking) and **Telegram** (long-polling `10.4.0` with typing indicators, HTML parse mode, and multimodal photo attachment support) share the exact same `EcomAIAgent` and use `ResponseFormatter` to render crisp, evenly aligned monospace tables.

---

## Technology Stack

- **Language & Runtime:** Java 21
- **Framework:** Spring Boot `4.2.1` | Spring Cloud `2026.0.1` | Spring AI `2.1.1`
- **AI & Agentic Layer:** Ollama (`qwen2.5:7b`), Model Context Protocol (MCP Streamable HTTP Server & Client), Spring AI Session API, Reactive `Flux<String>` Streaming
- **Chat Clients & API Docs:** Discord (`com.zgamelogic:spring-boot-starter-discord:5.0.4` / JDA `6.0.0`), Telegram Bots (`10.4.0`), Springdoc OpenAPI / Swagger UI (`3.3.0`)
- **Build System:** Apache Maven (Maven Wrapper `3.9.9`)
- **Persistence:** Spring Data JPA, Spring Data REST (HAL), H2 In-Memory Database
- **Cloud Infrastructure:** Netflix Eureka Server/Client, Spring Cloud Reactive Gateway (WebFlux), Spring Cloud Config Server/Client
- **Inter-Service & Resilience:** Spring Cloud OpenFeign, Resilience4J (CircuitBreaker, Retry, RateLimiter, Bulkhead, TimeLimiter)
- **Observability & Developer Experience:** Spring Boot Actuator, Spring Boot DevTools, Lombok, ANSI Colored Console Logging

---

## Getting Started (Startup Order)

### Prerequisites
- **Java 21** (e.g., GraalVM JDK 21) & Maven (or the included `mvnw.cmd` wrapper)
- **Ollama** running locally on `:11434` with `qwen2.5:7b` pulled (`ollama pull qwen2.5:7b`)
- *(Optional for Discord & Telegram)* Copy `ecom-bot/.env.example` to gitignored `ecom-bot/.env` and set `ECOM_DISCORD_BOT_TOKEN` and `ECOM_TELEGRAM_BOT_TOKEN`.

### Recommended Startup Order
Start the microservices in the following order so discovery, configuration, and all 3 MCP servers are ready before `ecom-bot` connects:

1. **`discovery-service`** (`8761`) — `cd discovery-service && .\mvnw.cmd spring-boot:run`
2. **`config-service`** (`9999`) — `cd config-service && .\mvnw.cmd spring-boot:run`
3. **`customer-service`** (`8081`) — `cd customer-service && .\mvnw.cmd spring-boot:run`
4. **`inventory-service`** (`8082`) — `cd inventory-service && .\mvnw.cmd spring-boot:run`
5. **`billing-service`** (`8083`) — `cd billing-service && .\mvnw.cmd spring-boot:run`
6. **`gateway-service`** (`8888`) — `cd gateway-service && .\mvnw.cmd spring-boot:run`
7. **`ecom-bot`** (`8084`) — `cd ecom-bot && .\mvnw.cmd spring-boot:run`

Pre-built HTTP test requests for every service (including Config refresh, Resilience4J health, Gateway routing, and `ecom-bot` MCP chat/streaming) are included in [`requests.http`](requests.http).

---

## Verification Snapshots

All **45** verification screenshots are stored in [`snapshots/`](snapshots/) and embedded in each respective microservice README. Below are the end-to-end architecture highlights:

### 1. Service Discovery — Eureka Dashboard (`8761`)
![Eureka Dashboard All Microservices Including ECOM-BOT](./snapshots/45-discovery-service-eureka-all-microservices-with-ecom-bot.png)

### 2. Domain Microservices — Customers (`8081`) & Inventory (`8082`)
![Customer H2 Table](./snapshots/01-customer-service-h2-console-table.png)
![Inventory H2 Table](./snapshots/07-inventory-service-h2-console-table.png)

### 3. API Gateway — Load-Balanced & Dynamic Routing (`8888`)
![Gateway Load-Balanced Customers](./snapshots/14-gateway-service-lb-route-customers.png)
![Gateway Dynamic Route Full Bill](./snapshots/21-gateway-service-dynamic-route-full-bill.png)

### 4. Billing Aggregation & Resilience4J Fault Tolerance (`8083`)
![Full Hydrated Bill via OpenFeign](./snapshots/20-billing-service-full-bill-by-id.png)
![Circuit Breaker Full Fallback](./snapshots/23-billing-service-circuit-breaker-full-fallback.png)
![Actuator Health with Resilience4J Metrics](./snapshots/24-billing-service-actuator-health-resilience4j.png)

### 5. Centralized Config Server (`9999`) & Live Refresh (`/actuator/refresh`)
![Config Server Dev Profile](./snapshots/26-config-service-customer-dev-profile.png)
![Customer Service /testConfig2 Record](./snapshots/30-customer-service-test-config2-record.png)
![Customer Service /testConfig1 After Refresh](./snapshots/31-customer-service-test-config1-after-refresh.png)

### 6. Agentic AI (`ecom-bot :8084`) — Swagger UI, MCP Tools, Session Memory & Guardrails
| MCP Bill Details (OpenFeign Enriched) | Session Memory Recall & Off-Topic Guardrail |
| :---: | :---: |
| ![Swagger MCP Bill Details](./snapshots/35-ecom-bot-swagger-mcp-bill-details.png) | ![Swagger Session Memory Recall](./snapshots/36-ecom-bot-swagger-session-memory-recall.png) |

![Swagger Off-Topic Guardrail](./snapshots/37-ecom-bot-swagger-offtopic-guardrail.png)

### 7. Multi-Channel Bots — Discord (`EcomBot`) & Telegram (`@mhyndi_ecom_bot`)
| Discord — Create Customer & Missing-Field Memory | Discord — Create Bill & Multi-Tool Reasoning |
| :---: | :---: |
| ![Discord Create Customers and Memory](./snapshots/39-ecom-bot-discord-mcp-create-customers-memory.png) | ![Discord Create Bill and Multi-Tool](./snapshots/42-ecom-bot-discord-mcp-create-bill-and-multi-tool.png) |

| Telegram — Formatted Aligned Bill & Inventory Tables |
| :---: |
| ![Telegram Formatted Aligned Tables](./snapshots/44-ecom-bot-telegram-formatted-tables.jpg) |

> For the complete per-service screenshot galleries (all 45 snapshots), see each microservice's dedicated README linked in the [Microservices Directory](#microservices-directory) above.
