# Avnor Media — WhatsApp Dashboard

WhatsApp Cloud API ka apna dashboard. GitHub pe code, Vercel pe website, Supabase pe database.

**Kya kar sakte ho:**
- Ek number pe message bhejna (template ya normal text)
- Bulk campaign — 250 logon ko ek saath, live progress ke saath
- Inbox — customers ke reply dekhna aur reply karna
- 250/day limit ka live counter
- Contacts aur poori message history
- Templates list, seedha Meta se

Token kabhi browser me nahi jaata. Sab kuch server pe hota hai.

---

## Step 1 — Code GitHub pe daalo

Is folder ko apne computer pe rakho, phir:

```bash
cd wa-dashboard
git init
git add .
git commit -m "WhatsApp dashboard"
git branch -M main
git remote add origin https://github.com/TUMHARA-USERNAME/wa-dashboard.git
git push -u origin main
```

GitHub pe repo pehle bana lena (New repository → naam `wa-dashboard` → Private).

---

## Step 2 — Supabase (database)

1. [supabase.com](https://supabase.com) pe free account banao → **New project**
2. Project khulne ke baad bayein taraf **SQL Editor** → **New query**
3. Is folder ki file `supabase/schema.sql` ka pura content paste karo → **Run**
4. Ab **Project Settings → API** me jao aur ye 2 cheezein copy karo:
   - **Project URL** → ye `SUPABASE_URL` hai
   - **service_role** key (secret wali) → ye `SUPABASE_SERVICE_ROLE_KEY` hai

> `service_role` key kisi ko mat dena aur browser me kabhi mat daalna. Ye sirf Vercel ke environment variables me jaati hai.

---

## Step 3 — Meta se WhatsApp ki details

[developers.facebook.com](https://developers.facebook.com) → apna app → **WhatsApp → API Setup**:

| Chahiye | Kahan milega |
|---|---|
| `WA_TOKEN` | "Temporary access token" (24 ghante chalta hai — neeche permanent banane ka tarika hai) |
| `WA_PHONE_NUMBER_ID` | "Phone number ID" |
| `WA_WABA_ID` | "WhatsApp Business Account ID" |

### Permanent token (zaroori hai)
Temporary token har 24 ghante me band ho jaata hai. Permanent ke liye:

1. [business.facebook.com/settings](https://business.facebook.com/settings) → **Users → System users**
2. **Add** → naam do → role **Admin** → Create
3. **Add assets** → apna app chuno → full control on
4. **Generate new token** → app chuno → permissions me `whatsapp_business_messaging` aur `whatsapp_business_management` tick karo
5. **Never expires** chuno → token copy karke safe jagah rakho (dobara nahi dikhega)

---

## Step 4 — Vercel pe deploy

1. [vercel.com](https://vercel.com) pe GitHub se login karo
2. **Add New → Project** → apna repo chuno → **Import**
3. Deploy se **pehle** **Environment Variables** me ye daalo:

```
WA_TOKEN                   = (Meta ka token)
WA_PHONE_NUMBER_ID         = (Phone number ID)
WA_WABA_ID                 = (WhatsApp Business Account ID)
WA_API_VERSION             = v23.0
WA_VERIFY_TOKEN            = avnor-webhook-2026
SUPABASE_URL               = (Supabase project URL)
SUPABASE_SERVICE_ROLE_KEY  = (Supabase service_role key)
DASHBOARD_PASSWORD         = (jo password tum rakhna chaho)
DEFAULT_COUNTRY_CODE       = 91
```

4. **Deploy** dabao. 1-2 minute me website ready.
5. Apni URL kholo → password daalo → dashboard khul jaayega.

> Baad me koi env variable badlo to Vercel me **Redeploy** karna padta hai, tabhi asar hoga.

---

## Step 5 — Webhook (reply aane ke liye)

Iske bina customers ke reply dashboard me nahi dikhenge.

1. Meta app → **WhatsApp → Configuration** → Webhook ke aage **Edit**
2. Bharo:
   - **Callback URL:** `https://TUMHARI-URL.vercel.app/api/webhook`
   - **Verify token:** wahi jo `WA_VERIFY_TOKEN` me daala tha
3. **Verify and save**
4. Phir **Manage** dabao aur **`messages`** field ko **Subscribe** karo ✅

Ye aakhri step log bhool jaate hain — iske bina kuch nahi aayega.

---

## CSV contact import

The Contacts tab accepts the same CSV structure as the UnboxedThinking lead workspace:

`Business Name, Niche, Founder, Phone, Email, Address, Website, Rating, Reviews, Website Status, Digital Score, Lead Priority`

Use **Business Name** and **Phone** as the essential columns. Other fields are optional. The dashboard includes a downloadable CSV template. Existing Supabase installations must run the updated `supabase/schema.sql` in SQL Editor once to add the CRM contact columns before importing the expanded CSV.

## Rozana ka use

**Naye customer ko message:** Send tab → Template chuno → number daalo → Send
**Bahut logon ko:** Campaign tab → template chuno → numbers paste karo → Send

Variables wale template ke liye format:
```
9876543210, Rahul, 20%
9123456780, Priya, 15%
```
Yahan `{{1}}` = Rahul, `{{2}}` = 20%

**Reply aane ke baad:** Inbox tab me chat khulegi. 24 ghante tak normal text free bhej sakte ho. Window band hone pe dobara template bhejna padega.

---

## Limits yaad rakhna

- **250 alag-alag log per din** (rolling 24 ghante) — business verify kiye bina
- Customer ke reply aur uske baad ki chat **limit me count nahi** hoti
- 2,000 tak badhane ke liye business verify karna padta hai
- **US (+1) numbers pe marketing template abhi Meta deliver nahi karta** — sirf utility messages jaate hain
- Sirf unhi ko bhejo jinhone permission di hai, warna quality rating girti hai aur number band ho sakta hai

---

## Local pe chalana (optional)

```bash
npm install
cp .env.example .env.local   # isme apni values bharo
npm run dev
```
Phir browser me `http://localhost:3000`

---

## Problem aaye to

| Dikkat | Wajah |
|---|---|
| `Session expired` / 401 | Token 24 ghante wala tha. Permanent token banao. |
| `Template not found` | Template approve nahi hua, ya language code galat hai |
| `Re-engagement message` error | 24h window band hai — template bhejo, text nahi |
| Inbox khali hai | Webhook verify nahi hua, ya `messages` subscribe nahi kiya |
| Campaign me sab fail | Env variables Vercel me set nahi, ya redeploy nahi kiya |
