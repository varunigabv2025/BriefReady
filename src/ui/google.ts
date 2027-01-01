type Authorization = { id: string; email: string; key: string; handle: string }
export class GoogleRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'GoogleRequestError'
  }
}
export async function googleRequest(action: string, params: Record<string, string> = {}) {
  let response: Response
  try {
    response = await fetch('/api/google', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action,...params}),
      signal: AbortSignal.timeout(20000),
    })
  } catch {
    throw new GoogleRequestError('Could not reach the Google connection service. Check your connection or retry after the backend wakes.', 0)
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = response.status === 403
      ? 'The connection was rejected. Check the frontend origin and shared proxy configuration.'
      : response.status === 404
        ? 'The Google connection endpoint was not found. Check the deployed backend URL and routing.'
        : [502, 503, 504].includes(response.status)
          ? 'The Google connection service is unavailable. Try again after the backend starts.'
          : 'Google connection failed. Try again.'
    throw new GoogleRequestError(typeof data?.error === 'string' && data.error ? data.error : detail, response.status)
  }
  if (!data || typeof data !== 'object') throw new GoogleRequestError('The Google connection service returned an invalid response.', response.status)
  return data
}

export async function logoutGoogleSession() {
  await googleRequest('logout')
}

export async function authorize(action: 'login' | 'mail'): Promise<Authorization> {
  if (location.protocol === 'file:')
    throw Error('Google needs the local server. Open http://127.0.0.1:5173 after setting up Google in the source package.')
  const popup = window.open('about:blank', '_blank', 'popup,width=510,height=650')
  if (!popup) throw Error('Allow pop-ups to connect your Google account.')
  try {
    const { url } = await googleRequest(action)
    if (new URL(url).origin !== 'https://accounts.google.com') throw Error('Invalid Google connection.')
    popup.location.href = url
    return await new Promise<Authorization>((resolve,reject) => {
      const started = Date.now()
      function finish() {
        clearInterval(timer)
        window.removeEventListener('message',receive)
      }
      function receive(event: MessageEvent) {
        if (event.origin !== location.origin || event.source !== popup) return
        finish()
        if (event.data.error) reject(Error(event.data.error))
        else resolve(event.data)
      }
      const timer = setInterval(() => {
        if (popup.closed || Date.now()-started > 300000) {
          finish()
          reject(Error('Google connection closed. Try again when ready.'))
        }
      }, 800)
      window.addEventListener('message',receive)
    })
  } finally {
    popup.close()
  }
}
