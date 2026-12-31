# Winton | What to decide before taking the load

**Who.** A small US carrier deciding whether to quote, reprice or seek a new appointment. The cost of a wrong yes is real. Once dispatched, a missed pickup can also cost the next booking.

## Evidence and scope

- [ATRI 2026 issues survey](https://truckingresearch.org/2026/10/fuel-prices-emerge-as-the-trucking-industrys-top-concern/) — drivers prioritized fuel, parking and compensation. Carriers prioritized litigation reform, fuel and driver shortage. Survey rankings measure concerns. Software cannot create parking or change liability law. Capture cost assumptions and preserve exceptions for review. Do not infer availability from price.
- [ATRI, July 2026](https://truckingresearch.org/2026/07/new-atri-report-details-accelerating-costs-and-low-profitability-despite-cuts/) — average 2025 cost reached $2.336 per mile and truckload margins were under 1%. Use unit-specific costs including empty travel. Industry averages are context only. Sample trip profit excludes costs outside the entered inputs.
- [OOIDA rate survey](https://www.ooida.com/wp-content/uploads/2025/01/2024-Freight-Rate-Survey-Final-Report.pdf) — knowing costs was associated with higher rates. Show the minimum quote for a chosen margin, without claiming causal savings.
- [ATRI detention research](https://truckingresearch.org/2024/09/new-research-documents-substantial-financial-and-safety-impacts-from-truck-driver-detention/) — fewer than half of detention invoices were paid in the study. Stress-test extra wait assuming zero recovery. A future claims workflow needs contract terms, check-in/out evidence and confirmed collections.
- [FMCSA fraud guidance](https://www.fmcsa.dot.gov/mission/help/broker-and-carrier-fraud-and-identity-theft) — verify broker identity independently. Matching a BOL cannot authenticate a counterparty. An operator can request a Saltzer hold. Registry integration and callback verification remain future work.

## Decision model

Scenario cost includes empty travel, labor, fuel, per-mile overhead, tolls, extras and incremental wait. Round cost to cents and round the minimum quote upward using cost divided by one minus the chosen margin. Schedule shortfall takes priority over a better price. The simulation never changes the tender. Manual availability and time estimates are planning inputs only.

At delivery record additional minutes beyond planned stops. Unknown is distinct from zero. For each open offer, retrieve at most 12 completed trips matching destination text and equipment. Distance is absolute pallet difference / 10 + absolute weight difference / 20,000 + 1 for a different customer. Reject distances above 2. With fewer than five matches abstain, otherwise show the empirical median and 90th percentile and the contributing references. The latter may be the maximum in small samples. No calibrated guarantee. The weights are initial assumptions. City names can hide facility-specific queues.

## How to prove value in a pilot

1. With permission, label tender fields, ambiguous examples and changed terms. Split by broker template. Compare regex, local structured extraction and operator edits. Measure field precision, coverage, false rate acceptance and time to verified offer. Test unsupported numbers and conflicting instructions.
2. Replay loads in offer order using only deliveries recorded before each offer. Compare delay forecasts against a lane median, report absolute error, upper-quantile coverage and abstention by lane. Track drift as facilities change.
3. Shadow dispatch without executing. Compare forecast and realized contribution after costs, missed appointments, recorded wait, accepted counteroffers and dispatcher overrides. Separate rate gains from mix changes. Track false holds as well as prevented mistakes.
4. Before live operations integrate verified routing, parking and driver logs, identity, durable approval synchronization and monitoring. Keep legal, safety and payment decisions with qualified operators.

No field outcome, trained-model accuracy or revenue improvement is claimed.
