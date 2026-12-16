import { HttpResponse } from 'msw';
import { getAuthSession, hasPermission } from '../../../shared/auth/session';
export const mockError = (status, code, message) => HttpResponse.json({ error: { code, message } }, { status });
export function mockAuthorize(request, permission) {
  const session = getAuthSession();
  if (!session || request.headers.get('Authorization') !== `Bearer ${session.accessToken}`) return mockError(401, 'UNAUTHORIZED', 'Sign in to continue.');
  if (!hasPermission(session, permission)) return mockError(403, 'INSUFFICIENT_PERMISSION', 'Your account cannot perform this action.');
  return null;
}
export const validMockFields = (body, allowed) => body && typeof body === 'object' && Object.keys(body).every(key => allowed.includes(key));
export const invalidMockRequest = () => mockError(400, 'VALIDATION_ERROR', 'Check the supplied fields and try again.');
