# Billing Service (`billing-service`)

**Author:** Hyndi Mehdi  
**Module:** `net.mhyndi:billing-service` | **Port:** `8083`  
**Parent Project:** [ecom-ms-app](../README.md)  
**External Config:** [`billing-service*.properties`](https://github.com/mehdi99-jpg/ecom-ms-config-repo)

---

## Overview

`billing-service` manages customer invoices (`Bill`) and line items (`ProductItem`) in its own H2 database (`billing-db`), aggregates remote `Customer` and `Product` data from `customer-service` and `inventory-service` using **Spring Cloud OpenFeign** protected by **Resilience4J** fault-tolerance patterns, and exposes billing operations as **MCP (Model Context Protocol) Tools** over Streamable HTTP (`/mcp`) for `ecom-bot`.

### Key Components
- **Entities:**
  - [`Bill.java`](src/main/java/net/mhyndi/billingservice/entities/Bill.java) — `id`, `billingDate`, `customerId`, `@OneToMany` `productItems`, and `@Transient Customer customer`.
  - [`ProductItem.java`](src/main/java/net/mhyndi/billingservice/entities/ProductItem.java) — `id`, `productId`, `quantity`, `price`, `@ManyToOne` `bill` (`@JsonProperty(WRITE_ONLY)` to avoid JSON recursion), and `@Transient Product product`.
- **Transient Remote Models:**
  - [`Customer.java`](src/main/java/net/mhyndi/billingservice/model/Customer.java) & [`Product.java`](src/main/java/net/mhyndi/billingservice/model/Product.java) — DTOs deserialized from remote microservice JSON responses.
- **Repositories:**
  - [`BillRepository.java`](src/main/java/net/mhyndi/billingservice/repository/BillRepository.java) & [`ProductItemRepository.java`](src/main/java/net/mhyndi/billingservice/repository/ProductItemRepository.java) — Exposed via `@RepositoryRestResource` (with `findByCustomerId(Long customerId)` and `findByBillId(Long billId)`).
- **MCP Server & Domain Service:**
  - [`BillingService.java`](src/main/java/net/mhyndi/billingservice/service/BillingService.java) — `@Service @Transactional` **Spring AI MCP Server** exposing 4 `@McpTool` operations (`getAllBills`, `getBillById`, `getBillsByCustomerId`, `createBill`) enriched via the Resilience4J-protected OpenFeign clients.
- **OpenFeign Clients + Resilience4J:**
  - [`CustomerServiceRestClient.java`](src/main/java/net/mhyndi/billingservice/feign/CustomerServiceRestClient.java) — Calls `customer-service` (`GET /customers/{id}`) with `@CircuitBreaker` (fallback: `Default Customer`), `@Retry`, `@RateLimiter`, and `@Bulkhead`.
  - [`InventoryServiceRestClient.java`](src/main/java/net/mhyndi/billingservice/feign/InventoryServiceRestClient.java) — Calls `inventory-service` (`GET /products/{id}`) with `@CircuitBreaker` (fallback: `Default Product`), `@Retry`, `@RateLimiter`, and `@Bulkhead`.
- **Web Controller & DTO:**
  - [`BillRestController.java`](src/main/java/net/mhyndi/billingservice/web/BillRestController.java) & [`CreateBillRequest.java`](src/main/java/net/mhyndi/billingservice/web/CreateBillRequest.java) — Expose `GET /api/bills`, `GET /api/bills/{id}`, `GET /api/bills/customer/{customerId}`, and `POST /api/bills`, delegating directly to `BillingService`.
- **Data Seeding:**
  - [`BillingServiceApplication.java`](src/main/java/net/mhyndi/billingservice/BillingServiceApplication.java) — Enabled with `@EnableFeignClients`; seeds bills for customers `1..3` with product items `1..3` (prices rounded to 2 decimal places).

---

## Fault Tolerance & Resilience4J Patterns

Configured centrally in [`ecom-ms-config-repo/billing-service.properties`](https://github.com/mehdi99-jpg/ecom-ms-config-repo):

| Pattern | Configuration | Purpose |
| :--- | :--- | :--- |
| **Circuit Breaker** | Sliding window `10`, failure threshold `50%`, open wait `10s`, half-open calls `3` | Trips open on repeated failures and returns graceful fallbacks immediately |
| **Retry** | Max attempts `3`, wait `500ms` | Automatically retries transient network glitches before falling back |
| **Rate Limiter** | `10` requests per `10s` | Prevents flooding downstream services |
| **Bulkhead** | Max `5` concurrent calls, max wait `500ms` | Isolates threads so slow dependencies cannot exhaust `billing-service` |
| **TimeLimiter & Feign Timeouts** | `2s` connect & read timeout | Prevents threads from hanging indefinitely on unresponsive services |
| **Actuator Health** | `show-details=always`, circuit breaker & rate limiter indicators enabled | Exposes live Resilience4J metrics at `/actuator/health` |

---

## Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `http://localhost:8083/api/bills` | List all enriched bills (local DB + OpenFeign Customer & Products) |
| `GET` | `http://localhost:8083/api/bills/{id}` | Full hydrated bill by ID (local DB + OpenFeign Customer & Products) |
| `GET` | `http://localhost:8083/api/bills/customer/{customerId}` | All enriched bills belonging to a specific customer |
| `POST` | `http://localhost:8083/api/bills` | Create a new bill (`{ "customerId", "productId", "quantity" }`) |
| `POST` | `http://localhost:8083/mcp` | Spring AI **MCP Streamable HTTP Server** endpoint (`spring.ai.mcp.server.protocol=streamable`) |
| `GET` | `http://localhost:8083/bills` | Raw Spring Data REST bills |
| `GET` | `http://localhost:8083/productItems` | Raw Spring Data REST product items |
| `GET` | `http://localhost:8083/actuator/health` | Detailed health including Resilience4J Circuit Breakers |
| `GET` | `http://localhost:8083/h2-console` | H2 Console (`jdbc:h2:mem:billing-db`, user: `sa`, empty password) |

## Running Locally

```powershell
cd billing-service
.\mvnw.cmd spring-boot:run
```

---

## Snapshots

### H2 Database — `BILL` & `PRODUCT_ITEM` Tables
![H2 Bill Table](../snapshots/16-billing-service-h2-console-bill-table.png)
![H2 Product Item Table](../snapshots/17-billing-service-h2-console-product-item-table.png)

### Spring Data REST Endpoints
![GET /bills](../snapshots/18-billing-service-rest-get-all-bills.png)
![GET /productItems](../snapshots/19-billing-service-rest-get-all-product-items.png)

### Aggregated Full Bill via OpenFeign (`GET /api/bills/1`)
![Full Bill By ID](../snapshots/20-billing-service-full-bill-by-id.png)

### Resilience4J Fault Tolerance — Circuit Breaker Fallbacks & Actuator Health
![Customer Service Fallback](../snapshots/22-billing-service-circuit-breaker-customer-fallback.png)
![Full Fallback (Customer & Inventory Down)](../snapshots/23-billing-service-circuit-breaker-full-fallback.png)
![Actuator Health with Resilience4J Metrics](../snapshots/24-billing-service-actuator-health-resilience4j.png)

### MCP Server Tools Invoked via AI Agent (`ecom-bot`)
![Billing MCP via Swagger](../snapshots/35-ecom-bot-swagger-mcp-bill-details.png)
![Billing MCP Create Bill via Discord](../snapshots/42-ecom-bot-discord-mcp-create-bill-and-multi-tool.png)
![Billing MCP Formatted Table via Telegram](../snapshots/44-ecom-bot-telegram-formatted-tables.jpg)
