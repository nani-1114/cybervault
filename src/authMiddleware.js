const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_development_only_12345';

// Authenticate JWT token from cookies
function authenticateToken(req, res, next) {
  // Read token from cookies (access_token)
  const token = req.cookies.access_token;

  if (!token) {
    return res.status(401).json({ 
      success: false, 
      message: 'Access denied. Please register or log in first.' 
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // Contains id, username, role
    next();
  } catch (error) {
    // Clear cookie if invalid
    res.clearCookie('access_token');
    return res.status(403).json({ 
      success: false, 
      message: 'Session expired or invalid. Please log in again.' 
    });
  }
}

// Restrict access by user role
function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Unauthorized. Authentication required.' 
      });
    }

    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: 'Access forbidden. You do not have sufficient permissions to view this content.' 
      });
    }

    next();
  };
}

module.exports = {
  authenticateToken,
  requireRole
};
