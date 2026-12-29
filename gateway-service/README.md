# Gateway Service (`gateway-service`)

**Author:** Hyndi Mehdi  
**Module:** `net.mhyndi:gateway-service` | **Port:** `8888`  
**Parent Project:** [ecom-ms-app](../README.md)

---

## Overview

`gateway-service` is the **Spring Cloud Reactive API Gateway** (built on Spring WebFlux / Netty) that acts as the single entry point for external clients into the `ecom-ms-app` microservices architecture.

### Routing Progression Implemented
1. **Static URL Routing (`application.yml`):** Direct forwarding of `/customers/**` → `http://localhost:8081` and `/products/**` → `http://localhost:8082`.
2. **Load-Balanced Static Routing (`application.yml`):** Replaced hardcoded URLs with Eureka service IDs (`lb://CUSTOMER-SERVICE`, `lb://INVENTORY-SERVICE`).
3. **Programmatic Static Routing (`GatewayServiceApplication.java`):** Configured routes in Java using a `RouteLocator` bean (`RouteLocatorBuilder`).
4. **Dynamic Discovery Routing *(Active)*:** Enabled `DiscoveryClientRouteDefinitionLocator` (`ReactiveDiscoveryClient` + `DiscoveryLocatorProperties`) so any microservice registered in Eureka is automatically reachable via `http://localhost:8888/<SERVICE-NAME>/<endpoint>` with zero manual route configuration.

---

## Configuration & Key Files

- [`GatewayServiceApplication.java`](src/main/java/net/mhyndi/gatewayservice/GatewayServiceApplication.java) — Active `DiscoveryClientRouteDefinitionLocator` bean (with commented `RouteLocator` reference).
- [`src/main/resources/application.properties`](src/main/resources/application.properties) — Port `8888`, `spring.cloud.discovery.enabled=true`, global WebFlux CORS configuration allowing `http://localhost:4200` (`GET,POST,PUT,DELETE,OPTIONS`) for `Angular-Front`, Reactor Netty HTTP client timeouts (`connect-timeout=10000`, `response-timeout=120s`, `pool.max-idle-time=15s`) tuned for local Ollama LLM inference routed to `ecom-bot`, Actuator exposure, colored logs.
- [`src/main/resources/application.yml`](src/main/resources/application.yml) — Preserved static YAML route configuration reference (commented out while dynamic routing is active).

---

## Dynamic Gateway Endpoints

- **Customers:** `GET http://localhost:8888/CUSTOMER-SERVICE/customers`
- **Products:** `GET http://localhost:8888/INVENTORY-SERVICE/products`
- **All Bills (Aggregated):** `GET http://localhost:8888/BILLING-SERVICE/api/bills`
- **Full Bill (Aggregated):** `GET http://localhost:8888/BILLING-SERVICE/api/bills/1`
- **Create Bill:** `POST http://localhost:8888/BILLING-SERVICE/api/bills`
- **AI Agent (Blocking):** `GET http://localhost:8888/ECOM-BOT/chat?query=Give%20me%20all%20customers`
- **AI Agent (Streaming):** `GET http://localhost:8888/ECOM-BOT/chatStream?query=List%20all%20products`
- **Actuator Routes:** `GET http://localhost:8888/actuator/gateway/routes`

## Running Locally

```powershell
cd gateway-service
.\mvnw.cmd spring-boot:run
```

---

## Snapshots

### 1. Static Routing (`http://localhost:8081` & `http://localhost:8082`)
![Static Route Customers](../snapshots/11-gateway-service-static-route-customers.png)
![Static Route Products](../snapshots/12-gateway-service-static-route-products.png)

### 2. Load-Balanced Eureka Routing (`lb://CUSTOMER-SERVICE` & `lb://INVENTORY-SERVICE`)
![Load-Balanced Route Customers](../snapshots/14-gateway-service-lb-route-customers.png)
![Load-Balanced Route Products](../snapshots/15-gateway-service-lb-route-products.png)

### 3. Dynamic Routing via Service Name (`GET /BILLING-SERVICE/api/bills/1`)
![Dynamic Route Full Bill](../snapshots/21-gateway-service-dynamic-route-full-bill.png)
