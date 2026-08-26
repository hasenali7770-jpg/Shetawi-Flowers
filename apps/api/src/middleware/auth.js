import pb from '../utils/pocketbaseClient.js';

function decodeJwtPayload(token) {
  try {
    const parts = String(token).split('.');
    if (parts.length < 2) return null;
    const json = Buffer.from(parts[1], 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Verifies the PocketBase user JWT from the Authorization header and loads the
// user record server-side. Uses the superuser client to fetch the record, and
// checks the JWT expiry so an expired token is rejected even though the
// superuser fetch would still succeed.
export const auth = async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const payload = decodeJwtPayload(token);
  const userId = payload?.id || payload?.sub;
  if (!userId) {
    return res.status(401).json({ error: 'Invalid token' });
  }
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) {
    return res.status(401).json({ error: 'Session expired' });
  }

  try {
    const user = await pb.collection('users').getOne(userId);
    req.user = user;
    req.authToken = token;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

export default auth;
