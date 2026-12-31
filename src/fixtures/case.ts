export const stations = [
  ['Request Intake', 'Bring the client’s words to the desk.', 'Intake desk', 14, 76],
  ['EvidenceLock', 'Trace each claim to the original source.', 'Evidence wall', 43, 40],
  ['ScopeGraph', 'Explore decisions, blockers and dependencies.', 'Intelligence table', 54, 61],
  ['SmartClarify', 'Review questions and draft a client reply.', 'Communication desk', 17, 55],
  ['ClarifyLoop', 'Replay a change in the client’s scope.', 'Version archive', 15, 29],
  ['AcceptanceForge', 'Turn scope into testable criteria.', 'Testing studio', 87, 76],
  ['ScopeGuard', 'Inspect proposed changes for regressions.', 'Verification chamber', 75, 44],
  ['Verified Handover', 'Assemble the review copy of the brief.', 'Briefing table', 51, 84],
  ['Evaluation Lab', 'Inspect the benchmark plan.', 'Research station', 88, 26],
] as const
export const num = (i: number) => String(i + 1).padStart(2, '0')
export const project = 'Saffron Table'
export const original =
  'We need a modern restaurant website with Home, Menu and Contact pages. Include a digital menu and a table booking feature only if it fits the budget. Our budget is ₹25,000. We do not want online payments. We are considering January 15 or January 25 for launch. We have not decided who will provide menu photographs and content.'
export const reply = 'Please add Razorpay so guests can pay online. Keep the budget at ₹25,000.'
export const notes =
  'Saffron Table is a neighbourhood restaurant in Chennai. We might like a newsletter later. Please use our original wordmark.'
