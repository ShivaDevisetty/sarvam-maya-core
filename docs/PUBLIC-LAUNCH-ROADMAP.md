# Public launch roadmap

What a public or paid Sarvix would need. Nothing here is authorized or scheduled, and nothing here is work in progress: that is `docs/pending.md`, the only active backlog. What the product permanently leaves out (bank connections, generative AI, moving money) is in `docs/prd.md` and has no entry here.

### R-01 Membership and subscriptions

- **Now:** Everyone is Free; Membership informs only.
- **Planned:** Free and Plus plans, with upgrade, downgrade, renewal and cancellation.
- **Starts when:** the owner decides what Plus contains and its price
- **Needs and costs:** R-02 to R-05; legal pages (R-10); likely Vercel Pro, since Hobby is for non-commercial use.
- **Security and privacy:** Entitlements decided on the server, never in a client.
- **Done when:** a test account can move between plans and lose access at expiry
- **Authorized:** No.

### R-02 Web billing (Stripe or another)

- **Now:** None.
- **Planned:** Hosted checkout, a customer portal and signed webhooks.
- **Starts when:** R-01 is approved
- **Needs and costs:** A provider account; a share of each payment.
- **Security and privacy:** No card data touches the app; webhooks verified and processed once.
- **Done when:** test-mode purchase, refund and failed renewal all end in the right plan
- **Authorized:** No.

### R-03 Entitlement management (RevenueCat or another)

- **Now:** None.
- **Planned:** One entitlement per account across web, iPhone and Android.
- **Starts when:** R-04 or R-05 is approved
- **Needs and costs:** A service and its SDK; free below a revenue threshold.
- **Security and privacy:** The provider gets an opaque id, no name or email.
- **Done when:** a purchase on one platform shows on the others
- **Authorized:** No.

### R-04 Apple In-App Purchase

- **Now:** No native iPhone app; the iPhone path is the installed web app.
- **Planned:** StoreKit purchases and Restore Purchases.
- **Starts when:** a native iPhone app is approved (R-17)
- **Needs and costs:** Apple Developer Program, a Mac, Apple's share.
- **Security and privacy:** Receipts checked on the server.
- **Done when:** sandbox purchase, restore and refund work
- **Authorized:** No.

### R-05 Google Play Billing

- **Now:** The APK is installed by hand.
- **Planned:** Play purchases and restore.
- **Starts when:** the app is on Google Play (R-16)
- **Needs and costs:** A Play developer account, Google's share.
- **Security and privacy:** Purchase tokens checked on the server.
- **Done when:** test-track purchase, restore and refund work
- **Authorized:** No.

### R-06 Public registration

- **Now:** Invite only, 15 accounts.
- **Planned:** Sign-up with a confirmed email.
- **Starts when:** the owner opens the app to the public
- **Needs and costs:** An email service; R-08, R-10, R-11, R-14.
- **Security and privacy:** Rate limits, email confirmation, no account enumeration.
- **Done when:** a stranger can sign up, and can't find out who else has
- **Authorized:** No.

### R-07 Account lifecycle

- **Now:** The admin makes, resets, deactivates and deletes accounts.
- **Planned:** Each person manages their own account: email, sessions, two-step sign-in, passkeys.
- **Starts when:** R-06
- **Needs and costs:** Email; schema for sessions and second factors. `users.twoFactorOn` is an unused column, not a feature.
- **Security and privacy:** Every change asks for the password; alerts on sign-in changes.
- **Done when:** each change works without the admin and is logged
- **Authorized:** No.

### R-08 Account deletion and privacy rights

- **Now:** The admin deletes a member; each module exports its own data.
- **Planned:** Download everything and delete your account yourself, with a stated retention.
- **Starts when:** R-06
- **Needs and costs:** Legal advice for the places it's offered.
- **Security and privacy:** Deletion reaches backups on a stated date; Drive files stay the person's.
- **Done when:** a deleted account leaves nothing but what the law requires
- **Authorized:** No.

### R-09 Public support

- **Now:** Support tickets inside the app.
- **Planned:** A public support address and status page.
- **Starts when:** R-06
- **Needs and costs:** An address and someone answering it.
- **Security and privacy:** No records asked for by email.
- **Done when:** a signed-out person can reach support
- **Authorized:** No.

### R-10 Public legal pages

- **Now:** Credits and licences only.
- **Planned:** Terms, privacy policy, cookies and refund terms.
- **Starts when:** R-01 or R-06
- **Needs and costs:** A lawyer. Nothing here is drafted by us.
- **Security and privacy:** The policy matches what the app does.
- **Done when:** published, dated and linked from sign-up
- **Authorized:** No.

