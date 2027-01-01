export const eventReminder = [
  'Reminder: this email is an invitation to the fictional Cedar Hackathon.',
  'The event will take place on June 12.',
  'Orientation starts at 10 AM in Room B.',
  'Please join the briefing at https://events.example.invalid/check.in?access_token=FAKE_REMINDER_VALUE&state=demo.session.',
  'Register using https://rsvp.example.invalid/form?utm_campaign=fictional&ref=team.',
  'Bring your student ID.',
  'Best regards,',
  'The events team.',
].join('\n')

export const reminderEml = [
  'Subject: Reminder for the fictional Cedar Hackathon',
  'MIME-Version: 1.0',
  'Content-Type: text/plain; charset=utf-8',
  '',
  eventReminder,
].join('\r\n')
