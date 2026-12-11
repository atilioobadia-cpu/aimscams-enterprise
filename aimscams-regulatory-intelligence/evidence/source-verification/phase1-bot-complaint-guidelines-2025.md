# BOT Guidelines for Handling Financial Consumer Complaints, 2025

**Checked:** 4 December 2026 (Africa/Nairobi)  
**Primary source:** [Bank of Tanzania Guidelines for Handling Financial Consumer Complaints, 2025](https://www.bot.go.tz/Publications/Acts,%20Regulations,%20Circulars,%20Guidelines/Guidelines/en/2025111212295368.pdf).  
**Official listing:** BOT Regulations and Guidelines index, published 12 November 2025.  
**Authority stated in instrument:** Issued under regulation 50 of the Bank of Tanzania (Financial Consumer Protection) Regulations, 2019.

## Verified requirements relevant to the product

| Clauses | Verified rule | System evidence/control | Scope boundary |
|---|---|---|---|
| 3, 5 | Guidelines apply to providers and consumers as defined in the BOT Financial Consumer Protection Regulations. | Keep institution type, licence, supervisory authority and any BOT-prescribed exception in the compliance profile. | Read with GN 298/2025 replacement of the principal regulation's application clause and GN 675 reg.81. Confirm the target SACCOS's supervision basis and any exception with BOT/TCDC. |
| 8–9 | Providers must inform consumers of complaint rights and process; display the redress mechanism conspicuously at the principal office, branches and agencies. The notice includes complaint channels, provider contacts, statutory resolution/acknowledgement timelines, internal escalation and BOT appeal procedure/contact details. For a digital provider it is also displayed on its business premises and digital channels, in Kiswahili and English, and supplied free on request. | Version the complaint notice, languages, channel, contacts, SLA/escalation and BOT appeal details; record branch and digital publication evidence. | Confirm whether this target is treated as a digital provider and how the requirements apply to each outlet type. |
| 10–13 | At least three suitable, secure and convenient submission channels are required. Assist consumers with disabilities or language needs. Complaint handling is free; telephone channels are toll-free and calls are recorded/stored. The provider remains responsible for agent complaints and records. | Configure at least three channels, accessibility/language support, no-fee behavior, toll-free routing and call-record metadata; associate agent cases with the provider case register. | Telecommunications/call-record retention implementation must also follow applicable privacy and communications law. Do not store more personal data than necessary. |
| 17–19 | Complaints must be traceable with a unique registration number provided to the complainant. Register the First Schedule data. Acknowledge receipt immediately and communicate the possible resolution timeline. | Generate and deliver a case number at intake; record received and acknowledgment timestamps, channel, required intake data, initial SLA and delivery status. | Exact retention and form fields should be checked against the complete schedules and applicable PDPC rules before production. |
| 20–22 | Investigate competently, promptly and impartially; an investigator must not be directly involved in the matter. Communicate progress, give a written final decision with reasons/redress and further steps, and tell an unsatisfied complainant how to escalate to BOT. If resolution will be late, notify the complainant before expiry with reasons and measures; the extension cannot exceed half of the base period specified by clause 20(1). | Separate case ownership from transaction-maker/checker, retain investigation and update history, send written determinations and escalation instructions, and calculate any extension against an approved base SLA. | The base deadline depends on the statutory category. The First Schedule's 14-day row is labelled Banking products / credit facilities; applicability to Tier 3 SACCOS remains open under LQ-011. Do not hard-code it until confirmed. |
| 23 | For multi-provider cases, the primary provider analyses and escalates within three working days; secondary providers supply requested material within three working days; the complaint is passed for resolution within five working days. | Model provider-to-provider assignment, outgoing request, response due dates, evidence and consolidated case status. | Confirm the precise clock start and any interaction with the base statutory resolution deadline in the consolidated instrument. |
| 24 | Keep complaint records for at least five years from receipt, including reference number, complaint nature, correspondence, resolution/redress and supporting evidence; records must be accessible for the Bank. | Apply a retention rule of no less than five years, searchable export and immutable case/audit history. | Apply any longer retention imposed by another law or institution schedule. |
| 26–27 | On a Bank-notified complaint, the provider must submit its response within ten days from receipt of the Bank's notice using the prescribed form; failure may allow ex-parte determination and sanctions. | Track regulator notice date, response deadline, required form, evidence package and submission receipt. | Confirm later Bank notices, submission channels and any amendments before implementing a regulatory-calendar rule. |

## Implementation boundary

These requirements are sufficiently specific to define a complaint case-management capability, but do not determine AIMSCams' legal applicability profile, the First Schedule complaint category for a Tier 3 SACCOS loan, or a target-specific SLA. Build those as governed, versioned parameters; do not derive them from a generic “14 days” default. GN 675 regulation 77 separately requires the SACCOS complaint process and resolution/feedback timeframe. This note is not legal advice and does not approve a production design.

## Cross-references

- [Source register](../../source-register.md), `SRC-BOT-FIN-CONSUMER-2025`.
- [Regulatory framework](../../01_REGULATORY_FRAMEWORK.md), `REG-047` and `REG-051`.
- [UI and workflow specification](../../06_UI_AND_WORKFLOW_SPECIFICATION.md), complaint workflow row and `LQ-011`.
- [Legal confirmation register](../../08_LEGAL_CONFIRMATION_REGISTER.md), `LQ-011`.

No application, database, test, account, or live configuration was changed in this source review.
