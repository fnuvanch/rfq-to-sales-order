# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Inferred from README and demo roles, not from a live interview:

- Primary: a sales representative at Acme Motion Systems who ingests a customer RFQ email and BOM, reviews priced lines, and matches a purchase order.
- Secondary: a sales manager who approves a draft quote before PO match.

Both users work a local portfolio desk, often in one sitting, on a laptop or a phone.

## Product Purpose

SA-101 turns a manufacturing RFQ into a priced quote, a branded PDF, a 3-way PO match, and a mock ERP sales order. Success is a reviewer completing ingest, price, approve, and convert without leaving the desk, with scrap and NCR history visible on the quote.

## Positioning

The desk prices from historical jobs, material rates, margin floors, and sibling NCR narratives (EN-101, QA-101, QA-102 aliases). A neighboring quote tool that ignores scrap history and PO three-way match would not cover this job.

## Operating Context

Forward Deployed Engineering portfolio piece. Commercial close of the suite: EN-101 knowledge, QA-101 inspection plans, QA-102 quality/NCR, SA-101 quote-to-order.

Workflow: sign in, ingest RFQ, draft quote, adjust margin, manager approve, export PDF, upload PO, match or send to exceptions, write sales order.

Demo files live in `samples/`. Sibling HTTP adapters fail open to local seed.

## Capabilities and Constraints

Confirmed:

- Roles: `sales` / `sales-demo` (sales rep), `manager` / `manager-demo` (sales manager).
- Routes: `/login`, `/`, `/rfqs`, `/quotes`, `/quotes/:id`, `/orders`, `/exceptions`, `/catalog`.
- Only a sales manager can approve a draft.
- Matching PO writes a sales order. Mismatch writes an exception.
- Canonical catalog with alias maps.

Inferred / open:

- Exception close is a desk action so a reviewed mismatch can leave the open queue. No ERP write-back is implied.
- PDF preview is for review before download. No e-sign.

## Brand Commitments

Name: Acme Motion Systems. Module: SA-101 Quote to order. Voice is operational shop language. Demo passwords are local only.

## Evidence on Hand

- `README.md` walkthrough and suite interconnection table
- Seeded catalog, jobs, rates, margins, NCRs
- Sample RFQs, BOMs, matching and mismatch POs
- No customer testimonials or production ERP

## Product Principles

1. Price from recorded history and scrap, not from a blank margin guess.
2. Keep a human on approve and on PO mismatch.
3. Show the source of a risk buffer on the quote line.
4. Keep every queue reachable on a phone without losing columns.
5. Fail open to local seed when sibling modules are offline.

## Accessibility & Inclusion

Keyboard focus, skip link, and labeled controls are required. No additional standard was confirmed.
