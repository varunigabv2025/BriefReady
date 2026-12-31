export const steps = [
  [
    'Request',
    'Read the request',
    'The client changed their mind about payments. Compare the two messages to see what changed.',
  ],
  [
    'Evidence',
    'Trace the evidence',
    'Select a requirement to see its source. Switch to “Client reply” to find the conflict.',
  ],
  [
    'Dependencies',
    'Find blockers',
    'Select a card to inspect its dependencies, or highlight blocked paths.',
  ],
  ['Questions', 'Ask questions', 'Choose a question and try an answer. Your reply stays in this demo.'],
  [
    'Changes',
    'Compare changes',
    'Replay the client’s new payment request and compare it with the original exclusion.',
  ],
  ['Criteria', 'Review criteria', 'Choose a requirement and edit the proposed checks for the developer.'],
  [
    'Checks',
    'Check the scope',
    'Select “Preview scan” to inspect six examples of accidental scope changes.',
  ],
  [
    'Brief',
    'Read the brief',
    'Review the handover draft. Click any paragraph to edit it, or use the contents to jump to a section.',
  ],
  [
    'Lab',
    'Explore the lab',
    'Optional research view. Compare proposed targets with the measurements planned for a future build.',
  ],
] as const
