# SA-101 Quote to Order

<p align="center">
  <strong>RFQ ingest · scrap-aware pricing · branded quote · PO match · mock ERP sales order</strong><br />
  FastAPI · React · TypeScript · SQLite or Postgres
</p>

A manufacturing sales pilot for **Acme Motion Systems**. Sales uploads a customer RFQ email and BOM, the pricing engine pulls historical job cost, material rates, margin rules, and NCR/scrap history, a sales manager approves a branded PDF quote, and a matching customer PO becomes a sales order in a mock ERP table. Mismatches go to an exception queue.

This repository is a Forward Deployed Engineering portfolio piece. It is the commercial close of a four-module suite:

**EN-101 knowledge → QA-101 inspection plans → QA-102 quality/NCR → SA-101 quote-to-order.**

## The shop problem

Estimators still rebuild quotes from tribal memory: last job’s hours, a material sheet, and a guess at scrap. Titanium and Inconel parts with bore scrap get priced like aluminum housings. Customer POs arrive as PDFs that nobody three-way matches against the approved quote. SA-101 encodes that desk so a reviewer can ingest, price, approve, and convert in one sitting.

## Suite interconnection

SA-101 keeps a **canonical part catalog**. EN-101 part masters are first-class quoteable parts. QA-101 drawing numbers and QA-102 `PN-*` numbers resolve through alias maps when they refer to the same family.

| Canonical (SA-101 / EN-101) | Name | QA-101 drawing | QA-102 alias | Why they map |
| --- | --- | --- | --- | --- |
| `402-B` | Titanium Hydraulic Actuator Block, Ti-6Al-4V, Rev B | — | `PN-7310-TI` | Titanium CTS family; EN-101 process notes and QA-102 turbine-flange scrap |
| `718-A` | High-Pressure Fuel Manifold, Inconel 718, Rev C | — | `PN-4820-AL` | Manifold family; EN-101 bore scrap on 718-A and QA-102 hydraulic manifold NCRs |
| `IMP-8840` | 5-Axis Cryogenic Impeller, 17-4PH, Rev B | — | — | EN-101 flight hardware; zero NCR lot L26-0410 |
| `SFT-2190` | Precision Servo Spindle Shaft, 4140, Rev D | `SFT-2190` | `PN-2190-ST`, `PN-6092-SS` | Shared spindle/shaft family across EN-101, QA-101, and QA-102 |
| `HSG-5520` | Avionics Gimbal Housing, 7075-T651, Rev B | `MFD-5520` | `PN-8840-AL` | 5520 housing envelope; QA-101 manifold-housing print and QA-102 sensor enclosure |
| `VLV-309` | Subsea Check Valve Body, Duplex 2205, Rev A | — | `PN-5504-BR` | Pressure-boundary valve family |
| `FLG-3308` | Metric Pilot Flange | `FLG-3308` | `PN-1145-ST` | QA-101 flange print / QA-102 bracket family |
| `CVR-1180` | Inch Cover Plate | `CVR-1180` | `PN-3318-AL` | QA-101 cover plate / QA-102 gearbox cover |

Seeded NCR narratives stay consistent with sibling shops:

- EN-101 traveler **TRV-718A-01**: 1 of 10 Inconel manifolds scrapped on bore #3 → high risk buffer on `718-A`.
- EN-101 titanium notes on **402-B**: spool-bore taper and shrink-fit process control → titanium process buffer.
- QA-102 Plant 04 **PN-7310-TI** / **PN-4820-AL** CTS scrap language is stored against the aliased canonical parts.

Optional live HTTP adapters are env-gated and **fail open** to local seed:

| Variable | Sibling | Default |
| --- | --- | --- |
| `EN101_BASE_URL` | EN-101 part/revision context | unset → offline seed |
| `QA101_BASE_URL` | QA-101 released control-plan / drawing status | unset → offline seed |
| `QA102_BASE_URL` | QA-102 NCR/scrap signals | unset → offline seed |

The demo works with no siblings running.

## Product

| Surface | What a reviewer sees |
| --- | --- |
| Sign-in | Sales rep and sales manager demo roles |
| Sales desk | RFQ, quote, exception, and sales-order counts; high-risk parts; sibling adapter status |
| RFQ ingest | Email + BOM upload, parsed lines, alias resolution |
| Quote draft | Line-level material, conversion, scrap buffer, margin; PDF export |
| PO to order | JSON or PDF PO, 3-way match, mock ERP sales order |
| Exception queue | Price, quantity, or part mismatches |
| Part catalog | Canonical masters, aliases, NCR narratives |

## Architecture

```mermaid
flowchart LR
  A[RFQ email + BOM] --> B[Parse lines / resolve aliases]
  B --> C[Pricing engine]
  D[(Jobs, rates, margins, NCRs)] --> C
  E[Optional EN-101 / QA-101 / QA-102 HTTP] -.-> C
  C --> F[Draft quote]
  F --> G[Sales adjusts margin]
  G --> H[Manager approves]
  H --> I[Branded PDF]
  H --> J[Customer PO JSON/PDF]
  J --> K{3-way match}
  K -->|part qty price| L[Mock ERP sales order]
  K -->|mismatch| M[Exception queue]
```

```
sa-101-quote-to-order/
  README.md
  .env.example
  docker-compose.yml
  samples/                  # RFQ emails, BOM CSV/Excel, matching and mismatch POs
  backend/
    app/                    # FastAPI application
    scripts/generate_samples.py
    tests/
    requirements.txt
  frontend/                 # React + TypeScript + Vite + Tailwind
```

## Demo

These passwords are for the local portfolio demo only. They are not production secrets.

