# Putting Full House online

Right now the app runs in **demo mode**: the other students are made up and everything stays on your phone.
To make it real you need two free accounts. It takes about 15–20 minutes. You don't need to write any code.

- **Supabase** stores the accounts, profiles, swipes and photos (the database).
- **Vercel** puts the website online so it has a real link to share.

Menu names on these sites change from time to time. If something doesn't match exactly, look for the closest name, or ask Claude.

---

## Part 1: Supabase (the database)

1. Go to **supabase.com** and click **Start your project**. Sign in with your GitHub account.
2. Click **New project**.
   - Name: `groupmatch`
   - Database password: click **Generate a password** and save it somewhere safe (a password manager or a note).
   - Region: the one closest to your university (for Portugal or Spain, pick a Western Europe one).
   - Plan: **Free**.
   - Click **Create new project** and wait about 2 minutes.
3. Set up the tables:
   - In the left menu, open **SQL Editor** and click **New query**.
   - Open the file `supabase/schema.sql` from this project, copy **everything** in it, and paste it in.
   - Click **Run**. You should see "Success. No rows returned".
4. Let people sign in with a code as well as a link (handy on phones):
   - Left menu: **Authentication**, then **Emails** (or **Email Templates**), then **Magic Link**.
   - At the end of the message, add this line and save:
     `<p>Or type this code in the app: <b>{{ .Token }}</b></p>`
5. Get the two connection values:
   - Left menu: **Project Settings**, then **API** (or **Data API** / **API Keys**).
   - Copy the **Project URL** and the **anon public** key.
   - Paste both to Claude in the chat. Claude puts them in `config.js`. These two are meant to be public, so sharing them is safe.
   - ⚠️ Never share the **service_role** key or your database password with anyone, Claude included.

## Part 2: Vercel (putting it online)

1. Go to **vercel.com**, click **Sign Up**, then **Continue with GitHub**.
2. Click **Add New…**, then **Project**, and **Import** the `MatchGroupApp` repository.
   If you don't see it, click **Adjust GitHub App Permissions** and allow Vercel to see that repository.
3. Framework preset: **Other**. Leave the build settings empty. Click **Deploy**.
4. You get a link like `https://matchgroupapp.vercel.app`. That's your app!

> Vercel publishes the repository's **main** branch. Claude has been working on a separate branch, so ask Claude to merge it into main first (or set it as the production branch in Vercel's project settings).

## Part 3: Connect the two

1. Back in Supabase: **Authentication**, then **URL Configuration**.
2. Set **Site URL** to your Vercel link, and add the same link under **Redirect URLs**. Save.

## Part 4: Make yourself the admin

1. Open your app link and sign up with your own email.
2. In Supabase, open the **SQL Editor**, run this with your email in place of the example, and click **Run**:

   ```sql
   update profiles set is_admin = true
   where id = (select id from auth.users where email = 'your.email@example.com');
   ```
3. Reload the app. In the **Me** tab you'll now see an **Admin** button where you approve courses, check grade screenshots and handle reports.

---

## Before you share it with lots of people

- **Emails:** Supabase's built-in email can only send a few sign-in emails per hour. That's fine for testing with friends but not for a whole class. Ask Claude to walk you through connecting a free email service (for example Resend).
- **Lock sign-ups to your university's emails:** in the SQL Editor run the line below with your uni's email ending, and ask Claude to put the same ending in `config.js`:

  ```sql
  update app_settings set allowed_domains = '{youruni.edu}';
  ```
- **Privacy:** the app stores names, phone numbers and grades, so you need a short privacy policy (in the EU this is required by GDPR). Ask Claude to draft one.
- **Add some courses first** (Admin → "Add a course yourself"), so the first students see something when they join.
