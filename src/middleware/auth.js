// DEVELOPMENT MOCK ONLY. Replace with the existing project's JWT auth middleware.
module.exports = (req, res, next) => {
  req.user = {
    id: Number(req.header('x-user-id') || process.env.DEMO_USER_ID || 1),
    role: String(req.header('x-role') || 'RIDER').toUpperCase()
  };
  if (!Number.isInteger(req.user.id) || req.user.id <= 0) {
    return res.status(401).json({ error: 'Invalid user id header' });
  }
  next();
};
module.exports.requireAdmin = (req, res, next) => {
  if (!['ADMIN','SUPER_ADMIN','TRANSPORT_ADMIN'].includes(req.user?.role)) {
    return res.status(403).json({ error: 'Admin permission required' });
  }
  next();
};
