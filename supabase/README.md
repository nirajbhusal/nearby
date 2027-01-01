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

## Switch on business listings

This adds "add a place", "claim a place" and the verified badge. Do it after the steps above.

1. In the SQL editor, paste all of `business.sql` and run it once.
2. Sign up on the site with the account that will check claims.
3. Make that account a reviewer. In the SQL editor, run this with its username:
   `insert into public.reviewers select id from public.profiles where handle = 'your_username';`
4. Open `/business/` on the site while logged in. New places and claims show under "Waiting for you".

How a claim is checked: the person who sends it sees a six digit code. A reviewer calls the
number on the place's own sign, website or page, never the number typed into the claim, and
asks for the code. When it matches, the reviewer taps "Code matched" and the badge goes up.

To add another reviewer, run step 3 with their username. To remove one, delete their row in `reviewers`.
To take a badge down, delete the claim's row in `business_claims`. The badge goes with it.

Use the publishable key only. It is meant to be public, and the rules in `schema.sql` decide
what it can read and write. Never put the secret key (or the `service_role` key) in a variable,
a file or a message: the build stops if it sees one.

## What the rules allow

- Anyone can read profiles (name, username, area, colour), posts, reviews and likes.
- A signed-in person can add posts, reviews, likes and reports as themselves only,
  edit their own review and profile, and delete their own posts, reviews and likes.
- Added places are hidden until a reviewer puts them live. Who sent one is not shown.
- Claims, with the name, phone number, proof and code, are read only by their sender and the reviewers.
  Turning a claim down wipes the name, phone number and proof.
- One verified owner per place. The owner can change its hours, phone, website and Instagram, and cannot rate it.
- At most 5 added places and 5 claims a day per person.
- At most 5 posts in 10 minutes per person, and no exact repeats in that time.
- Reports can be read only by the project owner, in the Supabase table editor (`reports`).
  To remove a post or review, delete its row there.

## Not built yet

- Telling people by email when a claim is answered. They see it on `/business/`.
- Editing a place someone added, before or after it goes live. Turn it down and ask for it again, or change its row.
- "Forgot password" (needs an email sender).
- Deleting an account from inside the app. The owner can delete a user in Authentication, Users,
  which also removes that person's profile, posts, reviews and likes.
- Moving posts made on the device before the switch into the shared feed.

## Checks

- `npx tsx scripts/check-business.ts` runs adding, claiming and verifying against a stand-in, with no network.
- `npx tsx scripts/check-hosted.ts` runs every action against a stand-in server, with no network.
- To switch back to device-only, remove the two repository variables and publish again.
