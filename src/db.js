const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'users.json');

// Initialize and seed database if it doesn't exist
function initDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  if (!fs.existsSync(DB_PATH)) {
    console.log('[DB] Database file not found. Seeding initial accounts...');
    
    // Hash seed passwords
    const saltRounds = 12;
    const adminPasswordHash = bcrypt.hashSync('admin123', saltRounds);
    const userPasswordHash = bcrypt.hashSync('user123', saltRounds);

    const initialUsers = [
      {
        id: '1',
        username: 'admin',
        email: 'admin@system.com',
        fullName: 'System Administrator',
        passwordHash: adminPasswordHash,
        role: 'admin',
        createdAt: new Date().toISOString()
      },
      {
        id: '2',
        username: 'user',
        email: 'user@system.com',
        fullName: 'Standard User',
        passwordHash: userPasswordHash,
        role: 'user',
        createdAt: new Date().toISOString()
      }
    ];

    writeDb(initialUsers);
    console.log('[DB] Database seeded successfully:');
    console.log('   - Admin Account: admin / admin123');
    console.log('   - User Account: user / user123');
  }
}

// Read database
function readDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      initDb();
    }
    const data = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('[DB] Error reading database:', error);
    return [];
  }
}

// Write database atomically using temp file and rename pattern
function writeDb(users) {
  const tempPath = DB_PATH + '.tmp';
  try {
    fs.writeFileSync(tempPath, JSON.stringify(users, null, 2), 'utf8');
    fs.renameSync(tempPath, DB_PATH);
    return true;
  } catch (error) {
    console.error('[DB] Error writing database atomically:', error);
    if (fs.existsSync(tempPath)) {
      try { fs.unlinkSync(tempPath); } catch (_) {}
    }
    return false;
  }
}

// Find user by Username
function getUserByUsername(username) {
  const users = readDb();
  return users.find(u => u.username.toLowerCase() === username.toLowerCase());
}

// Find user by Email
function getUserByEmail(email) {
  const users = readDb();
  return users.find(u => u.email.toLowerCase() === email.toLowerCase());
}

// Find user by ID
function getUserById(id) {
  const users = readDb();
  return users.find(u => u.id === id);
}

// Create new user (register)
async function createUser({ username, email, fullName, password }) {
  const users = readDb();

  // Double check uniqueness
  if (users.some(u => u.username.toLowerCase() === username.toLowerCase())) {
    throw new Error('Username is already taken');
  }
  if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    throw new Error('Email is already registered');
  }

  // Hash password securely
  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  const newUser = {
    id: Date.now().toString(),
    username,
    email,
    fullName,
    passwordHash,
    role: 'user', // Default role is user
    createdAt: new Date().toISOString()
  };

  users.push(newUser);
  writeDb(users);

  // Return user without password hash
  const { passwordHash: _, ...userSafe } = newUser;
  return userSafe;
}

// Update user role (Admin only action)
function updateUserRole(id, newRole) {
  const users = readDb();
  const userIndex = users.findIndex(u => u.id === id);
  
  if (userIndex === -1) {
    throw new Error('User not found');
  }

  // Prevent demoting the initial bootstrap admin to ensure at least one admin remains
  if (users[userIndex].username === 'admin' && newRole !== 'admin') {
    throw new Error('Bootstrap Administrator cannot be demoted');
  }

  users[userIndex].role = newRole;
  writeDb(users);

  const { passwordHash: _, ...userSafe } = users[userIndex];
  return userSafe;
}

// Delete user (Admin only action)
function deleteUser(id) {
  const users = readDb();
  const user = users.find(u => u.id === id);

  if (!user) {
    throw new Error('User not found');
  }

  // Prevent deleting bootstrap admin
  if (user.username === 'admin') {
    throw new Error('Bootstrap Administrator cannot be deleted');
  }

  const filteredUsers = users.filter(u => u.id !== id);
  writeDb(filteredUsers);
  return true;
}

// Get all users (Safe version, password hashes excluded)
function getAllUsersSafe() {
  const users = readDb();
  return users.map(({ passwordHash, ...safeUser }) => safeUser);
}

// Validate password
async function validatePassword(user, password) {
  return await bcrypt.compare(password, user.passwordHash);
}

// Initialize database right away
initDb();

module.exports = {
  getUserByUsername,
  getUserByEmail,
  getUserById,
  createUser,
  updateUserRole,
  deleteUser,
  getAllUsersSafe,
  validatePassword
};
