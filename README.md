# PAID TO SPEAK | Final handover

Extract the complete ZIP and open **public/index.html** in a browser. Choose the free assessment, answer ten questions, view the immediate result and continue to the full profile. Local preview requires no installation, login or network connection. Contact submission and email are disabled by default.

## Application and ownership

- public/ contains the participant site, its content and local images. The proposed campaign is PTS-20261226. Management confirmation is pending.
- api/profile.mjs and vercel.json provide the same-origin Vercel gateway and static output settings.
- integration/ contains the three Apps Script files and [Eugene’s activation guide](integration/ACTIVATION.md), including the 29-field mapping, ownership, consent, verification and recovery steps. Replace the installed Shared.gs as directed before live verification.
- review-demo/ is a separate historical staff demonstration for synthetic data. Publish only public/ as static content.
- [Asset sources and permissions](docs/assets.md) and [review screenshots](output/final-uat/) accompany this build.

## Regression evidence and repeat instructions

Run from the extracted package root. Node is required only for tests. Use synthetic data.

| Check | Repeat | Phase 7B evidence |
|---|---|---|
| Question and campaign copy | python tests/check_copy.py "path to original brief.docx" | All 10 questions, 40 options and campaign copy matched the source |
| Scoring | node tests/scoring.cjs | 1,048,576 answer combinations |
| Sheet and email behaviour | node tests/operations.cjs | Mock row insert, retry, staff-field preservation, consent, campaign, email previews and quota/recovery paths |
| Gateway | node tests/gateway.mjs | Disabled defaults, required configuration, origin, forwarding and upstream failure |
| Participant journey | node tests/participant-live.cjs | Chrome at 390 and 1440 CSS pixels, local images, immediate result, all four offline full profiles and Q7 tips, disabled contact, intercepted synthetic submission and retry |

The browser suite needs Playwright available to Node, installed Chrome and the included output/final-uat directory. It refreshes that folder's screenshots. The original Word brief is separately held by management. The staff dashboard is isolated from the participant site.

Physical-device UAT, live Google writes, inbox delivery, production traffic controls and deployment remain pending. No production account, endpoint or credentials are supplied. Development and packaging incurred RM0.
