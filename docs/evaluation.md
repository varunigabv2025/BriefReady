# Reproduce an evaluation

Dharsitha’s reference dataset stays independently labelled using her development kit. This release does not include her cases, labels or measured scores. The gold arrays use the existing Benchmark shape. Keep development and held-out files separate and run one split at a time. Store private data outside the checkout or under an ignored directory such as private-data/. Write local results under evaluation-runs/ and keep the directory out of pull requests.

## Capture predictions

Run in BriefReady after npm ci. Create the ignored evaluation-runs directory before capturing outputs.

    npm run evaluate -- private-data/development.json evaluation-runs/new-development-run.json
    npm run evaluate -- private-data/held-out.json evaluation-runs/new-live-run.json --live-gemini

The second command sends the masked text of the designated cases to Gemini. Obtain dataset-owner permission before using this mode. Commands require a new output filename and create a private local file on filesystems supporting mode flags. Artifacts can contain source quotations and transcripts. Share them only with the designated reviewer.

The runner validates the dataset, refuses empty or mixed splits, and creates per-case artifacts with requirement claims, decisions, source coverage, proposed changes and regression findings. The live arm records raw Gemini, exact-only, semantic candidates and the full combined engine. Offline runs explicitly set live to null. Each artifact records dataset and implementation hashes, runtime version, model and live failures. A provider failure is marked failed and produces a nonzero exit. It is never scored as a successful fallback run. The identical inputs and rules are reproducible. Model outputs can vary.

## Independent scoring

1. Freeze the code, model ID, dataset hash, normalization rules and score procedure before opening the held-out data.
2. Map each arm's predictions to the same tag vocabulary. Raw and exact-only are extraction artifacts. Record only observations supported by that stage and report metrics without eligible output as unavailable. Review quote offsets, semantic support, coverage, decision relevance and scope changes independently. Do not copy gold tags as predictions.
3. Build an array with one joined row per case, using docs/benchmark.schema.json. Each row holds gold plus raw, exact, full and offline Observation objects. An unrun live arm is not a complete comparison. Score offline manually with evaluate(gold, offlineObservation) when running offline only.
4. Run `node --import tsx tests/evaluate.ts observations.json`. It prints per-case JSON lines. Report failures, sample size and denominators alongside any aggregate.

Example gold shape for orientation only

    {"id":"example-only","split":"development","request":"No payments.","requirements":["payment:excluded"],"decisions":["budget","date"],"expectedChanges":[],"regressions":[]}

The scorer uses set precision, recall and F1 for requirements, decisions and regressions. It computes citation validity, confirmation support, interpretation error, coverage and relevance from annotated Boolean arrays. Correct updates is the fraction of expected tags found. Unrelated counts unexpected changes. No denominator means null. A one-case smoke run is not a benchmark. The integrated Evaluation Lab accepts development-only gold and offline observations for exploratory per-case scoring; it does not run Gemini, verify annotation provenance or establish held-out accuracy. Independent benchmark results remain pending. See [current production verification](PRODUCTION_VERIFICATION.md).
