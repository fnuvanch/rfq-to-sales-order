# SA-101 sample pack

Upload these files in the RFQ and PO screens. PO unit prices are generated from the seeded pricing engine so a matching PO converts to a sales order after quote `Q-2026-0001` is approved.

| File | Use |
| --- | --- |
| `rfq_northstar_aero.txt` | RFQ email with 402-B and 718-A |
| `rfq_helios_marine.eml` | RFQ email with VLV-309 and SFT-2190 |
| `rfq_apex_motion.txt` | RFQ email using QA-101 alias MFD-5520 |
| `bom_northstar.csv` | BOM for the Northstar RFQ |
| `bom_helios.csv` | BOM using QA-102 alias PN-2190-ST |
| `bom_apex_motion.xlsx` | Excel BOM with HSG-5520, IMP-8840, and QA-102 alias PN-7310-TI |
| `po_northstar_match.json` | Matching PO for the approved Northstar quote |
| `po_northstar_match.pdf` | Same matching PO as a PDF |
| `po_northstar_mismatch.json` | Price mismatch that routes to the exception queue |
