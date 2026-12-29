# EcomHub Commerce Portal (`Angular-Front`)

**Author:** Hyndi Mehdi  
**Framework:** Angular `21.2.16` (Standalone Components, Signals & Signal Forms) | **Port:** `4200` | **Test Runner:** Vitest  
**Parent Project:** [ecom-ms-app](../README.md)

---

## Overview

`Angular-Front` is the modern **Angular 21 single-page web client** for the `ecom-ms-app` microservices platform. It communicates exclusively through **`gateway-service` (`http://localhost:8888`)**, giving store operators a clean, responsive light workspace to manage **Products**, **Customers**, **Invoices**, and interact in real time with the **Store Assistant (`ecom-bot`)** powered by local Ollama (`qwen2.5:7b`) and distributed MCP tools.

---

## Routes & Capabilities

| Route | View | Microservice Endpoints Consumed (via Gateway `:8888`) | Key Features |
| :--- | :--- | :--- | :--- |
| `/products` | **Products Catalog** | `GET /INVENTORY-SERVICE/products?page=&size=20`<br/>`PUT /INVENTORY-SERVICE/products/{id}`<br/>`DELETE /INVENTORY-SERVICE/products/{id}` | Spring Data REST pagination, filter-aware KPI summary strip, low-stock (`< 10`) toggle, sortable columns & mobile sort, inline **Edit & Quick-Restock (`+5/+10/+25`)**, confirmed delete, CSV export, `/` search & `Esc` reset |
| `/products/new` | **Add Product** | `POST /INVENTORY-SERVICE/products` | Angular 21 Signal Forms (`@angular/forms/signals`), dot/comma decimal price parsing (`MAD`), `0`-stock support, unsaved-changes guard + `beforeunload` warning |
| `/customers` | **Customers Directory** | `GET /CUSTOMER-SERVICE/customers?page=&size=20`<br/>`PUT /CUSTOMER-SERVICE/customers/{id}`<br/>`DELETE /CUSTOMER-SERVICE/customers/{id}` | Pagination, summary strip, sortable directory & mobile sort, inline edit & delete, deep links to exact customer invoices (`/bills?customerId=`) and pre-filled invoice creation (`/bills/new?customerId=`), CSV export |
| `/customers/new` | **Add Customer** | `POST /CUSTOMER-SERVICE/customers` | Signal Forms with whitespace-safe email validation, required-field announcements, unsaved-changes guard |
| `/bills` | **Invoices Ledger** | `GET /BILLING-SERVICE/api/bills` | Filter-aware KPI summary, exact `?customerId=` filter chip with URL sync, sortable ledger (`Newest first`, `Highest total`, `Invoice ID`), collapsible fixed-column line-item tables (`Expand all / Collapse all`), Resilience4J fallback detection banner & per-item badges, CSV export |
| `/bills/new` | **Create Invoice** | `GET /CUSTOMER-SERVICE/customers?size=200`<br/>`GET /INVENTORY-SERVICE/products?size=200`<br/>`POST /BILLING-SERVICE/api/bills` | Pre-fill from `?customerId=` with unknown-ID validation, disabled out-of-stock products, live valid-only subtotal preview, explicit **Review & Confirm Invoice** step with `Issue & Add Another` |
| `/bot` | **Store Assistant** | `GET /ECOM-BOT/chatStream?query=&sessionId=` | Persistent `BotSessionService` (`sessionStorage` across route navigation), live streaming (`DownloadProgress`), smart auto-scroll, `Stop`, in-place `Retry`, `Copy`, `New Chat` with `Undo` toast, collapsible capabilities guide, write-intent confirmation guardrail, rich Markdown tables (`ngx-markdown`) |

*(Legacy aliases `/add-product`, `/add-customer`, and `/add-bill` redirect cleanly to their nested `/new` routes.)*

---

## Architecture & UX Highlights

- **Modern Angular 21 Primitives:** 100% standalone components with `ChangeDetectionStrategy.OnPush`, Signals (`signal`, `computed`, `effect`, `viewChild`), lazy-loaded routes (`loadComponent`), functional interceptors & guards, and `@angular/forms/signals`.
- **Shared Services & Utilities:**
  - [`loading.service.ts`](src/app/services/loading.service.ts) & [`loading.interceptor.ts`](src/app/interceptors/loading.interceptor.ts) — Debounced global top progress bar (`150ms`) with `SKIP_GLOBAL_LOADER` context token for streaming and skeleton-managed requests.
  - [`toast.service.ts`](src/app/services/toast.service.ts) — Polite save/export notifications with hover/focus pause and `Undo` actions.
  - [`confirm-dialog.service.ts`](src/app/services/confirm-dialog.service.ts) & [`unsaved-changes.guard.ts`](src/app/shared/unsaved-changes.guard.ts) — Accessible in-app confirmation dialogs for dirty forms and record deletion.
  - [`bot-session.service.ts`](src/app/services/bot-session.service.ts) — Persistent multi-turn Store Assistant state, discrete screen-reader status announcements, and write-intent confirmation checks.
  - [`http-error.util.ts`](src/app/shared/http-error.util.ts), [`number-input.util.ts`](src/app/shared/number-input.util.ts), [`csv-export.util.ts`](src/app/shared/csv-export.util.ts) — Plain-language error formatting, strict numeric validation, and RFC-4180 CSV exports.
- **Design & Accessibility:** `IBM Plex Sans` with `tabular-nums` currency alignment (`MAD`), WCAG AA color contrast across active and disabled states, route-change focus management, exact `aria-current="page"` navigation, mobile-friendly `44px` tap targets, and `prefers-reduced-motion` support.

---

## Running Locally

### Prerequisites
- **Node.js 22+** (verified with Node `24.19.0` & npm `11.17.0`)
- All backend microservices running (`discovery-service`, `config-service`, `customer-service`, `inventory-service`, `billing-service`, `gateway-service`, and `ecom-bot` + local Ollama)

### Commands

```powershell
cd Angular-Front
npm install
npm start          # Starts dev server at http://localhost:4200
```

```powershell
npm run build                  # Production build (dist/Angular-Front)
npm test -- --watch=false      # Run Vitest unit test suite (10 files, 21 tests)
```

---

## Verification Snapshots

### 1. Products Catalog (`/products`) & Low-Stock Filter
![Products Catalog](../snapshots/46-angular-front-products-catalog.jpg)
![Products Low-Stock Filter](../snapshots/47-angular-front-products-low-stock-filter.jpg)

### 2. Customers Directory (`/customers`) & Add Customer (`/customers/new`)
![Customers Directory](../snapshots/48-angular-front-customers-directory.jpg)
![Add Customer Form](../snapshots/49-angular-front-add-customer-form.jpg)

### 3. Invoices Ledger (`/bills`) — Expanded Tables & Sorted Collapsed View
![Invoices Ledger Expanded](../snapshots/50-angular-front-invoices-ledger-expanded.jpg)
![Invoices Sorted by Highest Total Collapsed](../snapshots/51-angular-front-invoices-sorted-collapsed.jpg)

### 4. Create Invoice (`/bills/new`) — Review & Confirm Step
![Create Invoice Review and Confirm](../snapshots/52-angular-front-create-invoice-review.jpg)

### 5. Store Assistant (`/bot`) — Live Streaming & Markdown Table Responses
![Store Assistant Streaming Response](../snapshots/53-angular-front-store-assistant-streaming.jpg)
![Store Assistant Markdown Tables](../snapshots/54-angular-front-store-assistant-markdown-tables.jpg)
