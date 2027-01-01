# VYBORA

**Feel Every Beat.** VYBORA is a cross-platform music app built with React, TypeScript, Vite, Supabase and Capacitor. The repository contains the web application and the Android project.

## Project links

- **Web app:** https://vybora-aditya-sharma121.vercel.app
- **GitHub repository:** https://github.com/aditya-sharma121/VYBORA
- **Android build workflow:** https://github.com/aditya-sharma121/VYBORA/actions/workflows/ci-android.yml

## Technology

- React 19 and TypeScript
- Vite 6
- Supabase JavaScript client for backend and authentication integration
- Capacitor 7 for the Android application
- Vitest and jsdom for tests
- Android native Media3 integration is maintained in the Android project

## Run locally

### Requirements

- Node.js 22 (recommended; used by the GitHub Actions workflow)
- npm
- Android Studio and Android SDK for local Android builds

### Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/aditya-sharma121/VYBORA.git
   cd VYBORA
   ```

2. Install dependencies:
   ```bash
   npm ci
   ```

3. Create a local environment file:
   ```bash
   cp .env.example .env
   ```

4. Set the Supabase project URL and public anon key in `.env`:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_PUBLIC_KEY
   VITE_APP_NAME=VYBORA
   ```

   Use the public anon/publishable key only in the client. **Never put a Supabase `service_role` key or other private secrets in frontend environment variables or commit them to Git.**

5. Start the development server:
   ```bash
   npm run dev
   ```

Vite prints the local development URL in the terminal.

## Available commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Run TypeScript project build and create the production web build |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run TypeScript type checking |
| `npm test` | Run the Vitest test suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run cap:sync` | Build the web app and sync it into the Android project |
| `npm run cap:open` | Open the Android project in Android Studio |

## Android

The Capacitor configuration uses:

- App ID: `app.vybora.music`
- App name: `VYBORA`
- Web build directory: `dist`

To sync the web build into the Android project:

```bash
npm run cap:sync
```

Then open the native project:

```bash
npm run cap:open
```

A new native Android APK is required when native Android code or bundled app files need to change. A web deployment alone does not automatically replace the bundled web assets inside an already-installed Capacitor APK unless a separately configured and tested remote-update mechanism is in place.

## Continuous integration and APK artifact

The GitHub Actions workflow `.github/workflows/ci-android.yml` runs on pushes to the `main` branch and can also be started manually. It:

1. Checks out the repository.
2. Installs dependencies with `npm ci`.
3. Runs `npm test`.
4. Builds the web app with `npm run build`.
5. Checks that the Supabase URL and anon key are configured.
6. Sets up Java and the Android SDK.
7. Runs `npx cap sync android`.
8. Builds a debug APK with Gradle.
9. Uploads the APK as the **VYBORA-Android-APK** workflow artifact.

To download an APK, open the [Actions workflow](https://github.com/aditya-sharma121/VYBORA/actions/workflows/ci-android.yml), select a completed run, and download the artifact named **VYBORA-Android-APK**. The workflow currently retains artifacts for 14 days.

The workflow expects the GitHub Actions repository secret `VITE_SUPABASE_ANON_KEY`. The Supabase URL is currently configured in the workflow file. Do not add private service-role credentials.

## Deployment

The web app is deployed at [vybora-aditya-sharma121.vercel.app](https://vybora-aditya-sharma121.vercel.app). Configure the same required public Supabase environment variables in the Vercel project settings before building.

A successful GitHub Actions APK build and a successful Vercel web deployment are separate checks. Confirm each in its respective dashboard.

## Security and configuration

- Keep `.env` out of version control.
- Never expose Supabase service-role keys in browser or Android client code.
- Configure database access with appropriate Supabase Row Level Security policies.
- Only upload or stream audio that you own or are licensed to distribute.
- Do not commit passwords, access tokens, signing keys or private credentials.

## License

See [LICENSE](LICENSE) for the repository's license terms.
