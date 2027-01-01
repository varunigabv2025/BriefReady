# Run the credentialed Gemini checks

Use the terminal on the computer where your private .env is available. Run from the BriefReady folder containing package.json. The repository includes .env.example with configuration defaults and no private credential values. If the private file already exists, keep it and leave it out of the ZIP.

    npm ci
    npm run gemini:smoke
    npm run gemini:audit

The smoke command first makes a minimal plain-text Gemini request, then checks structured extraction plus corroboration of the payment exclusion. The full audit also runs the seven core engines on the returned extraction and sends five bundled synthetic fixtures covering PNG, JPEG, WAV, MP3 and MP4. These requests can use quota. The fixtures contain no client data. The expected words are compared after the response returns. The original media remain available for manual comparison. The audit exercises the local, deterministic downstream engines using model-derived evidence and an explicit simulated reviewer decision only on the known synthetic fixture.

The commands print a constrained model identifier, statuses and counts. They omit tokens, raw claims and media transcripts. On provider HTTP errors, they may include Google's error message after stripping credentials, URLs, email addresses and phone numbers; request and response bodies are never printed. Exit 0 means all executed checks passed. Exit 1 indicates at least one failed check. Exit 2 means the key was missing from that process and no provider request was sent. A completed smoke check does not measure accuracy or replace independently labelled evaluation.

For optional custom media use `npm run gemini:smoke -- ./sample.png ./sample.wav ./sample.mp4`. Use your own short, non-sensitive files under 5 MB. The originals are sent to the provider unmasked. The custom-media check verifies structured response and the review gate. Check the actual wording against the original in the Evidence inspector.

The previously recorded credentialed Windows audit is in [intelligence verification](INTELLIGENCE_VERIFICATION.md). It has not been independently repeated against the exact application commit published in PR #2; local mocked/unit and HTTP checks do not establish live provider success. See [production verification](PRODUCTION_VERIFICATION.md).

## Private configuration

Keep GEMINI_API_KEY in the local .env in the project root or the server's private environment. In Windows PowerShell an initial copy can be made with `Copy-Item .env.example .env`. Never overwrite a configured file with the template. Use GEMINI_MODEL to select a Gemini model available for your project and input modes. The default is gemini-3.5-flash-lite. If you need a key, use the [Google AI Studio API keys page](https://aistudio.google.com/apikey).

A 400 refers to rejected request parameters, content or model compatibility. A 401 or 403 refers to credential, project or access issues. A 404 can indicate model or endpoint access. A 429 can indicate quota or throttling. Timeouts, connection failures and schema validation errors are reported separately. HTTP diagnostics retain only Google's error message and redact credentials, URLs and common personal data; they never print request/response bodies or the API key. Never send the .env file, an API key, or verbose HTTP traces.

Run `npm run dev` from the same terminal for the local server at http://127.0.0.1:5173/. Choose Start a project brief and opt in at intake. Cloud consent applies to that investigation, and analysis can fall back to local rules with a safe diagnostic. The standalone preview is offline.

[Google Gemini structured output documentation](https://ai.google.dev/gemini-api/docs/structured-output)
