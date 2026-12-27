# Supplier assurance and concentration

## Business question

Can a payroll supplier renew while its hosting provider is disrupted and its deletion obligations are unconfirmed?

## Walkthrough

Inspect Aster Ledger. Simulate a Cirrus outage and compare the 13 affected suppliers to the critical subset. Restore normal service. Try approving the renewal before confirming exit deletion, MFA and backup testing. Add a fictional attestation reference, reassess for a year and compare the new score to the original. Record the rationale before approval.

## Decision logic

The exercise date is 31 December 2026. Latest eligible evidence expires after 365 days. No, missing and unknown responses receive no credit. Standard, important and critical contribute 20/40/60, and public, internal and restricted data contribute 10/25/40. Deduct 15 per affirmative current safeguard and 5 per affirmative clause. Apply a zero floor then add 10 for lateness and 20 for disruption with a ceiling of 100. High starts at 60. Approval needs current evidence, current review, all three clauses, no active outage and a score under 60. Acceptance may waive review lateness or clauses but cannot waive missing evidence, high exposure or outage.

## Challenge the conclusion

Dependency share counts supplier records equally. A hosting relationship is a proxy for fourth-party exposure. A typed attestation simulates verification. The V2 register uses its own additive score.

## References

[NIST supply chain risk management](https://csrc.nist.gov/pubs/sp/800/161/r1/upd1/final)

References identify relevant subject matter. The policy thresholds, scoring weights, record associations and scenarios are original illustrations. They do not constitute framework equivalence or an assurance opinion.

## Reproduce

Run the [setup and tests](README.md). [Workspace implementation](workspace.tsx) · [Persistent register logic](domain.py) · [Scenario assertions](scenario_test.py) · [Example deliverable](case-report.pdf)
