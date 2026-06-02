const jwt = require('jsonwebtoken');
const db = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_development_only_12345';
const COOKIE_MAX_AGE = 60 * 60 * 1000; // 1 hour in milliseconds

// Register standard user
async function register(req, res) {
  const { username, email, fullName, password } = req.body;

  // Basic validation
  if (!username || !email || !fullName || !password) {
    return res.status(400).json({ success: false, message: 'All fields are required' });
  }

  // Username validation: alphanumeric, 3-20 chars
  const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
  if (!usernameRegex.test(username)) {
    return res.status(400).json({ 
      success: false, 
      message: 'Username must be 3-20 characters long and contain only letters, numbers, and underscores.' 
    });
  }

  // Email validation
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
  }

  // Password length validation
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
  }

  try {
    // Check if username already exists
    if (db.getUserByUsername(username)) {
      return res.status(400).json({ success: false, message: 'Username is already taken.' });
    }

    // Check if email already exists
    if (db.getUserByEmail(email)) {
      return res.status(400).json({ success: false, message: 'Email is already registered.' });
    }

    // Create user in DB
    const userSafe = await db.createUser({ username, email, fullName, password });

    return res.status(201).json({
      success: true,
      message: 'Account created successfully! You can now log in.',
      user: userSafe
    });
  } catch (error) {
    console.error('[Auth] Registration error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error during registration.' });
  }
}

// Log in user
async function login(req, res) {
  const { usernameOrEmail, password } = req.body;

  if (!usernameOrEmail || !password) {
    return res.status(400).json({ success: false, message: 'Username/Email and Password are required.' });
  }

  try {
    // Find user by username or email
    let user = db.getUserByUsername(usernameOrEmail);
    if (!user) {
      user = db.getUserByEmail(usernameOrEmail);
    }

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    // Check password
    const isMatch = await db.validatePassword(user, password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid username or password.' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { 
        id: user.id, 
        username: user.username, 
        role: user.role 
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Set JWT in HttpOnly secure cookie
    res.cookie('access_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: COOKIE_MAX_AGE
    });

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully!',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('[Auth] Login error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error during login.' });
  }
}

// Log out user (Clear Cookie)
function logout(req, res) {
  res.clearCookie('access_token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  });
  return res.status(200).json({ success: true, message: 'Logged out successfully.' });
}

// Get profile of current authenticated user
function getProfile(req, res) {
  try {
    const user = db.getUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('[Auth] Profile error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
}

// Admin: Get all users
function getAllUsers(req, res) {
  try {
    const users = db.getAllUsersSafe();
    return res.status(200).json({ success: true, users });
  } catch (error) {
    console.error('[Admin] Get users error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
}

// Admin: Update user role
function updateUserRole(req, res) {
  const { userId, newRole } = req.body;

  if (!userId || !newRole) {
    return res.status(400).json({ success: false, message: 'User ID and role are required.' });
  }

  if (newRole !== 'admin' && newRole !== 'user' && newRole !== 'moderator') {
    return res.status(400).json({ success: false, message: 'Invalid role type. Must be "user", "moderator", or "admin".' });
  }

  try {
    const updatedUser = db.updateUserRole(userId, newRole);
    return res.status(200).json({
      success: true,
      message: `User role updated to ${newRole} successfully.`,
      user: updatedUser
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
}

// Admin: Delete user
function deleteUser(req, res) {
  const { userId } = req.params;

  if (!userId) {
    return res.status(400).json({ success: false, message: 'User ID is required.' });
  }

  try {
    db.deleteUser(userId);
    return res.status(200).json({
      success: true,
      message: 'User deleted successfully.'
    });
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }
}

module.exports = {
  register,
  login,
  logout,
  getProfile,
  getAllUsers,
  updateUserRole,
  deleteUser
};