| Username | Password | Role | Can do |
| --- | --- | --- | --- |
| `sales` | `sales-demo` | `sales_rep` | Ingest RFQs, draft quotes, adjust margins, upload POs, export PDF |
| `manager` | `manager-demo` | `sales_manager` | Everything a sales rep can do, plus approve quotes |

### Sample walkthrough

1. Start backend on **8010** and frontend on **5174**. Sign in as `sales` / `sales-demo`.
2. Open **RFQ ingest**. Upload `samples/rfq_northstar_aero.txt` and `samples/bom_northstar.csv`. The desk drafts a quote.
3. Confirm `718-A` shows a scrap/NCR risk buffer from the Inconel bore history, and `402-B` shows the titanium process buffer.
4. Optionally adjust a line margin. Leave default margins if you want the bundled matching PO files to three-way match. Sign in as `manager` / `manager-demo` and **Approve quote**. Preview or export the branded PDF.
5. Open **PO to order**. Upload `samples/po_northstar_match.json` or `samples/po_northstar_match.pdf` against `Q-2026-0001`. A sales order is written to the mock ERP table.
6. Draft and approve a second Northstar quote, then upload `samples/po_northstar_mismatch.json`. The price delta routes to **Exceptions**. Close the row after review.

Other samples:

- `samples/rfq_helios_marine.eml` + `samples/bom_helios.csv` — VLV-309 and QA-102 alias `PN-2190-ST`
- `samples/rfq_apex_motion.txt` + `samples/bom_apex_motion.xlsx` — QA-101 alias `MFD-5520`, IMP-8840, and `PN-7310-TI`

Regenerate Excel/PDF samples after pricing changes:

```bash
cd backend
source venv/bin/activate
python scripts/generate_samples.py
```

Matching PO unit prices are generated from the seeded engine so the Northstar walkthrough stays deterministic. If you change seed costs, regenerate samples and use the first Northstar quote (`Q-2026-0001`) or pick the approved quote in the PO form.

## Run locally

### Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python scripts/generate_samples.py
uvicorn app.main:app --reload --port 8010
```

Startup creates tables and seeds users, catalog, cost history, and NCRs when the database is empty.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:5174](http://localhost:5174). Vite proxies `/api` to FastAPI on port 8010.

### Optional Docker

```bash
docker compose up --build
# Postgres profile:
# DATABASE_URL=postgresql+psycopg2://sa101:sa101@postgres:5432/sa101 docker compose --profile postgres up
```

Postgres is published on host port **5433** so it can sit beside sibling databases.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | SQLite file under `backend/data/sa101.db` | Use Postgres by setting a SQLAlchemy URL |
| `CORS_ORIGINS` | Vite localhost origins on 5174 | Comma-separated browser origins |
| `JWT_SECRET` | `sa101-demo-local-only-not-for-production` | Demo-only local default |
| `JWT_EXPIRE_MINUTES` | `720` | Session lifetime |
| `EN101_BASE_URL` | empty | Optional EN-101 adapter |
| `QA101_BASE_URL` | empty | Optional QA-101 adapter |
| `QA102_BASE_URL` | empty | Optional QA-102 adapter |
| `PREPARED_BY` | `Sales Engineering` | PDF quote header |
| `SHOP_NAME` | `Acme Motion Systems` | PDF quote header |

Copy `.env.example` to `.env` if you want local overrides. Do not commit secrets.

## Pricing

For each quote line:

1. Resolve the canonical part and material rate × blank weight × quantity.
2. Take average historical conversion cost (or routing hours × Plant 04 burdened rate).
3. Compute scrap rate from historical jobs and NCR lots.
4. Add a risk buffer: 4% watch, 8% elevated, 12% high scrap/NCR. Titanium and Inconel keep at least an 8% process buffer.
5. Apply the customer-tier / part-family margin. Sales may raise or lower margin down to the tier floor.
6. Unit price = buffered unit cost × (1 + margin).

## API overview

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | public | Service counts and sibling adapter status |
| POST | `/api/auth/login` | public | Issue JWT |
| GET | `/api/auth/me` | user | Current user |
| GET | `/api/dashboard` | user | Desk KPIs |
| GET | `/api/catalog/parts` | user | Canonical catalog and aliases |
| GET | `/api/catalog/ncrs` | user | Seeded NCR/scrap history |
| GET | `/api/catalog/jobs` | user | Historical job costs |
| POST | `/api/rfqs/ingest` | sales | Upload RFQ email and optional BOM |
| GET | `/api/rfqs` | sales | List RFQs |
| POST | `/api/quotes/from-rfq/{id}` | sales | Price a draft quote |
| PATCH | `/api/quotes/{id}/margin` | sales | Adjust line margin |
| POST | `/api/quotes/{id}/approve` | manager | Approve quote |
| GET | `/api/quotes/{id}/pdf` | sales | Branded PDF export |
| POST | `/api/purchase-orders/ingest` | sales | Parse PO and 3-way match |
| GET | `/api/sales-orders` | sales | Mock ERP sales orders |
| GET | `/api/exceptions` | sales | Exception queue |

Interactive docs: [http://localhost:8010/docs](http://localhost:8010/docs)

## Testing

```bash
cd backend
source venv/bin/activate
pytest -q
```

Tests cover RFQ parse, scrap risk buffer, margin adjust, manager approval, PDF export, PO match → sales order, and PO mismatch → exception queue. They do not call sibling services.

## Limitations

- RFQ and PO parsers are deterministic heuristics plus JSON, not a commercial IDP model.
- Sibling adapters are optional and fail open; they do not write back to EN-101, QA-101, or QA-102.
- Alias maps are curated family links for the portfolio suite, not a full PLM crosswalk.
- Auth is a portfolio JWT demo with seeded users, not SSO.
- Mock ERP is a local sales-order table, not a live SAP/Epicor connector.
