# CLAUDE.md — cinx-mobile

The learner's mobile app: a client of the cinx gateway, like cinx-web. Expo SDK 58, React Native 0.88
(New Architecture), TypeScript, Expo Router, NativeWind 5 (Tailwind 4), TanStack Query, i18next.
`AGENTS.md` holds Expo's own rules (versioned docs first, `npx expo install` for native packages).

## Folders

| Path | What |
|---|---|
| `src/app/` | Routes only (Expo Router), each a one-line re-export of a screen in `src/features/`. Signed-in routes live in `(app)/`, the tabs in `(app)/(tabs)/`. Typed routes are off |
| `src/shared/ui/index.tsx` | The primitives: Screen, Button, Card, Sheet, states, `colors` for icon props; `Chip` and `Notice` in `chip.tsx`/`notice.tsx` beside it |
| `src/shared/i18n/index.ts`, `src/shared/i18n/mobile/` | Written here: i18next setup, and the app-only namespaces (`mApp`, `mLearn`, `mEngage`, `mShop`, `mAssistant`, `mCampus`, `mAuth`) |
| `src/features/<name>/` | One folder per journey: screens, components, hooks |
| `src/shared/api`, `src/shared/types`, `src/shared/i18n/{vi,en}` | **Copied from cinx-web.** Never edited here: change cinx-web, then `pnpm sync:shared` |
| `src/shared/api/idempotency.ts`, `src/shared/config/env.ts` | Written for React Native; the sync script leaves them alone |
| `src/shared/query/` | `keys.ts`: query-key factories (`invalidatePathChange` is in `src/features/paths/data.ts`); `course-queries.ts`: the shared course progress and last-activity queries |
| `src/shared/lesson-kinds.ts` | Written here: a lesson kind's icon (`LESSON_KIND_ICON`) and `lessonMinutes`; no screen keeps its own map |
| `src/features/cart/format.ts` | The one `formatVnd` / `formatNumber` (engine-independent); the date locale comes from `localeOf()` in `src/shared/i18n/index.ts` |
| `src/styles/tokens.css` | Generated from cinx-web's `globals.css` by `pnpm sync:tokens` |
| `src/global.css` | Tailwind and NativeWind imports, and the font families (one per weight) |
| `scripts/` | `sync-shared.mjs`, `sync-tokens.mjs` |

## Doing X → read Y

- A new screen or a stack rule (sign-in, tokens, lists, push, releases) → `~/Src/.claude/skills/feature/references/mobile-checklist.md`
- What a screen must do → `~/Src/docs/2-product/features/mobile-app.md`, then the feature's own spec
- A type or an API call is wrong → fix it in `cinx-web/src/shared`, read the DTO in `cinx/` first
- Copy → `cinx-web/docs/ux-writing.md`; strings come from i18n, `vi` first

## Rules

- The app calls only the gateway. Nothing secret in the bundle: `EXPO_PUBLIC_*` is public.
- Colours, type sizes and radii come from the tokens (`bg-brand`, `text-fg`, `rounded-md`), never a hex value in a screen.
- A font weight is a family: `font-sans-semibold`, not `font-sans font-semibold`.
- Rows on a surface are an inset grouped list: `ListGroup` / `ListItem` / `Hairline` from `shared/ui`, no outline on
  the group, the hairline from the text to the right padding. In a sheet, `ListGroup plain`. Insets are in dp with a
  14dp rem (`px-4` is 14, `size-8` is 28).
- Tab screens scroll under the floating tab bar: `Screen` pads for it; a screen with its own list adds `useTabBarInset()`.
- A value that depends on state goes in `style` (or the variants get different `key`s): react-native-css can keep a
  class after a re-render drops it from `className`.
- Native directories (`ios/`, `android/`) are generated; configure through `app.json` and config plugins.

## Check a change

```bash
pnpm typecheck
pnpm lint
pnpm sync:check        # the copied code and tokens still match cinx-web
npx expo export --platform ios --platform android --output-dir /tmp/cinx-mobile-export   # both bundles build
```

Say in the hand-over whether a change is JavaScript only (EAS Update can ship it) or touches a native
dependency (a new binary is needed).
