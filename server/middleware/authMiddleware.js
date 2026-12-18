const jwt = require('jsonwebtoken');
const env = require('../config/env');

const extractBearerToken = (req) => {
  const authHeader = req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
};

const verifyToken = (req, res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Access denied: authentication required' });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    req.user = { id: decoded.id, role: decoded.role };
    return next();
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid token' });
  }
};

const requireRole = (...allowedRoles) => (req, res, next) => {
  verifyToken(req, res, () => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
    }
    return next();
  });
};

const verifySuperAdmin = requireRole('super_admin');
const verifyPharmacy = requireRole('pharmacy', 'super_admin');

module.exports = {
  verifyToken,
  requireRole,
  verifySuperAdmin,
  verifyAdmin: verifySuperAdmin,
  verifyPharmacy,
  verifyStore: verifyPharmacy,
};
