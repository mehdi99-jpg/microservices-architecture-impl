# Config Service (`config-service`)

**Author:** Hyndi Mehdi  
**Module:** `net.mhyndi:config-service` | **Port:** `9999`  
**Parent Project:** [ecom-ms-app](../README.md)  
**External Config Repository:** [ecom-ms-config-repo](https://github.com/mehdi99-jpg/ecom-ms-config-repo)

---

## Overview

`config-service` is the **Spring Cloud Config Server** (`@EnableConfigServer`) responsible for serving externalized, version-controlled configuration to all business and agentic microservices (`customer-service`, `inventory-service`, `billing-service`, `ecom-bot`)—including MCP Streamable HTTP flags, Ollama LLM settings, and secret-free `${ECOM_*}` bot token placeholders.

It pulls `.properties` files directly from a dedicated external GitHub repository ([ecom-ms-config-repo](https://github.com/mehdi99-jpg/ecom-ms-config-repo)), separating configuration management from application source code.

### Key Responsibilities
- Centralizes environment-specific configuration (`default`, `dev`, `prod`) in Git.
- Merges configuration layers by priority (highest wins):
  1. `{service-name}-{profile}.properties` (e.g., `customer-service-dev.properties`)
  2. `{service-name}.properties` (e.g., `customer-service.properties`)
  3. `application.properties` (shared global properties inherited by every service)
- Registers itself with Eureka (`discovery-service`) and supports runtime reloads via client `POST /actuator/refresh`.

> **Remark — Automating Refresh Without Manual `/actuator/refresh`:**  
> Rather than invoking `POST /actuator/refresh` individually on each microservice, configuration updates can be propagated automatically using:
> 1. **Spring Cloud Bus (`RabbitMQ` / `Kafka`):** One `POST /actuator/busrefresh` broadcasts the refresh to all connected services at once.
> 2. **GitHub Webhook + Spring Cloud Config Monitor + Spring Cloud Bus:** A `git push` triggers a webhook to `POST /monitor` on `config-service`, Config Monitor identifies the modified files, and Spring Cloud Bus automatically refreshes only the affected microservices in real time.
> 3. **Scheduled `ContextRefresher` Polling:** Periodic background refresh via `@Scheduled` + `ContextRefresher` when no message broker is deployed.

---

## Configuration Summary

File: [`src/main/resources/application.properties`](src/main/resources/application.properties)

| Property | Value |
| :--- | :--- |
| `spring.application.name` | `config-service` |
| `server.port` | `9999` |
| `spring.cloud.config.server.git.uri` | `https://github.com/mehdi99-jpg/ecom-ms-config-repo.git` |
| `spring.cloud.config.server.git.default-label` | `main` |
| `spring.cloud.discovery.enabled` | `true` |

---

## Endpoints

- **Global Shared Config:** `GET http://localhost:9999/application/default`
- **Customer Service Profiles:** `GET http://localhost:9999/customer-service/{default|dev|prod}`
- **Inventory Service Profiles:** `GET http://localhost:9999/inventory-service/{default|dev|prod}`
- **Billing Service Profiles:** `GET http://localhost:9999/billing-service/{default|dev|prod}`
- **AI Agent (`ecom-bot`) Profiles:** `GET http://localhost:9999/ecom-bot/{default|dev|prod}`
- **Actuator Health:** `GET http://localhost:9999/actuator/health`

## Running Locally

Start this service right after `discovery-service` (before business services):

```powershell
cd config-service
.\mvnw.cmd spring-boot:run
```

---

## Snapshots

### Global Shared Properties (`GET /application/default`)
![Global Application Default Config](../snapshots/28-config-service-global-application-default.png)

### Customer Service — `default` Profile (`GET /customer-service/default`)
![Customer Service Default Profile](../snapshots/25-config-service-customer-default-profile.png)

### Customer Service — `dev` Profile (`GET /customer-service/dev`)
![Customer Service Dev Profile](../snapshots/26-config-service-customer-dev-profile.png)

### Customer Service — `prod` Profile (`GET /customer-service/prod`)
![Customer Service Prod Profile](../snapshots/27-config-service-customer-prod-profile.png)
