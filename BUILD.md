# Trap Quest — Build & Distribution Guide

Trap Quest is a retro trap-platformer with 99 levels, built with Next.js + HTML5 Canvas. The same codebase can be deployed as a **web app**, a **native Windows desktop app** (via Tauri), and as a **Steam release** (with achievements + cloud saves).

---

## 🌐 Web Build (default)

```bash
bun install
bun run dev          # dev server at http://localhost:3000
bun run build        # production build
```

---

## 🪟 Native Windows Build (Tauri)

The game can be packaged as a true Windows `.exe` + MSI installer using [Tauri 2](https://tauri.app/). The app runs in a WebView2 window (Edge Chromium engine on Windows) — same code, native shell, persistent file-system storage.

### One-time setup

**Install Rust** (if not already installed):

```bash
# Linux/macOS:
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
source "$HOME/.cargo/env"

# Windows: download and run https://win.rustup.rs/x86_64
```

**Install Tauri CLI** (already in `package.json`):

```bash
bun install
```

**Add the Windows Rust target** (for cross-compilation, if needed):

```bash
rustup target add x86_64-pc-windows-msvc
```

### Local development (with hot-reload)

```bash
bun run tauri:dev
```

This starts the Next.js dev server and launches a native window pointing at `http://localhost:3000`. Edits to source files hot-reload inside the native window.

### Building the Windows .exe

**Option A — Build on Windows itself** (recommended, easiest):

```bash
# On a Windows machine:
git clone <your-repo>
cd trap-quest
bun install
bun run tauri:build
```

Output goes to `src-tauri/target/release/bundle/`:
- `msi/Trap Quest_1.0.0_x64_en-US.msi` — MSI installer (per-machine)
- `nsis/Trap Quest_1.0.0_x64-setup.exe` — NSIS installer (per-user, smaller)
- `trap-quest.exe` — standalone executable

**Option B — Build via GitHub Actions** (cross-platform authors):

Push to `main` or create a tag `v1.0.0`. The workflow in `.github/workflows/build-windows.yml` runs on a `windows-latest` runner and produces signed artifacts downloadable from the Actions tab. Tag pushes create a draft GitHub Release with the `.exe` + `.msi` attached.

> ⚠ **Linux cannot produce Windows Tauri binaries directly** because Tauri's Linux build requires GTK development libraries and produces Linux binaries, not Windows ones. Use GitHub Actions with a Windows runner (or a Windows VM) for cross-platform builds.

### WebView2 dependency

Tauri on Windows requires the **WebView2 Runtime** (Edge Chromium engine). On Windows 11 it's preinstalled; on Windows 10 it usually is. The MSI/NSIS installer produced by `tauri build` will auto-download the WebView2 bootstrapper if missing.

---

## 🎮 Steam Integration (optional)

The game has built-in Steam support for **achievements** and **Steam Cloud save sync**. When built without Steam, every Steam call gracefully degrades to a no-op and the game uses `localStorage` only.

### Architecture

| Layer | File | Purpose |
|---|---|---|
| Rust host | `src-tauri/src/lib.rs` | Holds the `steamworks::Client`, exposes `steam_*` commands to JS |
| JS bridge | `src/lib/steam/bridge.ts` | Detects Tauri/Steam, maps internal achievement IDs → Steam API IDs |
| Storage layer | `src/lib/game/storage.ts` | Mirrors every `localStorage` save to Steam Cloud |
| UI wiring | `src/app/page.tsx` | Calls `unlockSteamAchievement()` alongside each local achievement unlock |

### One-time Steamworks setup

1. **Get a Steamworks partner account** at https://partner.steamgames.com/ (one-time $100 fee).
2. **Create a new app** on Steamworks — note the App ID.
3. **Download the Steamworks SDK** from the partner dashboard (`sdk.zip`).
4. **Configure Steam Cloud** in the partner dashboard:
   - App → Steam Cloud → Enable Steam Cloud
   - Add these 5 files with a 1 MB quota each:
     - `trapquest_stats.json`
     - `trapquest_settings.json`
     - `trapquest_highscores.json`
     - `trapquest_progress.json`
     - `trapquest_achievements.json`
5. **Configure achievements** in the partner dashboard with these exact API IDs (each must match `STEAM_ACHIEVEMENT_MAP` in `src/lib/steam/bridge.ts`):

   | Internal ID | Steam API ID | Display name |
   |---|---|---|
   | first_level | ACH_FIRST_LEVEL | Erster Schritt |
   | level_10 | ACH_LEVEL_10 | Zehner-Club |
   | level_25 | ACH_LEVEL_25 | Viertel-Century |
   | level_50 | ACH_LEVEL_50 | Halbzeit |
   | level_75 | ACH_LEVEL_75 | Dreiviertel-Meister |
   | level_99 | ACH_LEVEL_99 | Trap Master |
   | speed_run | ACH_SPEED_RUN | Speedrunner |
   | boss_reached | ACH_BOSS_REACHED | Erster Boss |
   | boss_t5 | ACH_BOSS_TIER_5 | Boss-Tier 5 |
   | boss_t9 | ACH_BOSS_TIER_9 | Boss-Tier 9 |
   | hunter_first | ACH_HUNTER_FIRST | Erste Begegnung |
   | hunter_caught | ACH_HUNTER_CAUGHT | Erwischt! |
   | hunter_escape | ACH_HUNTER_ESCAPE | Entkommen |
   | hunter_survivor | ACH_HUNTER_SURVIVOR | Überlebenskünstler |
   | coin_100 | ACH_COINS_100 | Münzsammler |
   | coin_500 | ACH_COINS_500 | Münzbaron |
   | coin_save_300 | ACH_COIN_BANK_300 | Spare in der Zeit… |
   | gem_50 | ACH_GEMS_50 | Edelstein-Jäger |
   | powerup_10 | ACH_POWERUPS_10 | Power-Up-Profi |
   | shield_save | ACH_SHIELD_SAVE | Gerade noch! |
   | skin_equipped | ACH_SKIN_EQUIPPED | Skin-Showcase |
   | complete_normal | ACH_COMPLETE_NORMAL | Trap Quest durchgespielt |
   | complete_hard | ACH_COMPLETE_HARD | Trap Quest durchgespielt (Schwer) |
   | complete_insane | ACH_COMPLETE_INSANE | Trap Quest durchgespielt (Wahnsinn) |

6. **Place the SDK locally** for building:
   ```
   src-tauri/
   ├── steam_appid.txt              # contains your App ID (e.g. "480")
   ├── steam_sdk/
   │   └── sdk/                     # unzipped Steamworks SDK
   └── lib/
       ├── steam_api64.dll          # from sdk/redistributable_bin/win64/
       └── steam_api64.lib          # from sdk/lib/public/win64/
   ```

### Building with Steam

```bash
bun run tauri:build:steam
# Equivalent to: tauri build -- --features steam
```

For a debug Steam build:

```bash
bun run tauri:build:steam -- --debug
```

### Steam build via GitHub Actions

The workflow in `.github/workflows/build-steam.yml` runs on a Windows runner, unpacks the Steamworks SDK from a base64-encoded repo secret, builds with `--features steam`, and (optionally) uploads the result to Steam via SteamPipe.

**Required repo secrets:**

| Secret | Description |
|---|---|
| `STEAM_SDK_ZIP` | Base64-encoded ZIP of the Steamworks SDK `sdk/` folder |
| `STEAM_APP_ID` | Your Steam App ID (numeric) |
| `STEAM_USERNAME` | Steamworks builder account username (only needed for upload) |
| `STEAM_PASSWORD` | Steamworks builder account password (only needed for upload) |
| `STEAM_CONFIG_VDF` | Base64-encoded `config.vdf` from Steamworks SDK (only needed for upload) |

To base64-encode the SDK ZIP on macOS/Linux:

```bash
base64 -i steam_sdk.zip -o steam_sdk.b64
# Then copy the contents of steam_sdk.b64 into the GitHub repo secret
```

To base64-encode the SDK ZIP on Windows:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("steam_sdk.zip")) | Out-File steam_sdk.b64
```

---

## 📦 Project structure

```
trap-quest/
├── src/
│   ├── app/                     # Next.js App Router (just /)
│   │   ├── layout.tsx
│   │   └── page.tsx             # State machine for all screens
│   ├── components/game/         # React UI components (menu, modals, etc.)
│   ├── lib/
│   │   ├── game/                # Game engine (engine, levels, renderer, storage, audio)
│   │   └── steam/               # Steam integration bridge (Tauri ↔ JS)
│   └── ...
├── public/                      # Static assets (logo, favicon)
├── src-tauri/                   # Native Rust shell (Tauri 2)
│   ├── src/
│   │   ├── main.rs              # Binary entry point
│   │   └── lib.rs               # Tauri host + Steam integration
│   ├── capabilities/            # Tauri 2 permission capabilities
│   ├── icons/                   # Generated app icons (PNG/ICO/ICNS)
│   ├── Cargo.toml               # Rust dependencies (steamworks optional)
│   ├── tauri.conf.json          # App metadata, window, bundle config
│   └── build.rs                 # Tauri build script
├── .github/workflows/
│   ├── build-windows.yml        # Plain Windows build (no Steam)
│   └── build-steam.yml          # Steam-enabled build + optional upload
├── next.config.ts               # Next.js config (output: 'export' for Tauri)
└── package.json
```

---

## 🚀 Distribution checklist

Before publishing a Steam release:

- [ ] App ID configured in `src-tauri/steam_appid.txt`
- [ ] Steamworks SDK placed in `src-tauri/steam_sdk/sdk/`
- [ ] `steam_api64.dll` and `.lib` in `src-tauri/lib/`
- [ ] All 24 achievements configured in Steamworks dashboard with matching API IDs
- [ ] Steam Cloud enabled with the 5 save file paths
- [ ] `bun run tauri:build:steam` succeeds locally
- [ ] Game launches and Steam overlay appears (Shift+Tab)
- [ ] Achievement unlocks appear in Steam (test with `ACH_FIRST_LEVEL`)
- [ ] Cloud save syncs across two machines (install on PC A, sign in on PC B)
- [ ] Store page assets uploaded (capsule images, trailer, description)
- [ ] Build uploaded via SteamPipe (`workflow_dispatch` with `upload_to_steam=true`)

---

## 🔧 Troubleshooting

**`error: linking with link.exe failed`** — you're trying to build Steam on a non-Windows host. Steam SDK only ships Windows binaries. Use Windows or the GitHub Actions Steam workflow.

**WebView2 not installed** — on Windows 10 N editions, install the [Edge Runtime](https://developer.microsoft.com/microsoft-edge/webview2/). The Tauri MSI installer auto-handles this on normal Windows 10/11.

**`Package gdk-3.0 was not found`** — you're building on Linux without GTK dev headers. This only affects Linux builds (which we don't ship). Install with `sudo apt install libgtk-3-dev libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev` if you want to test Linux builds locally.

**Steam Cloud not syncing** — verify in the Steam client: Library → Right-click Trap Quest → Properties → Updates → Enable Steam Cloud. The first sync may take up to 60 seconds after app exit.

**Achievements not unlocking on Steam** — check the browser console (right-click → Inspect Element in dev builds). `[Steam] Tauri: yes, Steam: yes` should appear on startup. If Steam says `no`, the SDK wasn't found at build time or Steam isn't running.
