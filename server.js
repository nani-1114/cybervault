require('dotenv').config();
const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');

const authController = require('./src/authController');
const { authenticateToken, requireRole } = require('./src/authMiddleware');

const app = express();
const PORT = process.env.PORT || 3000;

// Standard Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Serve static frontend assets from public directory
app.use(express.static(path.join(__dirname, 'public')));

// --- AUTHENTICATION API ROUTES ---

// Public Auth Endpoints
app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);
app.post('/api/auth/logout', authController.logout);

// Protected User Profile Endpoint
app.get('/api/auth/me', authenticateToken, authController.getProfile);

// --- ADMINISTRATIVE API ROUTES (RBAC - Admin Only) ---
app.get('/api/admin/users', authenticateToken, requireRole(['admin', 'moderator']), authController.getAllUsers);
app.post('/api/admin/users/role', authenticateToken, requireRole('admin'), authController.updateUserRole);
app.delete('/api/admin/users/:userId', authenticateToken, requireRole('admin'), authController.deleteUser);

// Handle unknown API requests with 404
app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

// Fallback to index.html for SPA client-side routing if applicable
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start the server
app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🌌 Secure Authentication Server Active!`);
  console.log(`🚀 Access application: http://localhost:${PORT}`);
  console.log(`🔒 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`==================================================`);
});
