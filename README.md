# Alysion Match Tracker

A React app (Vite, Tailwind CSS, Motion) backed by Supabase for sign-in and storage.

## Run it locally

```
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

Boss art in the "What you're facing" pie comes from the official card list, only for decks in the tracker's list (BT1–BT4 cards plus the Alysion Rubeusdramon and Yukinamon). Head crops live in `src/data/art.js`.

- Supabase project: `alysion-match-tracker` (ref `kahjjgcgknwkwpljpvsp`, region eu-central-1)
- Database: `profiles` and `matches` tables with row-level security, so each player can only read and change their own rows (schema in `supabase/migrations/`).
- The publishable key in `src/lib/api.js` is meant to be public. The database rules protect the data, not the key.

## 1. Put the site online (Vercel)

Option A, quickest: in Vercel, choose **Add New → Project → Deploy without Git** (or drag this folder onto the Vercel dashboard). Framework preset: **Vite** (also set in `vercel.json`): build command `npm run build`, output directory `dist`.

Option B, auto-updates: push this folder to a GitHub repo, then **Add New → Project → Import** that repo in Vercel (preset **Other**). Every push redeploys.

Note your site URL, for example `https://alysion-tracker.vercel.app`, or a subdomain such as `tracker.kevinewilliams.com`.

## 2. Tell Supabase where the site lives

Supabase dashboard → your project → **Authentication → URL Configuration**:

- **Site URL**: your site URL from step 1
- **Redirect URLs**: add the same URL, plus `http://localhost:8765/**` if you want to test locally

Without this, sign-in links send people back to the wrong place.

## 3. Turn on Discord sign-in (recommended)

1. Go to https://discord.com/developers/applications → **New Application** → name it "Alysion Match Tracker".
2. Open **OAuth2**. Under **Redirects**, add:
   `https://kahjjgcgknwkwpljpvsp.supabase.co/auth/v1/callback`
3. Copy the **Client ID**, then **Reset Secret** and copy the **Client Secret**.
4. Supabase → **Authentication → Sign In / Providers → Discord** → enable it, paste both values, save.

The landing page checks which sign-in methods are on, so the "Continue with Discord" button appears by itself.

## 4. Google sign-in (optional)

Supabase → **Authentication → Sign In / Providers → Google** shows the steps. You create an OAuth client in Google Cloud Console with the same callback URL as above.

## 5. Email sign-in for everyone (optional)

Supabase's built-in email only sends to members of your Supabase team, and only a few emails per hour. To open email magic links to all players, add your own email sender (Resend, Postmark, or similar) under **Project Settings → Authentication → SMTP Settings**. Until then, the page tells other players to use Discord or Google.

## 6. Bring over your existing games

In the old Claude tracker: **Recent games → Download spreadsheet (.xlsx)**.
On the new site, sign in, then go to **Recent games → Import games** and pick that file. Games already in the new tracker are skipped. The old CSV export also works.

## Local testing

```
cd site
python3 -m http.server 8765
```
Then open http://localhost:8765 (after adding it to Redirect URLs in step 2).