export const docs = [original, reply, notes]
export const sources = ['Original request', 'Client reply', 'Discovery notes']
export const evidence = [
  [
    'R-01',
    'Three core pages',
    'Confirmed',
    0,
    'Home, Menu and Contact pages',
    'The client names all three pages. These are the baseline deliverables.',
  ],
  [
    'R-02',
    'Digital menu',
    'Confirmed',
    0,
    'Include a digital menu',
    'The menu is requested directly. Review whether the budget qualifier also applies to it.',
  ],
  [
    'R-03',
    'Table booking',
    'Conditional',
    0,
    'a table booking feature only if it fits the budget',
    'The booking feature depends on cost. Keep it outside committed scope until reviewed.',
  ],
  [
    'R-04',
    'Budget ceiling',
    'Confirmed',
    0,
    'Our budget is ₹25,000.',
    'The amount is explicit and repeated in the follow-up.',
  ],
  [
    'R-05',
    'Online payments',
    'Excluded',
    0,
    'We do not want online payments.',
    'An explicit exclusion in version 1. A later request conflicts with this baseline.',
  ],
  [
    'R-06',
    'Launch date',
    'Unclear',
    0,
    'January 15 or January 25',
    'The client is considering two dates. Neither is a commitment.',
  ],
  [
    'R-07',
    'Content ownership',
    'Missing',
    0,
    'We have not decided who will provide menu photographs and content.',
    'There is no assigned owner for menu copy or photographs.',
  ],
  [
    'R-05',
    'Razorpay request',
    'Conflict',
    1,
    'Please add Razorpay so guests can pay online.',
    'The new request contradicts E-05. It needs a change review before replacing the exclusion.',
  ],
  [
    'R-04',
    'Retained budget',
    'Confirmed',
    1,
    'Keep the budget at ₹25,000.',
    'No additional budget was offered for payment processing.',
  ],
  [
    '—',
    'Restaurant location',
    'Context',
    2,
    'Saffron Table is a neighbourhood restaurant in Chennai.',
    'Background information only.',
  ],
  [
    'R-08',
    'Newsletter',
    'Optional',
    2,
    'We might like a newsletter later.',
    'A suggestion for a future phase.',
  ],
  [
    '—',
    'Original wordmark',
    'Unaccounted',
    2,
    'Please use our original wordmark.',
    'Omission example. This clause has no matching requirement yet and needs human review.',
  ],
  [
    'R-01',
    'Visual direction',
    'Unclear',
    0,
    'modern restaurant website',
    'Modern is subjective. Ask for a reference before setting design criteria.',
  ],
] as const
export const questions = [
  [
    'Critical',
    'Who will provide the menu copy and photographs?',
    'R-07',
    'Content',
    'Digital menu • Menu page',
    'Content production cannot be assigned until the owner is known.',
    ['Client team', 'Developer team', 'Split ownership'],
  ],
  [
    'Critical',
    'Should Razorpay replace the payment exclusion?',
    'R-05',
    'Scope',
    'Checkout • Budget review',
    'The new request contradicts the agreed exclusion.',
    ['Keep exclusion', 'Review Razorpay'],
  ],
  [
    'High',
    'Which date should we plan for launch?',
    'R-06',
    'Schedule',
    'Launch • QA window',
    'The review window depends on the target date.',
    ['January 15', 'January 25'],
  ],
  [
    'High',
    'What should happen if booking exceeds the budget?',
    'R-03',
    'Scope',
    'Booking • Budget review',
    'A conditional feature needs a fallback.',
    ['Defer booking', 'Revisit budget'],
  ],
  [
    'Low',
    'Which visual style feels right?',
    'R-01',
    'Design',
    'Home • Menu • Contact',
    'A reference will guide the presentation of all three pages.',
    ['Minimal', 'Editorial', 'Classic'],
  ],
  [
    'High',
    'What is the proposed budget ceiling?',
    'R-04',
    'Scope',
    'All deliverables',
    'The initial ceiling constrains the booking option.',
    ['₹25,000'],
  ],
] as const
export const changes = [
  [
    'R-05',
    'Conflict',
    'Online payments excluded',
    'Razorpay requested',
    'Quote the added checkout and testing work. Keep the exclusion until review.',
  ],
  [
    'R-05',
    'Addition',
    'No payment provider',
    'Consider Razorpay',
    'Gateway credentials and checkout QA would be required.',
  ],
  [
    'R-05',
    'Removal',
    'Explicit exclusion',
    'Proposed removal of exclusion',
    'Removal requires a client decision.',
  ],
  [
    'R-03',
    'Modification',
    'Booking subject to budget',
    'Check booking cost alongside Razorpay',
    'A new estimate is needed. The condition still applies.',
  ],
  [
    'R-04',
    'Correction',
    'Internal draft • ₹25,500',
    'Corrected draft • ₹25,000',
    'Editorial correction against E-04 and E-09. The client’s amount is unchanged.',
  ],
  ['R-01', 'Unchanged', 'Home, Menu and Contact', 'Home, Menu and Contact', 'The page list remains stable.'],
] as const
export const tests = [
  [
    0,
    'Each of Home, Menu and Contact is present.',
    'Client-confirmed',
    ['Home exists', 'Menu exists', 'Contact exists'],
  ],
  [
    1,
    'Guests can read dish names and prices on a phone without horizontal scrolling.',
    'Proposed',
    ['Confirm content owner', 'Check names and prices', 'Review at 390 px'],
  ],
  [
    2,
    'If booking is approved, guests can choose a date, time and party size and see a confirmation.',
    'Proposed',
    ['Review estimate', 'Confirm booking flow', 'Check confirmation'],
  ],
  [
    4,
    'The baseline site offers no online payment option.',
    'Client-confirmed',
    ['No checkout link', 'No payment step', 'Review new request separately'],
  ],
] as const
export const checks = [
  [
    'Exclusion removed',
    'R-05',
    'Checkout enabled before review',
    'Restore the baseline exclusion until signed off.',
  ],
  ['Condition lost', 'R-03', 'Booking marked mandatory', 'Keep the budget condition attached.'],
  ['Unrelated edit', 'R-01', 'Contact dropped from draft', 'Restore the three-page baseline.'],
  ['Constraint conflict', 'R-04', 'Draft exceeds ₹25,000', 'Request a revised estimate.'],
  ['Question reopened', 'R-04', 'Budget asked again', 'The amount is stated in E-04 and E-09.'],
  ['Invalid citation', 'R-06', 'January 15 attributed to E-02', 'Use E-06 and show both alternatives.'],
]
export const brief = [
  [
    'Project overview',
    'A modern website for Saffron Table, a neighbourhood restaurant in Chennai. The first release presents the restaurant, its menu and contact details.',
  ],
  [
    'Confirmed requirements',
    'R-01   Home, Menu and Contact pages.\nR-02   Include a digital menu. Confirm the reach of the budget condition.',
  ],
  [
    'Out-of-scope items',
    'R-05   Online payments are excluded from the baseline. A later Razorpay request is under review.',
  ],
  ['Conditional features', 'R-03   Include table booking only if the estimate fits the budget.'],
  ['Deliverables', 'Home page\nMenu page and digital menu\nContact page'],
  ['Budget and timeline', 'R-04   ₹25,000 ceiling.\nR-06   January 15 or January 25. Launch date pending.'],
  [
    'Client responsibilities',
    'Proposed • Approve the visual direction, decide on payments and assign a content owner.',
  ],
  [
    'Developer responsibilities',
    'Proposed • Implement the three pages, estimate optional features and review mobile usability.',
  ],
  [
    'Decisions still needed',
    'R-07   Who supplies menu photos and copy?\nR-06   Which launch date?\nR-05   Does Razorpay replace the exclusion?\nR-03   Does booking fit the budget?',
  ],
  [
    'Project completion checklist',
    'Proposed · Open the Home, Menu and Contact pages and verify the agreed content.\nProposed · Verify that customers can view the agreed digital menu.\nProposed · Verify the total approved project cost does not exceed ₹25,000.\nProposed · Verify that online payments are excluded from the baseline.\nNo test results recorded.',
  ],
  [
    'Requirement evidence',
    'R-01    E-01    Core pages\nR-02    E-02    Menu\nR-03    E-03    Conditional booking\nR-04    E-04 / E-09    Budget\nR-05    E-05 / E-08    Payment conflict\nR-06    E-06    Launch\nR-07    E-07    Content owner\nR-08    E-11    Future newsletter',
  ],
  [
    'Scope change log',
    'V1   Exclude online payments.\nV2   Razorpay requested. Review pending. No change authorized.',
  ],
  [
    'Coding prompt',
    'Draft a responsive, three-page restaurant website for Saffron Table. Include a digital menu. Use placeholder copy and photos until ownership is resolved. Omit checkout and booking pending review.',
  ],
  [
    'JSON specification',
    JSON.stringify(
      {
        project,
        baseline: {
          'R-01': ['Home', 'Menu', 'Contact'],
          'R-02': 'Digital menu',
          'R-03': 'conditional',
          'R-04': { INR: 25000 },
          'R-05': 'excluded',
          'R-06': null,
          'R-07': null,
        },
        pending: ['Razorpay'],
        authorized: false,
      },
      null,
      2,
    ),
  ],
]
export const metrics = [
  ['Requirement extraction F1', '≥ 0.90'],
  ['Missing decision detection F1', '≥ 0.85'],
  ['Exact quotation validity', '100%'],
  ['Unsupported confirmation rate', '0%'],
  ['Source clause coverage', '≥ 95%'],
  ['Relevant clarification questions', '≥ 90%'],
  ['Correct scope update rate', '≥ 95%'],
  ['Accidental unrelated changes', '0'],
  ['API failure handling', 'Graceful fallback'],
  ['Regression tests', 'All checks pass'],
]
