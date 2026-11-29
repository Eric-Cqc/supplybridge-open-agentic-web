# Open Agentic Web Challenge — submission readiness checklist

Checked against the Devpost official rules on 2026-11-29.

| Requirement | Current state | What remains |
|---|---|---|
| Entrant eligibility | Not determined | Confirm age of majority at entry, eligible residence/jurisdiction, no judge/reporting-line conflict, no prohibited sponsor/partner affiliation or other apparent conflict. |
| Registration | Not performed | Entrant must register on Devpost and complete submission fields. |
| Original ownership | Candidate includes project code and official Apache-2.0 reference/runtime | Entrant must confirm ownership of all new code and applicable rights to third-party assets/data. Preserve upstream licenses and notices. |
| Significantly updated during submission period | Current package has new integration and tests | If any pre-existing version predates Nov 11, document the specific post-opening changes and dates. |
| Working public open agentic website | Not ready | Deploy publicly accessible HTTPS site(s), and provide a working URL free of charge to judges through Jan 18, 2027. |
| Public conforming JSON network | Generated locally. All ten visible manifest and network links on five sites returned matching JSON in Chromium over loopback HTTPS. | Rebuild with official builder after replacing loopback peer URLs; test public artifacts from an unrelated origin. |
| Browser runtime | Chrome loopback tests: actual DeepSeek and two supplier consent paths. Separate loopback HTTPS tests used scripted inference. | Verify the intended model route and failure states on the public judge deployment. |
| User/model configuration | Optional BYOK configuration interface integrated | The competition rules make this interface optional. A key is not required to load the site; test a real inference request only when a valid test key is intentionally supplied. |
| Interaction with website / peers | Local read action tested with scripted inference. Northstar and Meridian ran in local Chrome. Verity and RouteCraft were checked for HTTPS asset loading. | Verify the exact interactions advertised to judges. All peer organizations and business fixtures are fictional. |
| Text description | English draft present | Replace local-prototype language only after public testing; keep limitations accurate. |
| Demonstration video | Script and a local silent review clip exist | Prepare a public YouTube video under two minutes that includes running browser footage and entrant explanation. Check rights to third-party material. |
| Screenshots | Local test screenshots are available | Select submission screenshots from the build judges will access. |
| English materials | Drafts are English | Ensure all submitted text, testing instructions and video are English or accompanied by English translations. |
| Otari-specific information | Not used/claimed | If the entrant uses Mozilla Otari, provide account email and 1–2 sentences on an actual issue and improvement. Do not invent usage or feedback. |
| Submission | Not submitted | Complete all required Devpost fields before Jan 11, 2027 08:00 Pacific. |

## Official schedule

- Submission period: Nov 11, 2026 8:00 pm Pacific to Jan 11, 2027 8:00 am Pacific.
- Judging: Jan 11, 2027 10:00 am Pacific to Jan 18, 2027 5:00 pm Pacific.
- Winners announced around Jan 19, 2027 8:00 am Pacific.

## Eligibility caveat

The rules exclude residents/organizations in specified prohibited or comprehensively sanctioned jurisdictions, people connected to judges in specified ways, promotion-entity personnel and affiliates, and entrants with conflicts of interest. The package cannot determine an individual's legal residence, employment/affiliation, household, judge relationship or authority to represent a team. The entrant must answer those questions accurately before entry.

## Judging strategy

Stage One is pass/fail for conformance. Only after passing does the project receive equal-weight evaluation on Technological Implementation, Design, Potential Impact and Quality of the Idea. The first engineering priority is therefore real browser conformance and honest public availability, not adding more simulated features.

The official requirements make interaction with other agentic sites optional. SupplyBridge specifically proposes cross-site coordination, so its demonstration should substantiate that claim. [Official rules](https://cognizant-agenticweb.devpost.com/rules) · [Evidence scope](EVIDENCE-SCOPE-20261129.md)
