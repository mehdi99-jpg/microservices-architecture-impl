# E-Commerce AI Agent (`ecom-bot`)

**Author:** Hyndi Mehdi  
**Module:** `net.mhyndi:ecom-bot` | **Port:** `8084`  
**Stack:** Java 21 · Spring Boot `4.2.1` · Spring Cloud `2026.0.1` · Spring AI `2.1.1` · Ollama (`qwen2.5:7b`) · MCP Client (Streamable HTTP) · Discord (JDA `5.0.4`) · Telegram Bots (`10.4.0`)  
**Parent Project:** [ecom-ms-app](../README.md)  
**External Config:** [`ecom-bot*.properties`](https://github.com/mehdi99-jpg/ecom-ms-config-repo)

---

## Overview

`ecom-bot` is the **Agentic AI Orchestrator** microservice of the `ecom-ms-app` ecosystem. Powered by a local **Ollama (`qwen2.5:7b`)** model via **Spring AI `2.1.1`**, it connects as a **Model Context Protocol (MCP) Client** to all three business microservices (`customer-service`, `inventory-service`, `billing-service`), giving the LLM live read/write tool access to `12` domain operations.

Users can converse with the exact same AI agent—with isolated per-user/per-channel conversation memory, strict off-topic guardrails, and cleanly aligned tables—over **REST / Swagger UI**, **API Gateway**, **Discord**, and **Telegram** (plus reactive token streaming `/chatStream` ready for Angular).

---

## Architecture & Component Breakdown

```mermaid
flowchart LR
    SWAG["Swagger UI / REST / Angular<br/>GET /chat & /chatStream"] --> CTRL["EcomChatbotController"]
    DISC["Discord Server (JDA)<br/>#general"] <--> DBOT["DiscordBot<br/>(@DiscordController)"]
    TELE["Telegram (@mhyndi_ecom_bot)<br/>Text + Photos"] <--> TBOT["TelegramBot<br/>(Long Polling)"]

    CTRL --> AGENT["EcomAIAgent<br/>Spring AI 2.1 ChatClient<br/>Session Memory + Guardrails"]
    DBOT --> AGENT
    TBOT --> AGENT

    DBOT -. "Aligned Code-Block Tables" .-> FMT["ResponseFormatter"]
    TBOT -. "HTML Bold + Aligned &lt;pre&gt; Tables" .-> FMT

    AGENT <--> OLLAMA["Local Ollama :11434<br/>qwen2.5:7b"]
    AGENT <-->|"MCP Streamable HTTP (/mcp)"| CS["customer-service :8081<br/>4 @McpTool tools"]
    AGENT <-->|"MCP Streamable HTTP (/mcp)"| IS["inventory-service :8082<br/>4 @McpTool tools"]
    AGENT <-->|"MCP Streamable HTTP (/mcp)"| BS["billing-service :8083<br/>4 @McpTool tools"]
```

### Key Components
- [`EcomBotApplication.java`](src/main/java/net/mhyndi/ecombot/EcomBotApplication.java) — Spring Boot entry point registering the `InMemorySessionRepository` bean for Spring AI `2.1.1`'s Session API.
- [`EcomAIAgent.java`](src/main/java/net/mhyndi/ecombot/agents/EcomAIAgent.java) — Reusable `@Service` wrapping Spring AI `ChatClient`:
  - **System Prompt & Guardrail:** Restricts the assistant strictly to customers, inventory products, and bills/invoices; refuses off-topic requests verbatim; asks for missing required fields before creating records.
  - **Conversation Memory:** Uses Spring AI `2.1.1` `SessionService` + `SessionAdvisors` keyed by `sessionId` (`default`, `discord-<channelId>`, `telegram-<chatId>`).
  - **MCP Tools:** Auto-binds all `12` tools discovered across `customer-service`, `inventory-service`, and `billing-service` via `ToolCallbackProvider` (`.defaultTools(tools)`).
  - **Blocking & Streaming APIs:** Exposes `chat(String / Prompt, sessionId)` and reactive `chatStream(String / Prompt, sessionId)` (`Flux<String>`).
- [`EcomChatbotController.java`](src/main/java/net/mhyndi/ecombot/controllers/EcomChatbotController.java) — Exposes `GET /chat` (`String`) and `GET /chatStream` (`Flux<String>`) with `produces = text/plain`, documented via **Springdoc OpenAPI / Swagger UI**.
- [`DiscordBot.java`](src/main/java/net/mhyndi/ecombot/discord/DiscordBot.java) — `@DiscordController` (`spring-boot-starter-discord` / JDA) listening to `MessageReceivedEvent` with bot/blank-message guards, typing indicator, per-channel session ID (`discord-<channelId>`), aligned monospace table formatting, and `2000`-character message chunking.
- [`TelegramBot.java`](src/main/java/net/mhyndi/ecombot/telegram/TelegramBot.java) — Long-polling Telegram client (`telegrambots-longpolling` + `telegrambots-client` `10.4.0`) with `@PostConstruct` / `@PreDestroy` lifecycle, `TYPING` chat action, per-chat session ID (`telegram-<chatId>`), multimodal photo attachment extraction (`GetFile` + `Media` + `UserMessage`), Telegram HTML rich formatting (`ParseMode.HTML`) with plain-text fallback, and `4096`-character chunking.
- [`ResponseFormatter.java`](src/main/java/net/mhyndi/ecombot/formatting/ResponseFormatter.java) (tested by [`ResponseFormatterTest.java`](src/test/java/net/mhyndi/ecombot/formatting/ResponseFormatterTest.java)) — Post-processes Markdown pipe tables into padded, evenly aligned monospace blocks (` ``` ` for Discord, `<pre>` + `<b>` HTML for Telegram) and strips raw `<br>` tags.

---

## Configuration & Local Secrets Hygiene

- Local [`application.properties`](src/main/resources/application.properties) loads local gitignored secrets alongside Config Server:
  ```properties
  spring.application.name=ecom-bot
  server.port=8084
  spring.config.import=optional:file:.env[.properties],optional:file:ecom-bot/.env[.properties],optional:configserver:http://localhost:9999
  ```
- Centralized properties in [`ecom-ms-config-repo/ecom-bot.properties`](https://github.com/mehdi99-jpg/ecom-ms-config-repo) configure Ollama (`qwen2.5:7b`), the 3 Streamable HTTP MCP connections (`:8081`, `:8082`, `:8083`), Eureka discovery, Actuator, colored logging, and **safe namespaced placeholders**:
  ```properties
  discord.token=${ECOM_DISCORD_BOT_TOKEN:}
  discord.gateway-intents=MESSAGE_CONTENT
  ecom.telegram.token=${ECOM_TELEGRAM_BOT_TOKEN:}
  ```
  *(Using `ECOM_*` variable names and `ecom.telegram.token` prevents Spring Boot relaxed-binding collisions with other projects on the same machine.)*
- Copy [`.env.example`](.env.example) to a gitignored `ecom-bot/.env` file and populate your real `ECOM_DISCORD_BOT_TOKEN` and `ECOM_TELEGRAM_BOT_TOKEN` locally.

---

## Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `http://localhost:8084/chat?query=...&sessionId=default` | Blocking plain-text chat with MCP tools & session memory |
| `GET` | `http://localhost:8084/chatStream?query=...&sessionId=default` | Reactive streaming (`Flux<String>`) response |
| `GET` | `http://localhost:8084/swagger-ui.html` | Interactive OpenAPI / Swagger UI |
| `GET` | `http://localhost:8888/ECOM-BOT/chat?query=...` | Chat routed dynamically through `gateway-service` (Netty `120s` timeout) |
| `GET` | `http://localhost:8084/actuator/health` | Service health status |

## Running Locally

Ensure **Ollama (`qwen2.5:7b`)**, `discovery-service`, `config-service`, `customer-service`, `inventory-service`, and `billing-service` are already running, then start `ecom-bot` last so the MCP client handshake succeeds on boot:

```powershell
cd ecom-bot
.\mvnw.cmd spring-boot:run
```

---

## Snapshots

### 1. Swagger UI — MCP Tools, Session Memory & Off-Topic Guardrail
| Customer Service MCP (`getAllCustomers`) | Inventory Service MCP (`getAllProducts`) |
| :---: | :---: |
| ![Swagger MCP All Customers](../snapshots/33-ecom-bot-swagger-mcp-all-customers.png) | ![Swagger MCP All Products](../snapshots/34-ecom-bot-swagger-mcp-all-products.png) |

| Billing Service MCP + OpenFeign (`getBillById`) | Spring AI 2.1 Session Memory Recall |
| :---: | :---: |
| ![Swagger MCP Bill Details](../snapshots/35-ecom-bot-swagger-mcp-bill-details.png) | ![Swagger Session Memory Recall](../snapshots/36-ecom-bot-swagger-session-memory-recall.png) |

| Strict Off-Topic Guardrail |
| :---: |
| ![Swagger Off-Topic Guardrail](../snapshots/37-ecom-bot-swagger-offtopic-guardrail.png) |

### 2. Discord Bot (`EcomBot`) — End-to-End MCP Read/Write & Multi-Tool Reasoning
![Discord Customer Queries](../snapshots/38-ecom-bot-discord-mcp-customers-queries.png)
![Discord Create Customers and Memory Follow-Up](../snapshots/39-ecom-bot-discord-mcp-create-customers-memory.png)
![Discord Inventory Queries](../snapshots/40-ecom-bot-discord-mcp-inventory-queries.png)
![Discord Create Product and All Bills](../snapshots/41-ecom-bot-discord-mcp-create-product-and-all-bills.png)
![Discord Create Bill and Multi-Tool Analytics](../snapshots/42-ecom-bot-discord-mcp-create-bill-and-multi-tool.png)

### 3. Telegram Bot (`@mhyndi_ecom_bot`) — MCP Tools, Memory, Guardrails & Aligned Tables
![Telegram MCP Bills, Memory, and Guardrail](../snapshots/43-ecom-bot-telegram-mcp-bills-memory-guardrail.jpg)
![Telegram Formatted Bold Headers and Aligned Tables](../snapshots/44-ecom-bot-telegram-formatted-tables.jpg)
