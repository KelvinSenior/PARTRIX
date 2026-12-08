# Google Play listing: Partrix

Everything to paste into Play Console. The images are in `output/`; rebuild them with `node store/build.mjs`.
Screenshots use the demo workspace: an invented business with invented customers, never real customer data.

Before submitting, check that the website is live at **https://partrix.app** and that the URLs below open.

---

## Main store listing

**App name** (max 30 characters)

```
Partrix: Rental Manager
```

**Short description** (max 80 characters)

```
Bookings, stock, payments and invoices for rental businesses, all in one app.
```

**Full description** (max 4,000 characters)

```
Partrix helps rental businesses run their day: event, party, equipment and furniture rentals. Take bookings, know what's available, follow every payment and send professional invoices, from your phone.

BOOKINGS FROM QUOTE TO RETURN
• Create bookings with items, quantities, discounts, delivery and setup fees
• Availability checks stop you from renting out more than you have
• Follow each booking: pending, confirmed, on rent, completed
• Record returns and report damaged items

KNOW YOUR STOCK
• Every item with quantities, prices and photos
• See what's free, what's out with customers and what's damaged
• Low-stock alerts on your dashboard

PAYMENTS AND BALANCES
• Record cash, mobile money, bank transfer and card payments
• Deposits and refunds, kept separate from rental payments
• See exactly what each customer still owes

INVOICES AND REPORTS
• Download invoices as PDF or email them to customers
• Revenue, expenses, profit and outstanding balances for any period
• Export payments and expenses to CSV for your accountant

CALENDAR AND DELIVERIES
• See what goes out and what comes back, day by day
• Schedule deliveries and track them from scheduled to delivered

BUILT FOR TEAMS
• Invite staff and give each person a role: Admin, Manager or Staff
• Staff can handle bookings and deliveries without seeing your finances
• An activity log shows who changed what

YOUR DATA, PROTECTED
• Each business's data is kept separate and every connection is encrypted
• Delete your account or your whole workspace from inside the app at any time

Partrix is free to start. Create your workspace in minutes, no card needed.

Partrix records payments you receive; it does not take payments or hold money for you.
```

**App category:** Business
**Tags (pick up to 5 in Play Console):** Business, Productivity, Inventory management, Invoicing, Scheduling

**Contact details**
- Website: `https://partrix.app`
- Email: your support address (for example `support@partrix.app`). Required, and shown publicly.
- Privacy policy: `https://partrix.app/privacy`

## Graphics

| Asset | File | Play requirement |
| --- | --- | --- |
| App icon | `output/icon-512.png` | 512×512 PNG |
| Feature graphic | `output/feature-graphic.png` | 1024×500, no transparency |
| Phone screenshots | `output/phone-1.png` … `phone-6.png` | 2–8 images, 1080×1920 |

Tablet screenshots are optional. Skip them for now.

---

## App content (Policy → App content)

### Privacy policy
`https://partrix.app/privacy`

### App access
Choose **"All or some functionality is restricted"** and add login details for reviewers:
- Name: `Demo workspace`
- Username: a reviewer account email (see below)
- Password: its password
- Notes: `Sign in with these details. The workspace holds sample data only.`

Make a reviewer account on the **production** database before you submit, and never use a real customer
workspace. One way: run `npx tsx prisma/scripts/seed-demo.mts --reset` with the production `DATABASE_URL`.
It prints the email and password. Keep that workspace until the review is done. Running `--reset` again changes the
password, so update Play Console if you do.

### Ads
**Yes, my app contains ads.** (Free workspaces see an AdMob interstitial after downloading an invoice, at most every
5 minutes.)

### Content rating (IARC questionnaire)
- Category: **All other app types** (utility / productivity / business)
- Violence, sexual content, language, controlled substances, gambling: **No** to all
- Does the app let users interact or share content? Team members share business records **within their own
  workspace** only. There's no public content, chat or social feed. Answer per the questionnaire's wording;
  if it asks about sharing with others outside the user's control, answer **No**.
- Does the app share the user's location with others? **No**
- Can users buy digital goods in the app? **No**

Expected result: rated for everyone / 3+.

### Target audience and content
- Target age: **18 and over** only
- Appeals to children? **No**

### News app: **No**
### COVID-19 contact tracing or status app: **No**
### Government app: **No**
### Financial features: **My app doesn't provide any financial features.** (It records payments a business has
received; it doesn't lend, process payments or hold funds.)
### Health apps: **No**

### Advertising ID
**Yes**, the app uses the advertising ID, for **Advertising or marketing** (the AdMob SDK adds the `AD_ID`
permission).

### Data deletion
- Users can request deletion: **Yes**
- Deletion URL: `https://partrix.app/delete-account`
- Users can delete in the app: Profile → Delete account; owners in Settings → Delete workspace.

---

## Data safety form

**Overview**
- Does your app collect or share any of the required user data types? **Yes**
- Is all user data encrypted in transit? **Yes**
- Do you provide a way for users to request that their data is deleted? **Yes**

**Data types**

| Data type | Collected | Shared | Why | Optional? |
| --- | --- | --- | --- | --- |
| Personal info → Name | Yes | No | App functionality, Account management | Required |
| Personal info → Email address | Yes | No | App functionality, Account management | Required |
| Personal info → Phone number | Yes | No | App functionality (customer details a business enters) | Optional |
| Personal info → Address | Yes | No | App functionality (customer and delivery addresses) | Optional |
| Personal info → User IDs | Yes | No | App functionality, Account management | Required |
| Financial info → Purchase history | Yes | No | App functionality (payments a business records) | Optional |
| Photos and videos → Photos | Yes | No | App functionality (item photos, business logo) | Optional |
| App activity → App interactions | Yes | Yes (Google AdMob) | App functionality (activity log); Advertising (AdMob) | Required |
| App info and performance → Diagnostics | Yes | Yes (Google AdMob) | Analytics, Advertising | Required |
| Device or other IDs | Yes | Yes (Google AdMob) | Advertising or marketing, Fraud prevention | Required |
| Location → Approximate location | Yes | Yes (Google AdMob) | Advertising (estimated by the ad SDK from IP address) | Required |

Notes:
- Data collected by Google's AdMob SDK is listed as **shared**. Check Google's current AdMob guidance for the Data
  safety form when you submit; it lists exactly what the SDK collects.
- Ephemeral processing: No. Data is stored.
- Data not collected: precise location, contacts, messages, audio, files outside the app, health, calendar events.

---

## Release notes (version 1.0.0)

```
First release of Partrix for Android: bookings, stock, payments, invoices and reports for rental businesses.
```

---

## Testing track (new personal developer accounts)

1. Play Console → Testing → **Closed testing** → create a track and upload `app-release.aab`.
2. Add at least **12 testers** (a Google Group or an email list). They must accept the opt-in link and keep the
   app installed.
3. Keep the test running for **14 days in a row**, then apply for production access. Google asks how you tested
   and what you changed. Write down any feedback and fixes as you go.
