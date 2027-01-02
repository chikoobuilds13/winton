# Winton

[MIT license](LICENSE) · [Contribute](CONTRIBUTING.md)

[![Dispatch checks](https://github.com/chikoobuilds13/winton/actions/workflows/verify.yml/badge.svg)](https://github.com/chikoobuilds13/winton/actions)

## Use with your own team

Try a batch quote with Node 24. No database, model service or npm installation required.

Copy [quotes.example.json](quotes.example.json) and replace the sample fleet and offers. T-27 should lead the first offer and every truck should have issues for the second. Quote files use cents for rate, tolls, other expenses, fuel per gallon and per-mile pay and overhead. MPG is in tenths, weight and capacity in pounds, distance in miles and availability in hours. Each offer is evaluated independently against the same fleet snapshot. Do not treat the output as a dispatch schedule or driving authorization. Pipe JSON through stdin or pass one file path. Use anonymous driver IDs.

```sh
git clone https://github.com/chikoobuilds13/winton.git
cd winton
node quote.js quotes.example.json
```

A local freight dispatch desk for a small carrier. A profitable load can still be a bad assignment. Winton screens out equipment, weight and scheduling conflicts before comparing estimated profit.

## Try a shift

Install Node.js 24. Clone this repository and run `node server.js`. Open http://127.0.0.1:8040 in your browser. No npm dependencies or cloud account. For a temporary preview open index.html directly in a modern browser. File mode resets on reload and skips server integrations.

1. Compare the Newark offer with the Dallas offer. The closer dry van on Newark lacks enough hours. Dallas has no eligible unit.
2. Assign T-27 to WT-1048. Enter BL-90 and fill the fictional pallet IDs. Try a wrong bill number at delivery before matching BL-90 and entering POD-90.
3. Issue the invoice. Try a short payment before entering the agreed amount and reference ACH-90. Export the load and print the invoice.
4. Use New load → Import → Example to test the text parser. Review all fields before saving. Install Poppler for server-side text PDFs up to 3 MB, first five pages only. No OCR.

## How decisions work

Amounts use integer cents. Loaded plus empty distance drives fuel, pay and overhead. MPG uses tenths. Fuel rounds once to cents. Profit subtracts those costs plus tolls and other expenses from the offer. Update empty miles and availability in Fleet for each lane. The time screen divides miles by 50 mph, rounds up and adds two service hours. This rough estimate does not validate routing, weather, traffic, legal driving limits or safe operations.

The Node service owns all mutations. A desk revision prevents lost updates across tabs. Reload after conflicts. Each request key and its resulting state commit together in SQLite. Repeat keys with different payloads fail. A truck and driver stay occupied until delivery. Holds block progress. Unique pallet IDs and counts, declared weight, bill number, delivery proof and amounts gate each step. The activity log records user inputs, not independently verified documents.

The default winton.sqlite contains fictional demo data. Start a separate empty workspace with `EMPTY=1 DB=carrier.sqlite node server.js` on macOS/Linux. Back up SQLite before use. Keep it on a trusted local machine. Single operator, loopback only, no identity system or encryption. The whole desk is a single versioned snapshot suitable for small pilots. No hosting or live carrier, payment or accounting connections.

## Optional integrations

- **Saltzer** – Start [Saltzer](https://github.com/chikoobuilds13/saltzer) on port 8765 with a matching shipment registered, initially clear. Supply its agent key as SALTZER_AGENT to Winton. Request a hold, decide in the separate reviewer desk, then check Saltzer in Winton. Repeat for release. No reviewer key belongs in Winton. Only hold and release requests use this integration. Keep Saltzer running and reconcile the two stores manually after interruptions or out-of-band edits. Without the key, holds and releases are local operator decisions.
- **AI handoff** – Set OLLAMA_MODEL to an installed local Ollama model and restart. The optional handoff summarizes a limited set of load facts through localhost port 11434. The model has no write access. Check its output before use.
- **EDI** – Paste a tilde-separated, asterisk-delimited 204 body with B2 shipment ID, S5 CL/CU and N4 cities, N1 BT customer and L3 gross weight. Complete missing terms manually. 990, 214 and 210 are illustrative transaction drafts with a placeholder carrier code. No partner envelopes, certification or transmission.

## Verification

Run `node --test test.js`. For browser checks install Python Playwright and Chromium, then run `python browser.py`. See Actions for desktop and mobile captures. Use only synthetic examples during evaluation.

## Why this product exists

A dispatcher has a narrow window to quote a job. A rate that looks good on the loaded leg can disappear into unpaid positioning miles, higher diesel and a dock queue. Start with the offer, change those assumptions and ask whether to negotiate or replan. See [research, assumptions and evaluation](RESEARCH.md).

With OLLAMA_MODEL set, New load → Import → Review with local AI sends the pasted text to local Ollama. The model proposes structured fields with quotes. The server rejects missing spans, repeats and malformed numbers. Confirm each value in context before use. Verbatim matching alone cannot guarantee semantic correctness. A model never assigns a driver or approves a hold.