### R-11 Multi-tenant scaling

- **Now:** Every row is scoped to its owner in code.
- **Planned:** The same guarantee enforced in the database too.
- **Starts when:** more than about 50 accounts
- **Needs and costs:** Row-level security; a review of every query.
- **Security and privacy:** A missed filter can't show another account's row.
- **Done when:** the cross-account tests pass with the filters removed
- **Authorized:** No.

### R-12 Database and storage scaling

- **Now:** Neon free, each person's own Drive.
- **Planned:** A paid database, bounded lists (P2-1), storage that isn't a personal Drive.
- **Starts when:** compute or storage nears the free limit
- **Needs and costs:** Paid Neon; object storage.
- **Security and privacy:** Encryption and backups carry over.
- **Done when:** a load test at ten times today's records stays inside the limits
- **Authorized:** No.

### R-13 Public-scale monitoring

- **Now:** An error log, a six-hourly check and daily cron health.
- **Planned:** Uptime, latency and error alerts with someone on call.
- **Starts when:** R-06
- **Needs and costs:** A monitoring service.
- **Security and privacy:** No personal data in logs.
- **Done when:** a broken release alerts within minutes
- **Authorized:** No.

### R-14 Abuse prevention

- **Now:** Rate limits on sign-in, recovery, search and logos; 15 accounts.
- **Planned:** Limits on sign-up, uploads and support; bot checks.
- **Starts when:** R-06
- **Needs and costs:** Possibly a challenge service.
- **Security and privacy:** Checks that don't track people.
- **Done when:** scripted sign-ups and uploads are stopped, people aren't
- **Authorized:** No.

### R-15 Independent security testing

- **Now:** Own audits and the OWASP compliance scan.
- **Planned:** An outside penetration test, and a way to report a flaw.
- **Starts when:** before R-06
- **Needs and costs:** A paid test.
- **Security and privacy:** Test on a copy with made-up data.
- **Done when:** every high or critical finding is fixed and retested
- **Authorized:** No.

### R-16 Backup, disaster recovery and stores

- **Now:** Daily encrypted backups, a monthly restore test, a hand-installed APK (`docs/store-submission-checklist.md`).
- **Planned:** A full recovery drill with a stated time; App Store and Google Play listings.
- **Starts when:** R-06; P1-6 and P2-5 first
- **Needs and costs:** Store accounts; a release signing key.
- **Security and privacy:** Keys held by the owner, never in git.
- **Done when:** a drill meets its time; both stores accept a build
- **Authorized:** No.

### R-17 Native mobile

- **Now:** Flutter companion app on Android; the installed web app on iPhone.
- **Planned:** Widgets, App Shortcuts, Back Tap, fixed Siri actions, a native iPhone app.
- **Starts when:** the owner approves a native iPhone app
- **Needs and costs:** Apple Developer Program, a Mac, native code per platform.
- **Security and privacy:** Widgets show nothing on a locked phone unless chosen.
- **Done when:** each works on a real phone, locked and unlocked
- **Authorized:** No.

### R-18 Localization

- **Now:** English; dates, numbers and money follow the account's settings.
- **Planned:** Translations and right-to-left layouts.
- **Starts when:** people who need another language
- **Needs and costs:** Translators; every string moved to a catalogue.
- **Security and privacy:** None.
- **Done when:** one language and one right-to-left layout pass every browser test
- **Authorized:** No.

### R-19 Developer infrastructure (only if needed)

- **Now:** One repository, throwaway CI database, production.
- **Planned:** A staging site and shared development accounts.
- **Starts when:** a second developer joins
- **Needs and costs:** A Neon branch and preview deployments behind protection.
- **Security and privacy:** Never production data.
- **Done when:** a change is proved on staging before release
- **Authorized:** No.

### R-20 Deferred finance

- **Now:** What `docs/finance/feature-matrix.md` lists as built.
- **Planned:** Longer forecasts, what-if scenarios, custom reports, month-end close. Unposted transactions only if a statement states them: they're never inferred. Matching an import by payment reference needs a keyed blind index (as `merchantBlind` is), since the reference is sealed and stays sealed.
- **Starts when:** each one is chosen
- **Needs and costs:** Schema for the last two.
- **Security and privacy:** References and amounts stay sealed and out of logs.
- **Done when:** each has its own acceptance in `docs/test-plan.md`
- **Authorized:** No.
