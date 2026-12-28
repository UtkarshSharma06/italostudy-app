# ItaloStudy on Google Play: what to upload and what to answer

## Files

| Play Console field | File |
|---|---|
| App bundle | `italostudy-2.6.1-google-play.aab` (built, not stored in this repository) |
| Never upload | `italostudy-2.6.1-full.apk`. It has the website's own checkout, for testing and downloads from our site. Build it with `npm run build:android:full`, then `./gradlew :app:assembleRelease` |
| App icon | `icon-512.png` |
| Feature graphic | `feature-graphic-1024x500.png` |
| Phone screenshots | `phone-1-question.png` to `phone-5-results.png` |

## Store listing

**App name** (30 max)

    ItaloStudy: CEnT-S & IMAT Prep

**Short description** (80 max)

    Practice questions and full mock exams for Italian university admission tests.

**Full description** (4000 max)

    Preparing for an Italian university admission test? ItaloStudy gives you timed practice and full mock exams for CEnT-S, IMAT and other entrance tests, in English.

    PRACTICE BY SUBJECT
    Choose a subject, a topic, a difficulty and a time limit, then work through questions one at a time. Leave a practice session and pick it up later.

    FULL MOCK EXAMS
    Sit complete mocks split into the same sections as the real test, with the clock running.

    RESULTS THAT SHOW WHERE YOU LOSE MARKS
    After every test you see your score, correct, wrong and skipped answers, accuracy and time taken. Go back through each question and compare your answer with the correct one.

    MORE TO STUDY WITH
    • Subject notes and video courses
    • Saved questions, so you can return to the hard ones
    • A study plan built around your exam
    • Practice history and progress by subject
    • Student community chat

    YOUR ACCOUNT
    Sign up free with email or Google. If you already use ItaloStudy on the web, log in with the same account and carry on where you stopped. Some content depends on the plan on your account.

    ItaloStudy is an independent study platform. It is not affiliated with CISIA, the Italian Ministry of Universities and Research, or any university.

    Questions? info@italostudy.com

- Category: **Education**
- Email: info@italostudy.com
- Website: https://italostudy.com
- Privacy policy: https://italostudy.com/privacy

## App content answers

**App access**: "All or some functionality is restricted". Add the email and password of a test account that has a paid plan, so the reviewer can open everything. Do not use an admin account.

**Ads**: No, the app does not contain ads.

**Target audience**: 16-17 and 18 and over. Do not select any age under 13.

**Government app**: No. **Financial features**: None. **Health**: None. **News app**: No.

**Content rating questionnaire**: category "All other app types". Violence, sexuality, language, drugs, gambling: No. Users can interact or exchange content: **Yes** (community chat). Shares location with other users: No. Digital purchases: **Yes** (Google Play payments, see google-payments.md). Users can report messages and block people: **Yes**.

**Data safety**

- Does the app collect or share user data? **Yes**
- Is all data encrypted in transit? **Yes**
- Account creation: email and password, and Google login
- Delete account URL: https://app.italostudy.com/delete-account.html

| Data type | Collected | Required? | Purpose |
|---|---|---|---|
| Name | Yes | Required | App functionality, account management |
| Email address | Yes | Required | App functionality, account management |
| User IDs | Yes | Required | App functionality, account management |
| Phone number | Yes | Required | Account management |
| Approximate location | Yes (country, from the IP address) | Required | App functionality |
| Photos | Yes (profile photo, chat images) | Optional | App functionality |
| Files and docs | Yes (chat files, application documents) | Optional | App functionality |
| Other in-app messages | Yes (chat, support) | Optional | App functionality |
| App interactions | Yes (test answers, results, activity) | Required | App functionality, analytics |
| Other user-generated content | Yes (saved questions, reports) | Optional | App functionality |
| Crash logs | Yes | Required | Analytics |

Answer "No" to sharing: hosting providers that process data for ItaloStudy do not count as sharing. Do not tick video or audio recordings: camera proctoring runs on the phone and speaking calls are live, neither is stored.

**Camera and microphone**: used for proctored mocks and speaking sessions, and only after the student allows it.

## After approval

- Requests to delete an account and reports about chat messages arrive as support tickets named "Account deletion request" and "Chat message report". Deletion requests must be completed within 30 days.
- For each update, raise `versionCode` in `android/app/build.gradle` by 1, then run `npm run build:android` and `./gradlew :app:bundleRelease` inside `android/`.
- Signing reads `android/keystore.properties`, which is never committed: `storeFile`, `storePassword`, `keyAlias`, `keyPassword`.
