// The API may return a local-rule session (200) or refuse an AI reservation
// (429/503). Keep both reasons explicit without storing arbitrary server text.
export class AnalysisHttpFailure extends Error {
  constructor(readonly mode: string) {
    super('Analysis request unavailable')
  }
}

export function httpAnalysisFallback(status: number, error?: unknown, consent = true) {
  if (status === 403) return 'Analysis routing rejected • local rules'
  if (status === 404) return 'Analysis endpoint not found • local rules'
  if (status === 502) return 'Analysis gateway unavailable • local rules'
  if (status === 429)
    return error === 'AI request limit reached. Try again later.'
      ? 'Gemini request limit reached • local rules'
      : 'Analysis service rate limited • local rules'
  if (status === 504) return 'Analysis request timed out • local rules'
  if (status === 503 && consent) {
    if (error === 'AI processing is temporarily disabled.') return 'Gemini temporarily disabled • local rules'
    if (error === 'AI usage controls are unavailable. Try again later.') return 'Gemini usage controls unavailable • local rules'
    if (error === 'Gemini configuration unavailable') return 'Gemini configuration unavailable • local rules'
    return 'Gemini service unavailable • local rules'
  }
  return 'Service unavailable • local rules'
}

export function analysisMode(mode: string) {
  if (mode.startsWith('Google Gemini (')) {
    const empty = /• 0 model-checked/.test(mode)
    return {
      label: 'Live AI analysis',
      detail: empty
        ? 'Gemini ran and returned no supported suggestions. The findings shown come from local rules.'
        : 'Gemini checked source-backed suggestions alongside local extraction. Review any AI interpretation before confirming it.',
      live: true,
    }
  }
  const reason = /Analysis routing rejected/i.test(mode)
    ? 'The backend rejected the request. Check the deployed frontend origin and shared proxy configuration. '
    : /Analysis endpoint not found/i.test(mode)
      ? 'The analysis endpoint was not found. Check backend routing. '
      : /Analysis gateway unavailable/i.test(mode)
        ? 'The gateway could not reach the analysis backend. Retry after it wakes. '
        : /Gemini request limit reached/i.test(mode)
    ? 'BriefReady’s Gemini request limit was reached. Wait before retrying. '
    : /Gemini provider rate limited/i.test(mode)
      ? 'Gemini’s provider quota or rate limit was reached. Wait before retrying. '
      : /analysis service rate limited/i.test(mode)
        ? 'The analysis service is rate limited. Wait before retrying. '
        : /timed out/i.test(mode)
          ? 'The analysis request timed out. '
          : /configuration unavailable/i.test(mode)
            ? 'Gemini is unavailable in the local server configuration. '
            : /response could not be validated|unsupported response/i.test(mode)
              ? 'Gemini returned a response the app could not verify. '
              : /temporarily disabled/i.test(mode)
                ? 'Gemini processing is temporarily disabled. '
                : /usage controls unavailable/i.test(mode)
                  ? 'Gemini usage controls are unavailable. '
                  : /Gemini service unavailable/i.test(mode)
                    ? 'Gemini is temporarily unavailable. '
                    : /service unavailable|Gemini/i.test(mode)
                      ? 'The analysis service was unavailable. '
                      : /offline/i.test(mode)
                        ? 'The standalone preview runs offline. '
                        : 'Gemini was not requested. '
  return {
    label: 'Limited local analysis',
    detail:
      reason + 'Using local rules, not Gemini. Local rules may miss nuance or implied requirements. Check the results against the source.',
    live: false,
  }
}
