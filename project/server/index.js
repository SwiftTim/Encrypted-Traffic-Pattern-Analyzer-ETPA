const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const WebSocket = require('ws');
const http = require('http');
const path = require('path');
require('dotenv').config();

const metadataRoutes = require('./routes/metadata');
const analysisRoutes = require('./routes/analysis');
const deviceRoutes = require('./routes/devices');
const alertRoutes = require('./routes/alerts');
const authRoutes = require('./routes/auth');

const MetadataCapture = require('./services/MetadataCapture');
const AnalysisEngine = require('./services/AnalysisEngine');
const WebSocketManager = require('./services/WebSocketManager');
const DatabaseManager = require('./services/DatabaseManager');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Initialize services
const dbManager = new DatabaseManager();
const metadataCapture = new MetadataCapture(dbManager);
const analysisEngine = new AnalysisEngine(dbManager);
const wsManager = new WebSocketManager(wss);

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/metadata', metadataRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/alerts', alertRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

// WebSocket connection handling
wss.on('connection', (ws, req) => {
  console.log('New WebSocket connection established');
  wsManager.addConnection(ws);
  
  ws.on('message', async (message) => {
    try {
      const data = JSON.parse(message);
      await wsManager.handleMessage(ws, data);
    } catch (error) {
      console.error('WebSocket message error:', error);
      ws.send(JSON.stringify({ error: 'Invalid message format' }));
    }
  });
  
  ws.on('close', () => {
    console.log('WebSocket connection closed');
    wsManager.removeConnection(ws);
  });
});

// Initialize database and start services
async function startServer() {
  try {
    await dbManager.initialize();
    console.log('Database initialized successfully');
    
    // Start metadata capture service
    await metadataCapture.start();
    console.log('Metadata capture service started');
    
    // Start analysis engine
    analysisEngine.start();
    console.log('Analysis engine started');
    
    const PORT = process.env.PORT || 3001;
    server.listen(PORT, () => {
      console.log(`ETPA Backend Server running on port ${PORT}`);
      console.log(`WebSocket server ready for connections`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, shutting down gracefully');
  await metadataCapture.stop();
  analysisEngine.stop();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

startServer();