# Inventory Service (`inventory-service`)

**Author:** Hyndi Mehdi  
**Module:** `net.mhyndi:inventory-service` | **Port:** `8082`  
**Parent Project:** [ecom-ms-app](../README.md)  
**External Config:** [`inventory-service*.properties`](https://github.com/mehdi99-jpg/ecom-ms-config-repo)

---

## Overview

`inventory-service` manages the **Product** catalog and stock quantities. It stores products in an H2 in-memory database (`products-db`), exposes RESTful CRUD endpoints via **Spring Data REST**, exposes inventory operations as **MCP (Model Context Protocol) Tools** over Streamable HTTP (`/mcp`) for `ecom-bot`, registers with **Eureka**, and pulls its configuration from **Spring Cloud Config Server** (`config-service`).

### Key Components
- [`Product.java`](src/main/java/net/mhyndi/inventoryservice/entities/Product.java) — JPA entity (`id`, `name`, `price`, `quantity`).
- [`ProductRepository.java`](src/main/java/net/mhyndi/inventoryservice/repository/ProductRepository.java) — `JpaRepository<Product, Long>` exposed via `@RepositoryRestResource`, including `findByNameContainsIgnoreCase(String keyword)`.
- [`ProductService.java`](src/main/java/net/mhyndi/inventoryservice/service/ProductService.java) — **Spring AI MCP Server** service exposing 4 `@McpTool` operations (`getAllProducts`, `findProductById`, `searchProductsByName`, `saveProduct` with `id = null` reset).
- [`RestRepositoryConfig.java`](src/main/java/net/mhyndi/inventoryservice/config/RestRepositoryConfig.java) — `RepositoryRestConfigurer` exposing entity IDs (`config.exposeIdsFor(Product.class)`) so OpenFeign consumers like `billing-service` receive populated product IDs.
- [`InventoryServiceApplication.java`](src/main/java/net/mhyndi/inventoryservice/InventoryServiceApplication.java) — Seeds 10 products on startup via `CommandLineRunner` (Computer, Printer, Smart Phone, Tablet, Monitor 4K, Mechanical Keyboard, Wireless Mouse, Noise-Cancelling Headphones, External SSD 1TB, Webcam HD).

---

## Configuration

Local [`application.properties`](src/main/resources/application.properties) holds only the 3 Config Server bootstrap properties (`spring.application.name`, `server.port=8082`, `spring.config.import=optional:configserver:http://localhost:9999`). All H2/SQL, Eureka, Actuator, and environment overrides (`default`, `dev`, `prod`) are centralized in [`ecom-ms-config-repo`](https://github.com/mehdi99-jpg/ecom-ms-config-repo).

---

## Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `http://localhost:8082/products` | List all products (Spring Data REST HAL) |
| `GET` | `http://localhost:8082/products/{id}` | Retrieve product by ID (used by `billing-service` via OpenFeign) |
| `POST` | `http://localhost:8082/mcp` | Spring AI **MCP Streamable HTTP Server** endpoint (`spring.ai.mcp.server.protocol=streamable`) |
| `GET` | `http://localhost:8082/actuator` | All exposed Actuator endpoints |
| `GET` | `http://localhost:8082/actuator/health` | Service health status |
| `GET` | `http://localhost:8082/h2-console` | H2 Console (`jdbc:h2:mem:products-db`, user: `sa`, empty password) |

## Running Locally

```powershell
cd inventory-service
.\mvnw.cmd spring-boot:run
```

---

## Snapshots

### H2 Database — Seeded `PRODUCT` Table (10 Products)
![H2 Products Table](../snapshots/07-inventory-service-h2-console-table.png)

### Spring Data REST — `GET /products`
![GET /products](../snapshots/08-inventory-service-rest-get-all.png)

### Spring Boot Actuator
![Actuator Health](../snapshots/09-inventory-service-actuator-health.png)
![Actuator All Endpoints](../snapshots/10-inventory-service-actuator-all-endpoints.png)

### MCP Server Tools Invoked via AI Agent (`ecom-bot`)
![Inventory MCP Tools via Swagger](../snapshots/34-ecom-bot-swagger-mcp-all-products.png)
![Inventory MCP Create Product via Discord](../snapshots/41-ecom-bot-discord-mcp-create-product-and-all-bills.png)
