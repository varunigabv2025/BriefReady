# BriefReady Core V4 verification

> Historical milestone record. Counts, source identifiers, feature/branch status and limitations below refer to that milestone, not the integrated production candidate. See [current production verification](PRODUCTION_VERIFICATION.md) for the current baseline and outstanding checks.

## Local automated checks

| Check | Actual result |
|---|---|
| `npm test` | Passed: 84 tests across 3 files. Provider-facing unit tests use a mocked Gemini SDK. |
| `npm run check` | Passed: TypeScript completed with no diagnostics. |
| `npm run lint` | Passed: configured Biome checks completed on 29 files. |
| `npm run build` | Passed: Vite produced the single-file frontend at `dist/index.html`. Existing non-fatal Zod annotation warnings appeared during bundling. |
| Frontend and contracts | The existing 3D frontend and design were preserved. The seven intelligence engines and shared integration contracts remain in place; no Dharsitha implementation was imported or wired. |

These are local software checks. Mocked provider tests do not constitute live API verification or an accuracy result.

## Credentialed live Gemini results

Both commands below ran locally with the private environment configuration. The API key was not printed. The eligible account listed the chosen model with `generateContent` support. The local model is `gemini-3.5-flash-lite`, Google's recommended replacement after the older `gemini-2.5-flash` endpoint responded that it was no longer available to new users.

| Command | Actual result |
|---|---|
| `npm run gemini:smoke` | Exit 0. Plain-text preflight passed; structured Gemini request passed; extraction returned 3 raw / 3 exact / 3 corroborated claims; 0 failures. |
| `npm run gemini:audit` | Exit 0. Plain-text preflight and structured extraction passed; all 7 engine assertions passed; all 5 media fixtures passed; 0 failures. |

The audit used the bundled synthetic media fixtures, not client recordings:

| Fixture | Live result |
|---|---|
| `exclusion.png` | Passed; expected exclusion text returned and review gate enforced. |
| `exclusion.jpg` | Passed; expected exclusion text returned and review gate enforced. |
| `museum.wav` | Passed; expected weekly-digest phrase returned and review gate enforced. |
| `museum.mp3` | Passed; expected weekly-digest phrase returned and review gate enforced. |
| `gallery.mp4` | Passed; expected gallery-hours phrase returned and review gate enforced. |

The seven live audit assertions were EvidenceLock, ScopeGraph, SmartClarify, ClarifyLoop, ScopeGuard, AcceptanceForge, and Verified Handover Pack. They exercise deterministic local engines on a Gemini-seeded fictional case, including a simulated reviewer decision for that synthetic fixture.

## HTTP 400 root cause and fix

The original structured request used the Gemini Developer API through `@google/genai` at `https://generativelanguage.googleapis.com`, with `responseMimeType: application/json` and a Zod-generated `responseJsonSchema`. Google returned HTTP 400 with this detailed message:

> The specified schema produces a constraint that has too many states for serving.

The submitted schema included long array bounds (such as `maxItems: 200`), string length bounds (`minLength`/`maxLength`), and an integer lower bound. Google rejected the complexity before extraction. The fix removes generation constraints that expand the provider schema state space while preserving required fields, types and enums. The complete Zod schema still validates every returned value locally, so provider simplification does not relax application-side validation.

The configured `gemini-3.8-flash` was present in the eligible model list and advertised `generateContent`; one minimal text request succeeded. Later requests met temporary 503/high-demand responses and a timeout. The account-listed `gemini-2.5-flash` alternative returned HTTP 404 with Google's notice that it was no longer available to new users and recommendation to use `gemini-3.5-flash-lite`. The recommended model was verified with the minimal request, structured extraction, and full media/engine audit before being saved as the local model and default.

On provider HTTP errors, the CLI reports only Google's error message after redacting credentials, URLs, email addresses and phone numbers. It never prints request or response bodies or the API key.

## What these results do not establish

- The 84 automated tests are local tests; Gemini is mocked in provider unit tests.
- The live smoke confirms this account/model/endpoint/configuration worked for the tested requests at run time. It does not establish stable availability or general extraction quality.
- The five live media checks verify responses for bundled synthetic examples and the review gate. They are not a representative multimodal benchmark.
- No independent accuracy benchmark or held-out human-labelled evaluation was run for this verification. Do not interpret these results as a production accuracy or reliability claim.
- Gemini output can vary. Original user media are sent to the provider unmasked when consented. Always compare transcriptions and extracted evidence with the original source.

## Repeating verification

From the BriefReady project directory, run:

    npm ci
    npm run check
    npm run lint
    npm test
    npm run build

On the machine with the private `.env`, run `npm run gemini:smoke` followed by `npm run gemini:audit`. See [gemini.md](gemini.md) for configuration and usage limits. `npm run build` updates the standalone local browser preview at `dist/index.html`; `npm run dev` starts the local server for imports and persistence.
