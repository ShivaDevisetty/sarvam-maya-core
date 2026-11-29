# App Store and Google Play submission checklist

Checked 29 Nov 2026 against the code and the docs, not against App Store Connect or Play Console (nobody has signed in
to either for this). This is a review, not console work: nothing here changes store configuration.

**Where SARVIX is today:** there is no store listing. The iPhone app is the installed web app, added from Safari (ADR
0015). The Android app is a Flutter APK built by a GitHub workflow and installed by hand (ADR 0006). Sign-up is by
invitation only, at most 15 accounts, one admin (ADR 0010). So every item below is **Not applicable** for the current
release. The "If submitted" column says what would be needed before a first submission, and the owner of each.

| Item | Apple App Store | Google Play | If submitted | Owner |
|---|---|---|---|---|
| Public Privacy Policy | Not applicable | Not applicable | **Blocked.** No privacy policy page exists in the app or on a public URL (`apps/web/src/app` has no such route). It must be written from the real data inventory (`docs/data-storage.md`, `docs/security.md`), linked in Settings › More › About & Legal, and reachable signed out. | Owner (policy text), Joint (page and link) |
| Account deletion | Not applicable | Not applicable | **Blocked.** Accounts can be created (by invitation), but only the admin can remove one (`DELETE /api/settings/users`); a user can't start their own deletion, and there's no public web page for asking. Both stores require one before listing; Play also wants a request page that works after the app is uninstalled. It needs its own plan: what is deleted (records, Drive files stay in the user's own Drive, sessions, Vault), what is kept and for how long. | Joint |
| Privacy disclosures (App Privacy, Data safety) | Not applicable | Not applicable | **Blocked** on the policy above. The inventory exists in part (`docs/data-storage.md`; outside services in `docs/security.md` › Attack surface), but it hasn't been mapped to either store's definitions. | Joint |
| Reviewer access | Not applicable | Not applicable | **Blocked.** Sign-up needs an invitation; a reviewer would need a seeded demo account with synthetic data and written instructions, and that account counts against the 15. "Look around" in the Flutter app shows sample data without an account, which may help. | Joint |
| Membership | Not applicable | Not applicable | **Not applicable.** Paid plans are deferred (28 Nov 2026); no purchase actions exist in any build. If they come back, both stores' billing rules apply to digital subscriptions bought in the app. | Owner |
| Support details | Not applicable | Not applicable | **Blocked.** Help & Support (Settings › More) works only signed in (`/api/support`); there's no public support URL or public contact address. | Owner |

Also needed for a first listing, outside this checklist: a Google Play developer account and an Apple Developer
Program membership (both paid, against `docs/prd.md`'s free-only rule), a Mac for an iPhone build, and store artwork.

## Official references

- Apple: [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/),
  [account deletion (5.1.1(v))](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/),
  [App Privacy details](https://developer.apple.com/app-store/app-privacy-details/).
- Google Play: [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311),
  [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111),
  [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469),
  [app access for review](https://support.google.com/googleplay/android-developer/answer/9859455),
  [payments policy](https://support.google.com/googleplay/android-developer/answer/9858738).

These links come from the owner's brief; their current text wasn't re-read for this review.
