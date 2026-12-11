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

Group records are accessed through authenticated database functions. App
clients cannot read the database tables directly.
