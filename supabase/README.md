# Shared accounts and posts (Supabase)

Nearby keeps posts, reviews and likes on the device until a Supabase project is connected.
Once it is, people sign up with an email and password, and everyone sees the same posts,
reviews and likes. Photos and videos are not part of it.

## Set it up

1. Create a project at supabase.com (the free plan is enough to start).
2. In the project, open the SQL editor, paste all of `schema.sql` from this folder and run it once.
3. In Authentication, URL configuration, set the site URL to the address of the join page,
   for example `https://<user>.github.io/nearby/join/`.
4. Decide how sign-up emails work, in Authentication, Sign in / Providers, Email:
   - "Confirm email" on: people must open a link sent by email before they can log in.
     The built-in sender is limited to a few emails per hour, so add your own email sender (SMTP) before real use.
   - "Confirm email" off: people are logged in straight after sign-up. Simplest for a first test.
     Email addresses are then not checked.
5. In the GitHub repository, open Settings, Secrets and variables, Actions, Variables, and add:
   - `NEXT_PUBLIC_SUPABASE_URL`: the project URL, like `https://abcd1234.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_KEY`: the publishable key (in older projects, the `anon` key)
6. Publish the site again. The build prints whether the backend is on.

Use the publishable key only. It is meant to be public, and the rules in `schema.sql` decide
what it can read and write. Never put the secret key (or the `service_role` key) in a variable,
a file or a message: the build stops if it sees one.

## What the rules allow

- Anyone can read profiles (name, username, area, colour), posts, reviews and likes.
- A signed-in person can add posts, reviews, likes and reports as themselves only,
  edit their own review and profile, and delete their own posts, reviews and likes.
- At most 5 posts in 10 minutes per person, and no exact repeats in that time.
- Reports can be read only by the project owner, in the Supabase table editor (`reports`).
  To remove a post or review, delete its row there.

## Not built yet

- "Forgot password" (needs an email sender).
- Deleting an account from inside the app. The owner can delete a user in Authentication, Users,
  which also removes that person's profile, posts, reviews and likes.
- Moving posts made on the device before the switch into the shared feed.

## Checks

- `npx tsx scripts/check-hosted.ts` runs every action against a stand-in server, with no network.
- To switch back to device-only, remove the two repository variables and publish again.
