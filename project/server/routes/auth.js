const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'etpa-secret-key-change-in-production';

/**
 * Authentication API Routes
 */

// Register new user
router.post('/register', async (req, res) => {
  try {
    const { username, email, password, role = 'analyst' } = req.body;
    
    if (!username || !email || !password) {
      return res.status(400).json({ 
        error: 'Username, email, and password are required' 
      });
    }
    
    const dbManager = req.app.locals.dbManager;
    
    // Check if user already exists
    const existingUser = await dbManager.getQuery(
      'SELECT id FROM users WHERE username = ? OR email = ?',
      [username, email]
    );
    
    if (existingUser) {
      return res.status(409).json({ 
        error: 'User with this username or email already exists' 
      });
    }
    
    // Hash password
    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    
    // Create user
    const userId = uuidv4();
    await dbManager.runQuery(
      'INSERT INTO users (id, username, email, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      [userId, username, email, passwordHash, role]
    );
    
    // Generate JWT token
    const token = jwt.sign(
      { userId, username, role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    // Store session
    const sessionId = uuidv4();
    const expiresAt = Date.now() + (24 * 60 * 60 * 1000); // 24 hours
    
    await dbManager.runQuery(
      'INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)',
      [sessionId, userId, token, expiresAt]
    );
    
    res.status(201).json({
      message: 'User registered successfully',
      user: { id: userId, username, email, role },
      token,
      expiresAt
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login user
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ 
        error: 'Username and password are required' 
      });
    }
    
    const dbManager = req.app.locals.dbManager;
    
    // Find user
    const user = await dbManager.getQuery(
      'SELECT * FROM users WHERE username = ? OR email = ?',
      [username, username]
    );
    
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    // Store session
    const sessionId = uuidv4();
    const expiresAt = Date.now() + (24 * 60 * 60 * 1000); // 24 hours
    
    await dbManager.runQuery(
      'INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)',
      [sessionId, user.id, token, expiresAt]
    );
    
    res.json({
      message: 'Login successful',
      user: { 
        id: user.id, 
        username: user.username, 
        email: user.email, 
        role: user.role 
      },
      token,
      expiresAt
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Logout user
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const dbManager = req.app.locals.dbManager;
    
    // Remove session
    await dbManager.runQuery('DELETE FROM sessions WHERE token = ?', [token]);
    
    res.json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const dbManager = req.app.locals.dbManager;
    
    const user = await dbManager.getQuery(
      'SELECT id, username, email, role, created_at FROM users WHERE id = ?',
      [req.user.userId]
    );
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json(user);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Failed to get user info' });
  }
});

// Refresh token
router.post('/refresh', authenticateToken, async (req, res) => {
  try {
    const { userId, username, role } = req.user;
    
    // Generate new token
    const newToken = jwt.sign(
      { userId, username, role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    const sessionId = uuidv4();
    const expiresAt = Date.now() + (24 * 60 * 60 * 1000);
    const dbManager = req.app.locals.dbManager;
    
    // Remove old session
    const oldToken = req.headers.authorization?.split(' ')[1];
    await dbManager.runQuery('DELETE FROM sessions WHERE token = ?', [oldToken]);
    
    // Create new session
    await dbManager.runQuery(
      'INSERT INTO sessions (id, user_id, token, expires_at) VALUES (?, ?, ?, ?)',
      [sessionId, userId, newToken, expiresAt]
    );
    
    res.json({
      token: newToken,
      expiresAt
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({ error: 'Token refresh failed' });
  }
});

// Middleware to authenticate JWT token
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }
  
  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    
    // Check if session exists and is valid
    try {
      const dbManager = req.app.locals.dbManager;
      const session = await dbManager.getQuery(
        'SELECT * FROM sessions WHERE token = ? AND expires_at > ?',
        [token, Date.now()]
      );
      
      if (!session) {
        return res.status(403).json({ error: 'Session expired' });
      }
      
      req.user = user;
      next();
    } catch (error) {
      console.error('Session validation error:', error);
      res.status(500).json({ error: 'Authentication failed' });
    }
  });
}

module.exports = router;
module.exports.authenticateToken = authenticateToken;