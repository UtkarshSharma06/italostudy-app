# Turning on Google Play payments

Do the steps in this order. Until step 5 is finished, students see "Plans aren't available right now", or a purchase can't be unlocked, so keep the app in Internal testing until step 7 works.

## 1. Payments profile
Play Console, **Settings, Payments profile**. Add your business name, address and bank account.

## 2. Upload the app
Play Console, **Test and release, Internal testing, Create new release**. Upload `italostudy-2.5.0-google-play.aab`. Google only lets you make products after an app with payments has been uploaded.

## 3. Make the products
Copy the IDs exactly. They can't be changed later, and the app won't find a product with another ID.

**Monetize with Play, Products, Subscriptions, Create subscription**

| Product ID | Name |
|---|---|
| `global` | Global |

Inside it, add two base plans, both **Auto-renewing**, then activate both:

| Base plan ID | Renews | Euro | India | Pakistan | Bangladesh |
|---|---|---|---|---|---|
| `monthly` | every month | €19 | ₹899 | Rs 1,499 | ৳799 |
| `quarterly` | every 3 months | €39 | ₹1,999 | Rs 3,999 | ৳2,199 |

**Monetize with Play, Products, One-time products** (type: Buy), then activate:

| Product ID | Name | Euro | India | Pakistan | Bangladesh |
|---|---|---|---|---|---|
| `global_plus_1y` | Global Plus, 1 year | €69 | ₹2,999 | Rs 8,999 | ৳3,799 |
| `course_d190d5af4b7242f4b46e4b38cf207ef0` | Reasoning on Texts & Data CEnT-S 2027 | €7 | ₹759 | Google's price | Google's price |

These are the website's prices today. Google fills in every other country from the euro price. The app always shows the price from Google, so later you change prices in Play Console.

When another course opens, make a one-time product with ID `course_` followed by the course's ID without dashes:

| Course | Product ID |
|---|---|
| IMAT 2027 Complete | `course_c95d794b1960468a8d8f519a58da0190` |
| Chemistry CEnT-S | `course_2c62c1f67ebb47c7a8ed8436ed1ce34e` |
| Mathematics CEnT-S | `course_d408b23331c04c3b9fad6615c09335c8` |
| Physics CEnT-S | `course_ba6b788d02b749ab977119e0cff08fee` |
| Biology CEnT-S | `course_a337e60eca54485d8daf191bf923165b` |

## 4. Let your server ask Google about payments
1. Open console.cloud.google.com and make a project, for example "ItaloStudy payments".
2. Search for **Google Play Android Developer API** and press **Enable**.
3. **IAM & Admin, Service accounts, Create service account**. Name it `play-payments`. No role is needed.
4. Open it, **Keys, Add key, Create new key, JSON**. A file downloads. Keep it private: never send it to anyone or put it on GitHub.
5. Play Console, **Users and permissions, Invite new users**. Paste the service account's email address. Give it the ItaloStudy app with these permissions: **View app information**, **View financial data, orders and cancellation survey responses**, **Manage orders and subscriptions**.

Google can take up to a day or two before the new permission works.

## 5. Supabase
1. **SQL Editor, New query**. Paste all of `google-play.sql` and press **Run**.
2. **Edge Functions, Deploy a new function, Via editor**. Name it exactly `google-play`. Replace the code with all of `google-play-function.ts` and press **Deploy**.
3. In the function's settings, turn **Verify JWT** off. The function checks logins itself, and Google's messages have none.
4. **Edge Functions, Secrets**. Add two:
   - `GOOGLE_PLAY_SERVICE_ACCOUNT`: everything inside the JSON file from step 4.
   - `GOOGLE_PLAY_WEBHOOK_KEY`: a long password you make up, 30 letters and numbers, no symbols.

## 6. Renewals, cancellations and refunds
Google sends these to your server as messages.
1. In the same Google Cloud project, open **Pub/Sub, Topics, Create topic**. Name it `play-payments`.
2. In the topic's permissions, add `google-play-developer-notifications@system.gserviceaccount.com` with the role **Pub/Sub Publisher**.
3. **Create subscription** on that topic. Delivery type **Push**. Address, with your password from step 5 at the end:
   `https://jyjhpqtqbwtxxgijxetq.supabase.co/functions/v1/google-play?key=YOUR_PASSWORD`
4. Play Console, **Monetize with Play, Monetization setup**. Paste the topic's full name, choose the option that covers **subscriptions, voided purchases and all one-time products**, save, and press **Send test notification**.

## 7. Test without paying
1. Play Console, **Settings, License testing**. Add your Gmail address.
2. Add the same address as a tester in Internal testing and open the test link.
3. In Android Studio, use an emulator whose image says **Google Play**. Log in to the Play Store with that Gmail and install the app from the test link. An app installed by dragging the file in can't always buy.
4. Buy Global monthly. Google shows "Test card" and takes no money. Check that the plan opens.
5. Test subscriptions renew every few minutes. Wait for one renewal, then cancel in Google Play.
6. Buy Global Plus, then refund it in Play Console, **Order management**. The plan should end.

If a purchase doesn't open, look at Supabase, **Edge Functions, google-play, Logs**.

## 8. Before you publish
- In **Data safety**, say the app collects **Purchase history**.
- Personal developer accounts made after November 2023 must first run a closed test with 12 testers for 14 days.
