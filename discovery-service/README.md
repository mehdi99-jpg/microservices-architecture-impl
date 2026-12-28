# Discovery Service (`discovery-service`)

**Author:** Hyndi Mehdi  
**Module:** `net.mhyndi:discovery-service` | **Port:** `8761`  
**Parent Project:** [ecom-ms-app](../README.md)

---

## Overview

`discovery-service` is the **Netflix Eureka Service Registry** for the `ecom-ms-app` microservices ecosystem. Every microservice registers its network address (IP, port, and service name) with Eureka at startup and sends periodic heartbeats, eliminating hardcoded URLs across services.

### Key Responsibilities
- Acts as the central service directory (`@EnableEurekaServer`).
- Enables **Spring Cloud Gateway** (`gateway-service`) to route traffic dynamically using logical service names (`CUSTOMER-SERVICE`, `INVENTORY-SERVICE`, `BILLING-SERVICE`, `ECOM-BOT`).
- Enables **OpenFeign** clients in `billing-service` to discover and load-balance calls to `customer-service` and `inventory-service`.
- Exposes Spring Boot Actuator endpoints for operational health checks.

---

## Configuration Summary

File: [`src/main/resources/application.properties`](src/main/resources/application.properties)

| Property | Value | Purpose |
| :--- | :--- | :--- |
| `spring.application.name` | `discovery-service` | Service identifier |
| `server.port` | `8761` | Default Eureka Server port |
| `eureka.client.fetch-registry` | `false` | Server does not fetch registry from itself |
| `eureka.client.register-with-eureka` | `false` | Server does not register itself as a client |
| `management.endpoints.web.exposure.include` | `*` | Exposes all Actuator endpoints |

---

## Endpoints

- **Eureka Dashboard:** `http://localhost:8761`
- **Actuator Health:** `http://localhost:8761/actuator/health`

## Running Locally

Start this service **first** so all other microservices can register on startup:

```powershell
cd discovery-service
.\mvnw.cmd spring-boot:run
```

---

## Snapshots

### Eureka Dashboard — All Registered Microservices Including `ECOM-BOT` (`UP`)
![Eureka Dashboard All Microservices Including ECOM-BOT](../snapshots/45-discovery-service-eureka-all-microservices-with-ecom-bot.png)

### Eureka Dashboard — Core 5 Microservices (`UP`, Prior to `ecom-bot`)
![Eureka Dashboard Core Microservices](../snapshots/32-discovery-service-eureka-all-microservices.png)

### Eureka Dashboard — Initial Registration (`customer-service`, `inventory-service`, `gateway-service`)
![Eureka Dashboard Initial](../snapshots/13-discovery-service-eureka-dashboard.png)
