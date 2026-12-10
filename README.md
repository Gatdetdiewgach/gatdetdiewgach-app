# gatdetdiewgach-app

## Shared groups

Group creation and joining use Supabase. To connect the app:

1. Create a Supabase project.
2. In the Supabase SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql).
3. Copy the project URL and publishable (or legacy `anon`) key into
   [`config/supabase.ts`](./config/supabase.ts).
4. Restart the Expo development server and try creating a group. Share its
   generated code; people can enter that code on another phone to join.

Only the publishable/`anon` key belongs in the app. Never put a Supabase
`service_role` key in mobile code. The database only allows group access through
the create/join functions; tables are not directly readable by app clients.
