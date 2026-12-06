# Store listings (files only)

Listing text for Google Play (`metadata/android/en-US`) and the App Store (`metadata/ios/en-US`), in fastlane's
layout. Nothing is published from here: both stores need a paid developer account, which is deferred (the app is free
services only; Android ships as a sideloaded APK and iPhone uses the installed web app). The tagline is the app's own
(TAGLINE in apps/web/src/components/brand/SarvixLockup.tsx); `test/store_listing_test.dart` keeps every file inside
its store's limit and in step with it. Claims stay true to the app: free, private as described, and no encryption
or zero-knowledge wording.
