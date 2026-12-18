# Production activation and ownership

## Prepared by Marissa

Management reports that the spreadsheet **Paid To Speak - Speaker Profiles Lead Capture**, tab **Leads**, has all 29 headers. The project **PAID TO SPEAK - Lead Capture & Profile Email** contains Code.gs, Shared.gs and email.gs. Script properties TAB_NAME and COLUMN_MAP are set. The Google Cloud project is Default. Execution, authorisation, secrets and deployment are pending. Marissa only needs to facilitate organisational access or ownership transfer if required.

## Before the controlled test, Eugene

1. Sign in to the approved organisational Google account. Confirm ongoing organisational control of the sheet, script and deployment, write access to Leads, and permission to send as the approved sender. Arrange transfer with the Workspace administrator if necessary. The organisation must be able to operate after Marissa's individual account is removed.
2. Confirm PTS-20261226 with management. In the prepared Apps Script project select **Shared.gs**, replace its entire contents with the supplied **integration/Shared.gs**, and save. This updates the campaign allowlist. The installed version would silently store the December campaign as direct. Keep Code.gs, email.gs, TAB_NAME, COLUMN_MAP and the Default Cloud project as prepared. Compare all 29 mapped headers against row 1 and confirm the spreadsheet ID in Code.gs points to the prepared sheet. For a different campaign, align public/js/campaign-config.js and its corresponding block in Shared.gs and repeat the attribution tests.
3. Agree privacy notice, version, lawful access, access removal, retention/deletion, sender and test recipients with management. Confirm image rights, sender quota, commercial hosting terms and budget. Record named operational owners for sheet backups, monitoring and recovery.
4. After approval, create a strong random PROFILE_SECRET (at least 32 characters). Set it in Script properties and the matching server environment only. Authorise spreadsheet and email permissions as the organisational account. Deploy Apps Script as a web app executing as that account. Select an access level allowing the server gateway to call it without interactive login, subject to Workspace policy. Keep the spreadsheet restricted. Use a new deployment version after script changes.
5. In a private organisational GitHub repository use the package root. Connect the approved Vercel project, Other preset, project root as root directory, public as output, no build step. Keep api/profile.mjs at repository root under api. Set APPS_SCRIPT_URL to the approved /exec endpoint, PROFILE_SECRET, PRIVACY_NOTICE and NOTICE_VERSION server-side. Keep PROFILE_ENABLED unset. Configure request rate limits on /api/profile, approved hosts/origins, restricted preview access, minimal logging, and environment-specific secrets. Check direct public access cannot reach review-demo or integration files.
6. Under separate test authorisation, enable PROFILE_ENABLED=yes only in protected staging with a controlled recipient and isolated data. Use a separate script deployment and secret for staging. Code.gs pins the spreadsheet ID, so point the staging copy at the authorised test sheet if using a copy. Verify header placement, PTS-20261226 / qr attribution, duplicate protection, marketing consent, sender and inbox delivery, interest updates and preservation of manual staff fields. Record results and disable staging capture after the test.
7. Obtain final UAT and management sign-off. Confirm the hosted URL before generating the QR link with event=PTS-20261226&source=qr. Test that link on real devices. Enable production capture only on explicit authorisation, in the approved production environment. Roll back capture by unsetting PROFILE_ENABLED and applying the updated server environment. Verify the contact form is disabled and offline profiles still open.

## Existing 29-field mapping

| Keys | Stored value |
| --- | --- |
| id, submitted, fingerprint | Client-generated attempt UUID, server UTC time, digest used to verify identical retries |
| name, mobile, email, occupation | Validated contact fields |
| background, experience, challenge, motivation | Q1, Q6, Q7 and Q8 letter and original choice text |
| primary, secondary, scoreA, scoreB, scoreC, scoreD | Server-computed types and scores. Secondary stays blank on a unanimous score |
| marketing, consentAt, notice | Explicit optional choice, UTC submission time and notice version |
| event, source | Allowlisted event and source codes. The participant app defaults to PTS-20261226 and direct. The adapter records direct for unknown incoming codes |
| registration, suggestedPriority, priority | Pending or Interest, calculated suggestion, effective priority initially linked by formula. Staff may replace that formula to override |
| attendance, followup, enrolment | Staff-maintained statuses initialised only on insertion |
| emailStatus | pending, sending, submitted or review |

## Delivery and recovery

The requested profile email uses the same personality content and Q7 practice step as the screen. Its plain-text and HTML bodies omit the secondary type. Mail delivery is independent of marketing consent. Script locking serialises retries. An identical attempt ID and payload reuses its row. An altered payload under the same ID fails. Starting over or reopening the browser can create a distinct attempt. Sales should confirm the policy for repeat prospects.

MailApp accepting the message sets **submitted**. Inbox delivery requires separate verification. Exhausted quota leaves **pending**. The owner can run `retryPendingProfiles` after quota resets to process up to ten pending rows. A crash or ambiguous send is marked **sending** or **review**. Reconcile it against sender records before manually returning it to pending, since automatic replay could send twice. Leads and on-screen profiles remain available independently.

Google lists 100 email recipients per day for consumer accounts and 1,500 per day for Workspace accounts, subject to change and additional limits. Confirm the actual sender’s remaining quota and expected volume. [Google quotas](https://developers.google.com/apps-script/guides/services/quotas) · [MailApp](https://developers.google.com/apps-script/reference/mail/mail-app) · [Apps Script execution identity](https://developers.google.com/apps-script/guides/web)

The operational flow stores attribution with submitted leads. Anonymous visit/start counters, CSV, attendance editing and attendance/enrolment reports can be exercised in the isolated demo. Use restricted Sheets access for staff operations, with backups, recovery checks and role-based protections for sensitive columns.
