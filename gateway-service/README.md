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
- [`src/main/resources/application.properties`](src/main/resources/application.properties) — Port `8888`, `spring.cloud.discovery.enabled=true`, Actuator exposure, colored logs.
- [`src/main/resources/application.yml`](src/main/resources/application.yml) — Preserved static YAML route configuration reference (commented out while dynamic routing is active).

---

## Dynamic Gateway Endpoints

- **Customers:** `GET http://localhost:8888/CUSTOMER-SERVICE/customers`
- **Products:** `GET http://localhost:8888/INVENTORY-SERVICE/products`
- **Full Bill (Aggregated):** `GET http://localhost:8888/BILLING-SERVICE/api/bills/1`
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
