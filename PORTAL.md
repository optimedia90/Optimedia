# Customer portal

Deploy the frontend and Express server from the same optimedia-admin-dashboard commit. The current om_workspace schema is sufficient. Keep the existing database and back it up as usual. No new dependencies.

* Admin → Projects → Open. Set progress from 0 to 99. Planned resets it to 0 and Complete sets 100. For milestones use one date and title per line, for example `2027-01-15 Design review`. Prefix a finished step with `[x] `. Notes stay private. The dashboard sorts steps by date.
* Files accepts up to 20 PDF, JPEG or PNG files per project, up to 1 MiB each. Files are stored as base64 in private database rows. Allow at least 1.4 MiB JSON requests and a 2 MiB or larger DB packet. Signature checks are not malware scanning. Only download files from trusted sources. To change ownership, create a separate project if existing files must be retained. Removing a file is permanent.
* Customers open tickets in Support. Staff can reply and close or reopen a thread with a reply. Refresh to retrieve changes. Threads have a 100-message limit.
* Payments lists invoices currently marked Paid. The timestamp is when staff marked the invoice paid. No bank reconciliation, gateway, split payments or historical payment dates inferred. Editing the invoice changes the displayed record.
* Invoices → Open → Download PDF uses the saved version. The existing print option remains available.
* Set PORTAL_NOTIFICATIONS=true in Hostinger and restart only when ready to send real transactional mail. Requires existing SMTP and ADMIN_EMAIL. Project and invoice changes notify the customer, uploads and ticket messages notify the other side. Delivery is best effort, without retries. Test with a controlled address. Private notes and attachments are excluded from email.
* Run npm test, then verify with a test customer and administrator on the target host before inviting customers.

Portal notifications include an HTML version and a plain text fallback. Buttons open the relevant section after sign-in. Set SITE_URL to your HTTPS origin when moving off the temporary domain. Only the bundled brand logo is embedded.
