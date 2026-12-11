# Cooperative Societies Act amendment verification

**Verified:** 4 December 2026
**Jurisdiction:** Mainland Tanzania
**Status:** Act and amending text directly inspected; consolidated text and subsidiary instruments remain open.

## Sources

- [Written Laws (Miscellaneous Amendments) Act, 2025, Act No. 1, Government Printer Gazette supplement](https://www.osg.go.tz/uploads/documents/en-1743136963-1%20-%20THE%20WRITTEN%20LAWS%20%28MISCELLANEOUS%20AMENDMENTS%29%20ACT%2C%202025%20CHAPA%20DOM.pdf): assented 4 March 2025; Gazette dated 14 March 2025. Part III amends Chapter 211; the amended provisions were inspected directly.
- [OAG MIS metadata for Act No. 1 of 2025](https://oagmis.oag.go.tz/portal/acts/323): enactment date 29 January 2025, publication and commencement dates both shown as 14 March 2025. The Gazette shows presidential assent on 4 March 2025; retain both published metadata dates rather than infer a single “enactment” date.
- [OAG Chapter 211 revised PDF](https://oagmis.oag.go.tz/portal/acts/revised/315/download): PDF labels itself “Cap. 211 R.E. 2023” and lists Acts No. 6 of 2013 and No. 10 of 2018. The corresponding OAG metadata page shows later publication/proclamation dates (25/23 April 2025) but leaves the “Amending Legislation” field blank. Its text for sections 19 and 20 does not contain the March 2025 amendments.
- [TCDC consolidated Act listing](https://www.ushirika.go.tz/index.php/resources/view/sheria-ya-vyama-vya-ushirika-sura-ya-211-pamoja-na-marekebisho-yake-ya-mwaka-2025): TCDC posted “Sheria ya Vyama vya Ushirika Sura ya 211 pamoja na marekebisho yake ya Mwaka 2025” on 22 May 2025. The linked PDF endpoint was not readable by the browser tool, so its contents were not independently checked.

## Confirmed changes from Act No. 1 of 2025

1. **Section 12(2):** updates Registrar / Deputy Registrar assignment wording.
2. **Section 19:** sets a three-tier structure (primary, secondary, federation); specifies financial-related secondary society membership for a primary savings-and-credit society that affiliates; requires primary membership at secondary or federation level and secondary membership in a federation.
3. **Section 20(1):** minimum formation numbers for primary societies: agricultural 20, SACCOS 20, specialised-skills 5, other 10.
4. **Section 24A:** adds objects for secondary societies constituted of SACCOS, including representation, consultancy, financial aid/cooperative education, economic-plan guidance, and support for smooth financial operations.
5. **Section 31:** replaces “sixty” with “fourteen” for the stated registration consideration period, and requires the written refusal notification within seven days from refusal.
6. **Section 55:** changes cooperative-bank audit appointment wording and adds Registrar preliminary action for approved audit findings with qualified, adverse, or disclaimer opinion, subject to the stated exceptions.
7. **Sections 72–75, 81, 141:** differentiates banks from other registered societies for member lending, non-member borrowing, investments, regulatory supervision, and charge registration; investment conduct is to be provided in regulations.

## Product implications and limits

- Treat affiliation level and federation membership as cooperative-entity governance data; do not misapply them as individual-client fields.
- The 20-person SACCOS minimum is a formation threshold for a primary society, not a universal current-member count constraint during routine onboarding.
- Model registration milestones and refusal notices with configurable statutory deadlines, but verify the consolidated Act and exact underlying section 31 wording before implementation.
- Audit findings and remedial actions need an auditable record; bank-specific external-auditor approval is not a generic SACCOS control.
- Do not expose bank exemptions as permissions for a non-bank SACCOS. Investment controls still need the current regulations.
- These amendments do not define product interest calculations, COA codes, journal mappings, loan repayment allocation, return schemas, or a universal reporting calendar.

## Remaining verification

- Retrieve and text-check TCDC’s consolidated Swahili Cap. 211 copy.
- Inspect current Cooperative Societies Regulations, including the investment provisions required by amended section 74(4), amendments, and Registrar circulars.
- Check the complete current Chapter 211 for provisions relevant to formation, member eligibility, shares, audit, returns, reserves, dividends, charges, and governance.
- Keep Mainland and Zanzibar legal requirements separate.

## Related subsidiary-rule overlap discovered

- TCDC's [Cooperative Societies Regulations 2015, GN 272](https://www.ushirika.go.tz/uploads/publications/cooperative-societies-regulations-2015-lt7msk1lva.pdf) regulation 2 applies to cooperative societies under Cap. 211 **except cooperative financial institutions**, unless otherwise specifically provided in their own regulations. TCDC's [10 December 2024 notice](https://www.ushirika.go.tz/resources/view/tangazo-maoni-ya-maboresho-ya-kanuni-za-vyama-vya-ushirika-za-mwaka-2015) invites comments on proposed amendments; it is consultation evidence only, not proof of promulgation.
- The 2014 Savings and Credit Cooperative Societies Regulations, GN 496, were made under the Cooperative Societies Act. The Gazette text hosted by TanzLII states in regulation 2 that they apply to all SACCOS registered under that Act. Regulations 84-88 set SACCOS investment controls, including annual policy review and Commission approval, eligible destinations, maturity/concentration restrictions, an investment subsidiary ledger, and quarterly reporting.
- Mainland Tier 3 GN 675 (2019) applies to Tier 3 and separately regulates investment policy and requirements (regs.49-50), assigning policy approval to the Bank or Delegated Authority and describing permitted investments/limits. GN 496 names the Commission. Whether that differs operationally depends on the operative delegation to TCDC; the eligibility wording also differs. The GN 675 text search found no express GN 496 repeal clause; that search is not sufficient to settle implied repeal, hierarchy, or how provisions coexist.
- **Unresolved:** Obtain a written determination on which GN 496 rules remain operative for a Tier 3 SACCOS and whether the older investment restrictions/approvals supplement or are displaced by GN 675 and the 2025 Cap. 211 amendments. This is captured in LQ-031. Do not implement investment controls by choosing one instrument based on assumption.
