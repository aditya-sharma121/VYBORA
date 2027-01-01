# VYBORA Supabase Setup Guide

VYBORA uses Supabase for Authentication, PostgreSQL (with strict Row Level Security), and Storage.

## 1. Create a Supabase Project
1. Go to [https://supabase.com](https://supabase.com) and create a free-tier project.
2. Copy your **Project URL** and **Anon (public) Key** from **Project Settings -> API**.
3. Create a `.env` file in the project root based on `.env.example`:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
   ```
   > **Security note:** Never place `service_role` keys in `.env` or frontend code.

## 2. Run SQL Migrations
In **Supabase Dashboard -> SQL Editor**, run the files in order:
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_storage_policies.sql`
3. `supabase/migrations/0003_enable_realtime.sql` (enables live Supabase Realtime sync for songs, albums, artists, and shared playlists across all devices)

## 3. Promote Your Owner Account to Admin
Sign up inside VYBORA with your email, then run this query in the SQL Editor (replace the email with yours):
```sql
update public.profiles
set role = 'admin'
where email = 'you@example.com';
```
Only accounts with `role = 'admin'` can upload licensed audio, upload album artwork, edit metadata, or delete catalogue entries.

## 4. Upload Licensed Audio
Once signed in as an admin, open the **Admin** section inside VYBORA to upload:
- CC0 / CC-BY / CC-BY-SA / Royalty-Free / Original / Authorized audio files
- Album artwork (JPEG, PNG, WebP)
- Required license metadata, source URL, and attribution text

## 5. Invite Your Friends (2–4 Users)
- Optionally disable open sign-ups in **Authentication -> Providers -> Email** and invite your 2–4 friends directly from **Authentication -> Users -> Invite user** so VYBORA stays completely private.
