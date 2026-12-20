# Getting started on Windows

## Local site

Use a current Chrome browser with hardware acceleration, Git, and Node.js 24 LTS or newer. The tested local environment used Node.js 26.15 and pnpm 11.25. Open the extracted project folder in File Explorer, right-click a blank space and select **Open in Terminal**. The folder should contain package.json, app, components and public. Use a short path such as C:\Projects\omio if Windows reports long paths.

```powershell
node --version
npm.cmd install --global pnpm@11.25.0
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

Go to http://localhost:3000. Stop with Ctrl+C. On a phone the initial still is a light preview. Choose Enter showroom for 3D or Browse without 3D for the portfolio. On desktop the showroom opens on its own. Make a short left drag to orbit, use the color dots and scroll for cards. Click the truck or Enter world to play. Music starts after loading. Browsers that require an interaction start it on the first tap, click or keypress. Press M or use the sound control to mute or resume. Mute persists on reload. In the world use WASD or arrows, Shift for boost, X to drift, H for the horn, Space to jump or read, R to reset. Use the joystick on touchscreens. Click the cat three times for Spark. Auto tour visits all projects then the skills pad. Manual steering cancels the route.

## Try editing before setup

Open http://localhost:3000/admin when no Supabase variables are set. **Try local editor** appears only on localhost or 127.0.0.1. It stores drafts in this tab's session storage and cannot publish or access server data. Use Export for a durable JSON copy. Use Import after connecting. Click Drive to switch the inspector camera to the physics scene. In Effects, Parts adds selectable-part labels to the showroom. Changes in this tab are isolated from other visitors.

## Existing production site

The deployed site has a dedicated database. Skip to [First admin](#first-admin). The migration below is only for a **new** installation. The public repository contains no live secrets. Never copy production secrets into pull-request settings.

## Connect a dedicated Supabase project

Use a new or empty project belonging to you. Avoid an unrelated production database. In the Supabase dashboard open **SQL Editor**, create a query, paste the entire migration below and run it once. This creates tables, closed RLS, server functions and the public media bucket. Save its name in your deployment log. When using the CLI migration workflow instead, apply it only once and keep its migration history.

```powershell
Get-Content -Raw .\supabase\migrations\202612200001_drive.sql | Set-Clipboard
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
notepad .env.local
```

Fill the file with the project URL, browser publishable key and server secret from the dashboard Connect / API Keys settings. Keep the secret key and bootstrap token out of NEXT_PUBLIC variables. The final two values must be independent random strings. In modern PowerShell, run this twice and paste one result into each private setting. Never paste these values into chat.

```powershell
$bytes = New-Object byte[] 32
$generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$generator.GetBytes($bytes)
[Convert]::ToBase64String($bytes) | Set-Clipboard
$generator.Dispose()
```

- NEXT_PUBLIC_SUPABASE_URL holds the project URL.
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds the publishable key.
- SUPABASE_SECRET_KEY holds the server secret with service-role privileges.
- ADMIN_BOOTSTRAP_TOKEN is consumed logically by a one-row claim in the database.
- ANALYTICS_SALT is the second random value. Keep it stable.

Restart the dev server after changing variables. Production needs a new build. In Supabase Authentication enable Email with confirmation and TOTP verification and enrollment. Set the Site URL to https://3d-portfolio-sand-beta.vercel.app. Allow the exact /admin and /courses redirects on that domain and on http://localhost:3000. Use production environment variables on the production project only.

### First admin

1. Visit /admin and choose **Set up the first admin**. This link appears only if the database and private setup key are configured and the database has no owner claim.
2. With the default [Supabase mailer](https://supabase.com/docs/guides/auth/auth-smtp), use your Supabase team email. Register with your email and a unique password of at least 12 characters. Confirm your email. Return to /admin and sign in using the password.
3. Scan the QR code with your authenticator app. Supply its six-digit code and the private ADMIN_BOOTSTRAP_TOKEN in the owner setup section. Select **Verify and open dashboard**. Never send the setup key or your QR code in chat.
4. Remove ADMIN_BOOTSTRAP_TOKEN from Vercel and any local environment after setup, then redeploy. The database allows the claim only once. Future sign-ins use a password and authenticator. A member signing up on /login receives no admin rights.

The owner can grant editor access to an existing email/password account in Team. Editors cannot publish or manage roles.

The server uses Supabase Auth to check user identity and MFA assurance on every private request. Reference [Supabase MFA](https://supabase.com/docs/guides/auth/auth-mfa), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Data API guidance](https://supabase.com/docs/guides/api/securing-your-api). Keep Auth rate limits enabled, especially on login and sign-up. Access the owner account only from trusted devices.

Before inviting other users, configure a custom SMTP sender in Supabase. Password and email-link sign-in use the same confirmed account. The UI enables social buttons based on the Supabase provider settings. Enable Google, GitHub and Facebook under Authentication → Providers. Register each app with its provider using the callback shown by Supabase, usually https://YOUR_PROJECT.supabase.co/auth/v1/callback. Store the client IDs and client secrets in Supabase. Test each in a private browser with a non-admin user. Guest access covers all pages other than member lessons and administration.

## Content and publication

Edit Profile, Title, Camera and the other groups. Save draft creates a version. History restores a version to the form. Publish commits a snapshot for visitors. Allow the shared cache roughly 40 seconds and refresh. The Content tab edits projects, skills, cards, slides, props, models, media and lessons. Position is a sort key. The slide with the same sorted index supplies a project's reading panel. Supply fully qualified HTTPS links or site paths. Use the image field for photos. Uploaded MP3 and GLB URLs go into Link. Copy a media URL into Music file or Sprite to override the defaults. Use a 320 × 56 pixel transparent sprite sheet with ten 32 × 28 cells per row and two character rows.

Uploads are public by URL. Use private distribution for paid or confidential lesson materials. Do not upload private data. Static props need simple, self-contained GLBs with triangles, no external dependencies, no embedded images, skins, animation or extensions. Keep below 15,000 triangles and 1.5 MB per model. PNG, JPEG, WebP and MP3 uploads have a 4 MB limit. Use prop position 0 to replace the bowling ball, 1 for the football, 2 for the whistle and 3 for the ramp. Other prop positions add dynamic objects. Model entries rise near the perimeter. The low tier uses the first two imported entries, desktop the first five. The visual project starts with three working demonstrations. Replace their titles, links and artwork together.

## Test and run in production mode

Stop the development server first. The test gate starts its own local server on port 3889. Keep that port free. The checked-in browser tests expect the initial demo content. Use an isolated checkout without production variables for repeatable fixture tests.

```powershell
pnpm.cmd lint
pnpm.cmd typecheck
pnpm.cmd test
node scripts/asset.mjs
node scripts/db-test.mjs --types
pnpm.cmd gate final
pnpm.cmd exec lhci autorun
pnpm.cmd start
```

Use /?stats for live metrics. Lighthouse starts its own temporary server on 3000. Its reports stay in .lighthouseci. After a content change, review the screenshots rather than reusing old scores. To regenerate the mobile still from a production build run the following in one terminal, then run the second command in another terminal in this folder.

```powershell
pnpm.cmd start -p 3912 -H 127.0.0.1
node scripts/poster.mjs
```

## GitHub and Vercel

The public source is [robiul-hassan-omio/3d-portfolio](https://github.com/robiul-hassan-omio/3d-portfolio). Clone the public repository for further work. Keep keys, local environment files and private reference boards out of Git. The live deployment is [3d-portfolio](https://3d-portfolio-sand-beta.vercel.app). The production command from the project root is `npx vercel --prod --scope alu-gang`. Verify the linked project is `robiul-hassan-portfolio`. Set private variables in the Vercel project settings, then redeploy after any change. Do not expose the production database to preview builds.
