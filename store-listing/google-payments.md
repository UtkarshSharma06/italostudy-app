# Turning on Google Play payments

Do the steps in this order. Until step 5 is finished, students see "Plans aren't available right now", or a purchase can't be unlocked, so keep the app in Internal testing until step 7 works.

## 1. Payments profile
Play Console, **Settings, Payments profile**. Add your business name, address and bank account.

## 2. Upload the app
Play Console, **Test and release, Internal testing, Create new release**. Upload `italostudy-2.6.3-google-play.aab`. Google only lets you make products after an app with payments has been uploaded.

## 3. Make the products
Copy the IDs exactly. They can't be changed later, and the app won't find a product with another ID.

**Monetize with Play, Products, Subscriptions, Create subscription**

| Product ID | Name |
|---|---|
| `monthly_1.` | Global |

The dot at the end is part of the ID. This one is already made, so don't make it again.

Inside it, add two base plans, both **Auto-renewing** with **Resubscribe** set to **Don't allow**, then activate both:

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

### Books and mock packs
Same place, **One-time products** (type: Buy). Enter the euro price, let Google fill in the other countries, then activate. The buyer can only read a book in the app once step 5 is done.

| Product ID | Name | Euro |
|---|---|---|
| `book_cc909340765446f1933785fd58c23e1d` | IMAT 2027 Complete Book Bundle | €49 |
| `book_9b27e748c4d64b548142f31971cdf5c9` | IMAT 2027 Biology Book | €12 |
| `book_37bc3c7458324f0ab3b9d398f7d4984a` | IMAT 2027 Chemistry Book | €12 |
| `book_a5ff25fa965a41e0971508bb16c4c0cc` | IMAT 2027 Logical Reasoning and Problem Solving Book | €12 |
| `book_04ba1af5bb0d402c830506dbb0f1a154` | IMAT 2027 Physics and Mathematics Book | €12 |
| `book_3c5a65272b23469e93cbe86fbdda5eae` | IMAT 2027 Reading Skills and General Knowledge Book | €12 |
| `book_3475bdbdefda434a8d57280a3dab5555` | CEnT-S 2027 Complete Theory Book Bundle | €35 |
| `book_89f2c7a7042d4dfaa4bcdf7d36390ee5` | CEnT-S 2027 Reading and Comprehension Theory Textbook | €9 |
| `book_e45ab490f1f6484e93ca97fe6d389b9f` | CEnT-S Biology Theory Textbook | €9 |
| `book_28350b6fea9d4b55bc4c71c19428cc5a` | CEnT-S Chemistry Theory Textbook | €9 |
| `book_3407bf41a312479abd3714b95607cc45` | CEnT-S Mathematics Theory Textbook | €9 |
| `book_b5b234b6dc0242a9b1c4d0555c074244` | CEnT-S Physics Theory Textbook | €9 |
| `book_74beb7012c3c4f47be7e9cee8a009855` | CEnT-S Reasoning on Texts and Data Theory Textbook | €9 |
| `book_7e0c301546254b7db719640f774294cd` | CEnT-S 2027 Mock Ladder | €5.99 |
| `book_614c042773644d52b23b85e8a9536776` | CEnT-S International Mock Test Series | €4.99 |
| `book_67cf62d8fd504d0c819ad31560647c9d` | CEnT-S Pulse Mini Mock Test Pack | €4.99 |
| `book_3a287262c0d24bef82f540c8adae98cd` | CEnT-S Pulse Practice Mock Test Pack | €7.99 |

Don't make these two yet. Their files are missing in the store, so the app shows "Coming soon" and doesn't sell them:

| Product ID | Name | Euro |
|---|---|---|
| `book_4ed11e15ea1441ccacd6e2e84f674cd5` | CEnT-S Ultimate Mock Test Bundle | €14.99 |
| `book_f104d827f2a949ac8cf88f673de123ab` | CEnT-S Pulse Complete Mock Test Series | €10.99 |

A new book in the store needs a product too: `book_` followed by the store product's ID without dashes. Until you make it, the app offers Global Plus instead if the book is included there, or says it couldn't get the price.

Book sales appear in the store admin under Orders as `GOOGLE PLAY`, counted at the euro price. A refund in Play Console marks the order refunded and closes the book, in the app and on the website.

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
6. Buy a book and open it. It should also be in the same account on store.italostudy.com.
7. Buy Global Plus, then refund it in Play Console, **Order management**. The plan should end.

If a purchase doesn't open, look at Supabase, **Edge Functions, google-play, Logs**.

## 8. Before you publish
- In **Data safety**, say the app collects **Purchase history**.
- Personal developer accounts made after November 2023 must first run a closed test with 12 testers for 14 days.
