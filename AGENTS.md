# AGENTS.md

Lock-N-Drop is a static React app that sends files browser to browser over WebRTC (PeerJS).
The sender gets a 4-character code, link or QR code; the receiver's browser downloads the files.
There is no backend, database, login, router, state library or env variable.

## Commands

Use Bun. `bun.lock` is the only lockfile; do not create `package-lock.json`.

- Install: `bun install`
- Dev server: `bun dev`
- Build: `bun run build` (does not check types)
- Lint: `bun run lint`
- Type check: `bunx tsc -p tsconfig.app.json && bunx tsc -p tsconfig.node.json`
  - Plain `bunx tsc` checks nothing, because the root `tsconfig.json` has `"files": []`.
  - `bunx tsc -b` leaves `*.tsbuildinfo` files that are not gitignored.
- Tests: none exist, and there is no test runner. Ask before adding one.

## Folder map

- `src/App.tsx`: page layout, the `mode` state (`select` / `send` / `receive`), URL and `sessionStorage` handling
- `src/components/`: UI components, one main component per file
- `src/hooks/useFileTransfer.ts`: all session state; the only code that uses the service
- `src/services/FileTransferService.ts`: PeerJS, chunking, acknowledgements, reconnect
- `src/types/index.ts`: types shared by the UI and the hook
- `src/utils/`: small pure or DOM helpers
- `public/`: files copied unchanged into the build

Where new code goes:

- New UI: `src/components/`. New screen: a new `AppMode` value in `src/App.tsx`, not a router.
- New network behavior: the service, exposed through a `TransferHandlers` callback, then the hook.
- Components must not import PeerJS or the service.

## Conventions

- Components are named exports typed `React.FC<Props>`, with the props interface above. Copy `src/components/Toast.tsx`.
- The service reports through callbacks and never imports React. Copy `onFileStarted` in the service and the hook.
- Update session state with the `setSession((prev) => ...)` form and return `prev` when it is null. Copy `onProgress` in `src/hooks/useFileTransfer.ts`.
- Style with Tailwind classes in JSX. Global rules go in `src/index.css`.
- Use `lucide-react` for icons. It has no brand icons since v1; copy the inline GitHub SVG in `src/App.tsx`.
- `src/` uses double quotes, semicolons and 2-space indent. No formatter is configured, so do not reformat code you did not change.
- Commit messages follow Conventional Commits (`feat:`, `fix:`, `refactor:`). Commit or push only when asked.

## Vite and Tailwind

- `vite.config.ts` has two plugins, `react()` and `tailwindcss()`. No aliases, proxy or custom build options. Use relative imports.
- Build output is `dist/` (gitignored).
- Tailwind is v4 and configured in `src/index.css`. Do not add `tailwind.config.js`, `postcss.config.js` or `autoprefixer`.
- Keep element-wide rules (`*`, `input:focus`) inside `@layer base`. Outside a layer they override every Tailwind class.
- Keep the custom `hover` variant in `src/index.css`. Without it, the button that removes a file never appears on touch screens.
- `space-y-*` sets a bottom margin, and an `mb-*` class on a child replaces that gap instead of adding to it.
- The app is always dark: `src/App.tsx` adds the `dark` class on mount.

## Gotchas

- Keep `typescript` below 6.1 until `typescript-eslint` supports newer versions.
- The React lint rules reject calling `setState` directly in an effect. Use a lazy `useState` initializer, as `readSharedCode` does in `src/App.tsx`, or an event handler.
- `connectionStatus` is a plain string. `STATE_ERRORS` in the hook turns `failed`, `reconnecting` and `disconnected` into an error banner; every other state clears the banner.
- Progress takes two paths. The sender updates files by index through the `sendFile` callback; the receiver updates by `fileId` through `onProgress`.
- The sender starts automatically 500 ms after connecting, from an effect in `src/App.tsx`. Changing `session.status` values can break this.
- `sessionStorage` key `lnd_sender_code` stops a sender who reloads from joining their own session.
- Any path except `/` and `/index.html` renders `NotFound`.
- The receiver keeps each whole file in memory, so do not claim unlimited size in new text.
- Encryption is WebRTC's built-in DTLS. There is no AES code in the app, although the header tooltip says so.
- Signaling uses the public PeerJS server, so testing a transfer needs internet access.

## Ask before changing

- The transfer format or peer IDs in `FileTransferService.ts`: message types, the chunk layout (4-byte little-endian metadata length, JSON metadata, bytes), the `LND-` prefix and the 4-character code. Tabs on an older version must still work with a newer one.
- Custom STUN/TURN servers. Support was added in `fbf0da1` and reverted in `0a1331e`.
- Legal text in `src/components/LegalModals.tsx`, and security claims in the UI or README.
- Hosting and domain. The live site is https://lockndrop.asimx.site (no `www`) on Vercel, which ignores `public/.htaccess`. The URL is repeated in `index.html`, `package.json`, `README.md` and `public/`; change all of them together.

Never edit `bun.lock`, `dist/` or `node_modules/` by hand.

## Known bugs

Do not copy these patterns, and do not fix them as a side effect of other work.

- A code with no sender shows "Connection failed" and hides the code inputs. `joinSession` resolves `true` before it reaches the sender.
- After one completed transfer, the sender does not return home by itself after the next one. `endSession` clears the completion callback, and `App.tsx` sets it only on mount.
- Received files with the same name are all marked complete together, because `onFileReceived` matches by name.

## Keep this file current

After a major change, update this file in the same change, without being asked. Major means any of these:

- A command, dependency major version, build plugin or config file is added, removed or replaced.
- A folder, service, hook or screen is added, moved or removed.
- The transfer format, session flow, hosting, env variables or test setup changes.
- A known bug above is fixed (delete its entry), or a new gotcha is found.

Edit or delete the lines that became wrong instead of adding a change log. Skip small fixes, styling and copy changes. Check new lines against the code, and keep the file under 150 lines.

## Done checklist

- [ ] `bun run lint`
- [ ] `bunx tsc -p tsconfig.app.json && bunx tsc -p tsconfig.node.json`
- [ ] `bun run build`
- [ ] For changes to the service, hook or `App.tsx`: send a file between two browser windows and open the received file.
- [ ] For styling changes: check phone width and desktop width.
- [ ] After a major change: `AGENTS.md` is updated.
- [ ] `git status` shows only files you meant to change.
