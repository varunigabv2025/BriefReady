export function analysisMode(mode: string) {
  if (mode.startsWith('Google Gemini (')) {
    const empty = /• 0 model-checked/.test(mode)
    return {
      label: 'Live AI analysis',
      detail: empty
        ? 'Gemini returned no supported suggestions. Review the local findings.'
        : 'Gemini checked suggestions against the source. Review any AI interpretation before confirming it.',
      live: true,
    }
  }
  const reason = /configuration unavailable/i.test(mode)
    ? 'Gemini is unavailable in the local server configuration. '
    : /response could not be validated|unsupported response/i.test(mode)
      ? 'Gemini returned a response the app could not verify. '
      : /service unavailable|Gemini/i.test(mode)
        ? 'The analysis service was unavailable. '
        : /offline/i.test(mode)
          ? 'The standalone preview runs offline. '
          : 'Gemini was not requested. '
  return {
    label: 'Limited local analysis',
    detail:
      reason + 'Local rules may miss nuance or implied requirements. Check the results against the source.',
    live: false,
  }
}
