import { afterEach, expect, test, vi } from 'vitest'
import { googleRequest } from '../src/ui/google'
afterEach(() => vi.unstubAllGlobals())
test.each([
  [403, '{}', 'connection was rejected'],
  [404, '{}', 'endpoint was not found'],
  [502, '<html>Bad gateway</html>', 'service is unavailable'],
  [503, '{}', 'service is unavailable'],
  [504, '{}', 'service is unavailable'],
  [401, '{"error":"Session expired."}', 'Session expired.'],
] as const)('Google HTTP %i produces a useful error', async (status, body, expected) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, {status})))
  await expect(googleRequest('login')).rejects.toMatchObject({ status, message: expect.stringContaining(expected) })
})
test('Google network failure is actionable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  await expect(googleRequest('login')).rejects.toMatchObject({ status: 0, message: expect.stringContaining('Could not reach') })
})
test('Google invalid response is rejected', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>Invalid</html>')))
  await expect(googleRequest('login')).rejects.toMatchObject({ status: 200, message: expect.stringContaining('invalid response') })
})
