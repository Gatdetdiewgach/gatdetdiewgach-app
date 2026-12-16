# gatdetdiewgach-app

## Setup

1. Create a Supabase project.
2. In Supabase Dashboard, open **SQL Editor**, create a new query, paste the
   complete contents of [`supabase/schema.sql`](./supabase/schema.sql), and run
   it. This creates the tables and authenticated functions used by groups,
   meetings, and chat. Run the latest version after app updates that change
   database functions or tables.
3. Set the project URL and publishable (or legacy `anon`) key in
   [`config/supabase.ts`](./config/supabase.ts). Never put a `service_role` or
   secret key in the app.
4. Enable email sign-ups in Supabase Authentication settings. For production
   email confirmation, configure a custom SMTP provider; Supabase’s default
   email service has strict sending limits.
5. Restart Expo, create an account, and sign in.

## Online status, chat sounds, and group calls

1. Run the updated `supabase/schema.sql` in the Supabase SQL Editor. It adds
   private Realtime access for group members. In Supabase, open **Realtime
   Settings** and disable **Allow public access** so the app's private
   presence channels are enforced.
2. In your LiveKit Cloud project, copy its server URL, API key, and API secret.
   In Supabase **Project Settings → Edge Functions → Secrets**, add them as
   `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`. Never put the
   LiveKit API secret in the app or source control.
3. Install the Supabase CLI, run `npx supabase login`, then from the project
   root run `npx supabase link --project-ref trcvxipimpljudzmmhrm` and
   `npx supabase functions deploy livekit-token`.
4. Build and install a new native app. LiveKit audio and video calls do not
   work in Expo Go or in older APKs; native modules require a new EAS build.

Online status, group-call invitations, and chat sound alerts are available
while the app is open. Chat and incoming-call sounds require notification
permission on the device. Meeting reminders use the default notification sound.
Background chat push notifications and incoming-call alerts are not configured.
During a call, each participant can turn their camera on or off; camera
permission is requested when the camera is enabled.

## AI video creation

1. In Supabase SQL Editor, run the latest [`supabase/schema.sql`](./supabase/schema.sql)
   to create the private AI video job table and reservation function.
2. Create a Runway Dev project and add credits. The current Gen-4 Turbo price is
   listed at about $0.05 per second; the app generates five-second clips and
   limits each account to three requests per 24 hours.
3. Add `RUNWAYML_API_SECRET` in Supabase **Project Settings → Edge Functions →
   Secrets**. Never put this API key in the mobile app or source control.
4. Deploy the server function with
   `npx supabase functions deploy runway-video`.
5. Build and install a new native app to include the image picker and video
   playback modules.

The app sends the selected photo and prompt to Runway for processing. Users
must confirm they have permission to use everyone identifiable in the photo.
Generated clips are labeled as AI-generated in the app, and the creator screen
links to Runway as required by its API terms.

## Install on Android

The `preview` profile in [`eas.json`](./eas.json) creates an installable APK.
To build it, use a terminal at the project root:

1. Sign in to Expo with `npx eas-cli@latest login`.
2. Run `npx eas-cli@latest build:configure` and follow the prompts to link this
   app to an Expo project.
3. Run
   `npx eas-cli@latest build --platform android --profile preview`.
4. Open the build link on your Android phone and install the APK.

Expo Build uploads the project source to Expo's cloud build service. Only run
the cloud build if you are comfortable with that. The Android package ID is
`com.gatdetdiewgach.groupsmeeting`; keep it stable once you publish the app.

Groups created before authenticated ownership was introduced may have no
recorded owner. Joining such a group does not transfer ownership. To assign an
owner to a legacy group, an administrator must update its `owner_id` to the
intended Supabase user ID and add that user to `group_members` with the `owner`
role in the SQL Editor.

## Features

- Create and join Church or University groups with shareable codes.
- Chat with group members using text messages. The latest 100 messages are
  shown, and the chat refreshes every eight seconds while open.
- View account email and update your profile display name.
- Save memberships and restore sign-in on Android and iOS. Web requires signing
  in again after closing the browser.
- Leave groups as a member; delete groups as the owner.
- Schedule, edit, and cancel your own upcoming group meetings. Meeting dates
  and times are entered in the device’s local timezone.
- Set an optional local reminder one hour before an upcoming meeting on
  Android or iOS. Reminders are saved only on that phone; other group members
  need to set their own reminders. Notification permission is requested only
  when you choose to set one.
- See other signed-in group members who are online and join a shared group
  audio room from the mobile app.
- Enable audible chat-message alerts while the app is open.

Group records are accessed through authenticated database functions. App
clients cannot read the database tables directly.
