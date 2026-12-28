# Customer Service (`customer-service`)

**Author:** Hyndi Mehdi  
**Module:** `net.mhyndi:customer-service` | **Port:** `8081`  
**Parent Project:** [ecom-ms-app](../README.md)  
**External Config:** [`customer-service*.properties`](https://github.com/mehdi99-jpg/ecom-ms-config-repo)

---

## Overview

`customer-service` is the domain microservice responsible for managing **Customer** data. It persists customers in an H2 in-memory database (`customers-db`), exposes HAL/JSON CRUD endpoints via **Spring Data REST**, exposes domain operations as **MCP (Model Context Protocol) Tools** over Streamable HTTP (`/mcp`) for `ecom-bot`, registers with **Eureka**, and loads its configuration dynamically from **Spring Cloud Config Server** (`config-service`).

### Key Components
- [`Customer.java`](src/main/java/net/mhyndi/customerservice/entities/Customer.java) — JPA entity (`id`, `name`, `email`).
- [`CustomerRepository.java`](src/main/java/net/mhyndi/customerservice/repository/CustomerRepository.java) — `JpaRepository<Customer, Long>` exposed via `@RepositoryRestResource`, including `findByNameContainsIgnoreCase(String keyword)`.
- [`CustomerService.java`](src/main/java/net/mhyndi/customerservice/service/CustomerService.java) — **Spring AI MCP Server** service exposing 4 `@McpTool` operations (`getAllCustomers`, `findCustomerById`, `searchCustomersByName`, `saveCustomer` with `id = null` reset).
- [`RestRepositoryConfig.java`](src/main/java/net/mhyndi/customerservice/config/RestRepositoryConfig.java) — `RepositoryRestConfigurer` exposing entity IDs (`config.exposeIdsFor(Customer.class)`) so downstream clients like `billing-service` receive non-null `id` values.
- [`CustomerConfigParams.java`](src/main/java/net/mhyndi/customerservice/config/CustomerConfigParams.java) — Strongly typed `@ConfigurationProperties(prefix = "customer.params")` Java `record`.
- [`ConfigTestRestController.java`](src/main/java/net/mhyndi/customerservice/config/ConfigTestRestController.java) — `@RefreshScope` REST controller exposing `/testConfig1` (`@Value`) and `/testConfig2` (`@ConfigurationProperties`) to verify centralized config and live `/actuator/refresh`.
- [`CustomerServiceApplication.java`](src/main/java/net/mhyndi/customerservice/CustomerServiceApplication.java) — Seeds 6 initial customers via `CommandLineRunner`: **Mehdi, Hamza, Aymane, Younes, Zineb, Khadija**.

---

## Configuration

Local [`application.properties`](src/main/resources/application.properties) contains only the 3 Config Server bootstrap properties (`spring.application.name`, `server.port=8081`, `spring.config.import=optional:configserver:http://localhost:9999`). All remaining H2, JPA/SQL, Eureka, Actuator, and logging settings are pulled from [`ecom-ms-config-repo`](https://github.com/mehdi99-jpg/ecom-ms-config-repo).

---

## Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `http://localhost:8081/customers` | List all customers (Spring Data REST HAL) |
| `GET` | `http://localhost:8081/customers/{id}` | Retrieve customer by ID (used by `billing-service` via OpenFeign) |
| `POST` | `http://localhost:8081/mcp` | Spring AI **MCP Streamable HTTP Server** endpoint (`spring.ai.mcp.server.protocol=streamable`) |
| `GET` | `http://localhost:8081/testConfig1` | Read shared `global.params.p1` & `p2` from Config Server |
| `GET` | `http://localhost:8081/testConfig2` | Read `customer.params.x` & `y` via `CustomerConfigParams` record |
| `POST` | `http://localhost:8081/actuator/refresh` | Reload `@RefreshScope` config from Config Server without restart |
| `GET` | `http://localhost:8081/actuator/health` | Service health status |
| `GET` | `http://localhost:8081/h2-console` | H2 Console (`jdbc:h2:mem:customers-db`, user: `sa`, empty password) |

## Running Locally

```powershell
cd customer-service
.\mvnw.cmd spring-boot:run
```

---

## Snapshots

### H2 Database — Seeded `CUSTOMER` Table
![H2 Customers Table](../snapshots/01-customer-service-h2-console-table.png)

### Spring Data REST Endpoints
![GET /customers](../snapshots/02-customer-service-rest-get-all.png)
![GET /customers/1](../snapshots/03-customer-service-rest-get-by-id.png)
![HAL Root Links](../snapshots/04-customer-service-rest-api-root.png)

### Spring Boot Actuator
![Actuator Endpoints](../snapshots/05-customer-service-actuator-endpoints.png)
![Actuator Health](../snapshots/06-customer-service-actuator-health.png)

### Spring Cloud Config Server Integration & Live Refresh
![GET /testConfig1 Initial](../snapshots/29-customer-service-test-config1-value.png)
![GET /testConfig2 Record](../snapshots/30-customer-service-test-config2-record.png)
![GET /testConfig1 After /actuator/refresh](../snapshots/31-customer-service-test-config1-after-refresh.png)

### MCP Server Tools Invoked via AI Agent (`ecom-bot`)
![Customer MCP Tools via Swagger](../snapshots/33-ecom-bot-swagger-mcp-all-customers.png)
![Customer MCP Create and Memory via Discord](../snapshots/39-ecom-bot-discord-mcp-create-customers-memory.png)
