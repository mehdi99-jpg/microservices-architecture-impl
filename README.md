# E-Commerce Microservices Architecture (`ecom-ms-app`)

**Author:** Hyndi Mehdi  
**Group ID:** `net.mhyndi` | **Java:** 21 | **Spring Boot:** `4.2.1` | **Spring Cloud:** `2026.0.1`  
**External Configuration Repository:** [ecom-ms-config-repo](https://github.com/mehdi99-jpg/ecom-ms-config-repo)

---

## Overview

`ecom-ms-app` is a complete **Java / Spring Boot / Spring Cloud microservices architecture** implementing an e-commerce backend with service discovery, dynamic API gateway routing, declarative inter-service communication (OpenFeign), fault tolerance (Resilience4J), observability (Spring Boot Actuator), and centralized externalized configuration backed by a dedicated Git repository.

---

## System Architecture

```mermaid
flowchart LR
    Client["Client / Browser / HTTP Client"] --> Gateway["gateway-service<br/>Port 8888<br/>(Spring Cloud Reactive Gateway)"]

    Gateway -- "Dynamic Routing (Eureka)" --> Customer["customer-service<br/>Port 8081<br/>(H2: customers-db)"]
    Gateway -- "Dynamic Routing (Eureka)" --> Inventory["inventory-service<br/>Port 8082<br/>(H2: products-db)"]
    Gateway -- "Dynamic Routing (Eureka)" --> Billing["billing-service<br/>Port 8083<br/>(H2: billing-db)"]

    Billing -- "OpenFeign + Resilience4J" --> Customer
    Billing -- "OpenFeign + Resilience4J" --> Inventory

    Customer -. "Register & Heartbeat" .-> Eureka["discovery-service<br/>Port 8761<br/>(Netflix Eureka Server)"]
    Inventory -. "Register & Heartbeat" .-> Eureka
    Billing -. "Register & Heartbeat" .-> Eureka
    Gateway -. "Fetch Registry" .-> Eureka
    Config -. "Register" .-> Eureka

    Customer -. "Fetch Config" .-> Config["config-service<br/>Port 9999<br/>(Spring Cloud Config Server)"]
    Inventory -. "Fetch Config" .-> Config
    Billing -. "Fetch Config" .-> Config

    Config -- "Git Clone / Pull (main)" --> GitRepo["External Git Repo<br/>ecom-ms-config-repo"]
```

---

## Microservices Directory

| Microservice | Port | Database | Core Responsibility | Documentation |
| :--- | :---: | :--- | :--- | :--- |
| **`discovery-service`** | `8761` | — | Netflix Eureka Service Registry for dynamic service discovery | [discovery-service/README.md](discovery-service/README.md) |
| **`config-service`** | `9999` | — | Spring Cloud Config Server pulling profiles from [`ecom-ms-config-repo`](https://github.com/mehdi99-jpg/ecom-ms-config-repo) | [config-service/README.md](config-service/README.md) |
| **`gateway-service`** | `8888` | — | Reactive WebFlux API Gateway with dynamic Eureka route discovery | [gateway-service/README.md](gateway-service/README.md) |
| **`customer-service`** | `8081` | H2 (`customers-db`) | Customer CRUD API (`@RepositoryRestResource`), ID exposure, Config Server & `@RefreshScope` demo | [customer-service/README.md](customer-service/README.md) |
| **`inventory-service`** | `8082` | H2 (`products-db`) | Product catalog CRUD API (`@RepositoryRestResource`), ID exposure, 10 seeded products | [inventory-service/README.md](inventory-service/README.md) |
| **`billing-service`** | `8083` | H2 (`billing-db`) | Bills & ProductItems, OpenFeign aggregation (`GET /api/bills/{id}`), Resilience4J fault tolerance | [billing-service/README.md](billing-service/README.md) |

---

## End-to-End Request Workflow

When a client requests an aggregated invoice through the API Gateway (`GET http://localhost:8888/BILLING-SERVICE/api/bills/1`):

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

---

## How Everything Works Together

### 1. Centralized Configuration & Live Refresh
- Every business microservice (`customer-service`, `inventory-service`, `billing-service`) keeps only **3 bootstrap lines** locally (`spring.application.name`, `server.port`, `spring.config.import=optional:configserver:http://localhost:9999`).
- All H2, JPA/SQL, Eureka, Actuator, Resilience4J, and profile-specific (`default`, `dev`, `prod`) settings live in the separate Git repository **[ecom-ms-config-repo](https://github.com/mehdi99-jpg/ecom-ms-config-repo)**.
- Updating a property in `ecom-ms-config-repo` and sending `POST /actuator/refresh` updates `@RefreshScope` beans and `@ConfigurationProperties` records live with zero downtime.

> **Production Remark — Automating Config Propagation (Beyond Manual `/actuator/refresh`):**  
> Calling `POST /actuator/refresh` manually per instance works well for local development, but does not scale across many microservices. In production, configuration updates can be pushed automatically using:
> - **Spring Cloud Bus (`RabbitMQ` / `Kafka`):** Replaces per-service `/actuator/refresh` calls with a single `POST /actuator/busrefresh` that broadcasts the refresh event to all subscribed microservices at once.
> - **GitHub Webhook + Spring Cloud Config Monitor + Spring Cloud Bus *(Full Zero-Touch Automation)*:** On every `git push` to `ecom-ms-config-repo`, a GitHub Webhook notifies `config-service` (`POST /monitor`), Config Monitor detects which `.properties` files changed, and Spring Cloud Bus automatically refreshes only the affected microservices in real time.
> - **Scheduled `ContextRefresher` Polling:** Lightweight alternative without a message broker where services periodically call `contextRefresher.refresh()` on a `@Scheduled` interval.
> - **Cloud-Native Alternative (Kubernetes):** Mounting Kubernetes `ConfigMap`s with Spring Cloud Kubernetes Config Watcher or Stakater Reloader.

### 2. Service Registration & Dynamic Routing
- `discovery-service` (Eureka Server) maintains a live registry of all running instances.
- `gateway-service` evolved through four routing strategies (static URL YAML → load-balanced `lb://` YAML → Java `RouteLocator` bean → **dynamic `DiscoveryClientRouteDefinitionLocator`**), allowing automatic routing by service name (`/<SERVICE-NAME>/**`).

### 3. Synchronous Aggregation & Fault Tolerance
- `billing-service` calls `customer-service` and `inventory-service` declaratively via **OpenFeign**.
- Both Feign clients are wrapped with **Resilience4J**:
  - **Circuit Breaker + Fallbacks:** Returns `Default Customer` / `Default Product` instead of `500` errors when downstream services are unavailable.
  - **Retry:** Retries transient failures (`3` attempts, `500ms` backoff).
  - **Rate Limiter:** Caps outbound request bursts (`10` calls / `10s`).
  - **Bulkhead:** Restricts max concurrent calls (`5`) to prevent thread exhaustion.
  - **TimeLimiter & OpenFeign Timeouts:** Enforces `2s` connect/read timeouts.
  - **Actuator Health Indicators:** Publishes real-time circuit breaker & rate limiter metrics at `/actuator/health`.

---

## Technology Stack

- **Language & Runtime:** Java 21
- **Framework:** Spring Boot `4.2.1` | Spring Cloud `2026.0.1`
- **Build System:** Apache Maven (Maven Wrapper `3.9.9`)
- **Persistence:** Spring Data JPA, Spring Data REST (HAL), H2 In-Memory Database
- **Cloud Infrastructure:** Netflix Eureka Server/Client, Spring Cloud Reactive Gateway (WebFlux), Spring Cloud Config Server/Client
- **Inter-Service & Resilience:** Spring Cloud OpenFeign, Resilience4J (CircuitBreaker, Retry, RateLimiter, Bulkhead, TimeLimiter)
- **Observability & Developer Experience:** Spring Boot Actuator, Spring Boot DevTools, Lombok, ANSI Colored Console Logging

---

## Getting Started (Startup Order)

Start the microservices in the following order so discovery and centralized configuration are available first:

1. **`discovery-service`** (`8761`) — `cd discovery-service && .\mvnw.cmd spring-boot:run`
2. **`config-service`** (`9999`) — `cd config-service && .\mvnw.cmd spring-boot:run`
3. **`customer-service`** (`8081`) — `cd customer-service && .\mvnw.cmd spring-boot:run`
4. **`inventory-service`** (`8082`) — `cd inventory-service && .\mvnw.cmd spring-boot:run`
5. **`billing-service`** (`8083`) — `cd billing-service && .\mvnw.cmd spring-boot:run`
6. **`gateway-service`** (`8888`) — `cd gateway-service && .\mvnw.cmd spring-boot:run`

You can run pre-built HTTP test requests directly inside IntelliJ IDEA using [`requests.http`](requests.http).

---

## Verification Snapshots

All 32 verification screenshots are stored in [`snapshots/`](snapshots/) and embedded in each respective microservice README. Below are the end-to-end architecture highlights:

### 1. Service Discovery — Eureka Dashboard (`8761`) — All Microservices UP
![Eureka Dashboard All Microservices](./snapshots/32-discovery-service-eureka-all-microservices.png)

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

> For the complete per-service screenshot galleries (all 32 snapshots), see each microservice's dedicated README linked in the [Microservices Directory](#microservices-directory) above.
