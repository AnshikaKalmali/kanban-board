import { verifyToken } from '../utils/auth.js';
import { prisma } from '../prisma.js';
import { HttpError, asyncHandler } from '../utils/http.js';

// Requires a valid "Authorization: Bearer <token>" header.
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    throw new HttpError(401, 'Missing or malformed Authorization header');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user) throw new HttpError(401, 'User no longer exists');

  req.user = user;
  next();
});

// Loads the caller's membership of req.params.id (or req.params.workspaceId) and
// attaches it as req.membership. 403 if the caller is not a member.
export function requireWorkspaceMember(paramName = 'id') {
  return asyncHandler(async (req, _res, next) => {
    const workspaceId = req.params[paramName];
    const membership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: req.user.id } },
    });
    if (!membership) {
      throw new HttpError(403, 'You do not have access to this workspace');
    }
    req.workspaceId = workspaceId;
    req.membership = membership;
    next();
  });
}

// Must be called after requireWorkspaceMember. 403 unless the caller is an ADMIN of the workspace.
export function requireWorkspaceAdmin(req, _res, next) {
  if (!req.membership || req.membership.role !== 'ADMIN') {
    return next(new HttpError(403, 'Admin role required for this action'));
  }
  next();
}
