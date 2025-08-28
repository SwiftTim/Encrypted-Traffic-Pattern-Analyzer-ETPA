const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs').promises;

/**
 * Database Manager for ETPA
 * Handles all database operations for metadata storage and analysis
 */
class DatabaseManager {
  constructor() {
    this.dbPath = path.join(__dirname, '../data/etpa.db');
    this.db = null;
  }

  /**
   * Initialize database connection and create tables
   */
  async initialize() {
    // Ensure data directory exists
    const dataDir = path.dirname(this.dbPath);
    try {
      await fs.access(dataDir);
    } catch {
      await fs.mkdir(dataDir, { recursive: true });
    }

    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database(this.dbPath, (err) => {
        if (err) {
          reject(err);
          return;
        }
        
        console.log('Connected to SQLite database');
        this.createTables()
          .then(resolve)
          .catch(reject);
      });
    });
  }

  /**
   * Create database tables
   */
  async createTables() {
    const tables = [
      // Metadata table
      `CREATE TABLE IF NOT EXISTS metadata (
        id TEXT PRIMARY KEY,
        timestamp INTEGER NOT NULL,
        device_id TEXT,
        source_ip TEXT,
        source_port INTEGER,
        destination_ip TEXT,
        destination_port INTEGER,
        packet_size INTEGER,
        direction TEXT,
        protocol TEXT,
        encrypted BOOLEAN,
        application TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      // Devices table
      `CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY,
        name TEXT,
        platform TEXT,
        model TEXT,
        version TEXT,
        ip_address TEXT,
        mac_address TEXT,
        capabilities TEXT,
        last_seen INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      // Analysis results table
      `CREATE TABLE IF NOT EXISTS analysis_results (
        id TEXT PRIMARY KEY,
        analysis_type TEXT,
        device_id TEXT,
        start_time INTEGER,
        end_time INTEGER,
        anomaly_score REAL,
        anomaly_type TEXT,
        confidence REAL,
        severity TEXT,
        description TEXT,
        metadata_ids TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      // Alerts table
      `CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        device_id TEXT,
        alert_type TEXT,
        severity TEXT,
        title TEXT,
        description TEXT,
        metadata TEXT,
        acknowledged BOOLEAN DEFAULT FALSE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      // Users table (for authentication)
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE,
        email TEXT UNIQUE,
        password_hash TEXT,
        role TEXT DEFAULT 'analyst',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,
      
      // Sessions table
      `CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        token TEXT,
        expires_at INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
      )`
    ];

    for (const table of tables) {
      await this.runQuery(table);
    }

    // Create indexes for better performance
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_metadata_timestamp ON metadata(timestamp)',
      'CREATE INDEX IF NOT EXISTS idx_metadata_device ON metadata(device_id)',
      'CREATE INDEX IF NOT EXISTS idx_metadata_application ON metadata(application)',
      'CREATE INDEX IF NOT EXISTS idx_analysis_device ON analysis_results(device_id)',
      'CREATE INDEX IF NOT EXISTS idx_analysis_type ON analysis_results(analysis_type)',
      'CREATE INDEX IF NOT EXISTS idx_alerts_device ON alerts(device_id)',
      'CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity)'
    ];

    for (const index of indexes) {
      await this.runQuery(index);
    }

    console.log('Database tables created successfully');
  }

  /**
   * Run a database query
   */
  runQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.run(sql, params, function(err) {
        if (err) {
          reject(err);
          return;
        }
        resolve({ id: this.lastID, changes: this.changes });
      });
    });
  }

  /**
   * Get query results
   */
  getQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.get(sql, params, (err, row) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(row);
      });
    });
  }

  /**
   * Get all query results
   */
  getAllQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
      this.db.all(sql, params, (err, rows) => {
        if (err) {
          reject(err);
          return;
        }
        resolve(rows);
      });
    });
  }

  /**
   * Insert metadata batch
   */
  async insertMetadataBatch(metadataArray) {
    const sql = `INSERT INTO metadata (
      id, timestamp, device_id, source_ip, source_port,
      destination_ip, destination_port, packet_size, direction,
      protocol, encrypted, application
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

    return new Promise((resolve, reject) => {
      this.db.serialize(() => {
        this.db.run('BEGIN TRANSACTION');
        
        const stmt = this.db.prepare(sql);
        let completed = 0;
        let errors = [];

        metadataArray.forEach((metadata) => {
          stmt.run([
            metadata.id,
            metadata.timestamp,
            metadata.deviceId,
            metadata.sourceIP,
            metadata.sourcePort,
            metadata.destinationIP,
            metadata.destinationPort,
            metadata.packetSize,
            metadata.direction,
            metadata.protocol,
            metadata.encrypted,
            metadata.application
          ], (err) => {
            if (err) errors.push(err);
            completed++;
            
            if (completed === metadataArray.length) {
              stmt.finalize();
              
              if (errors.length > 0) {
                this.db.run('ROLLBACK');
                reject(new Error(`Batch insert failed: ${errors.length} errors`));
              } else {
                this.db.run('COMMIT');
                resolve({ inserted: completed });
              }
            }
          });
        });
      });
    });
  }

  /**
   * Get metadata by time range
   */
  async getMetadataByTimeRange(startTime, endTime, deviceId = null) {
    let sql = `SELECT * FROM metadata WHERE timestamp BETWEEN ? AND ?`;
    let params = [startTime, endTime];
    
    if (deviceId) {
      sql += ` AND device_id = ?`;
      params.push(deviceId);
    }
    
    sql += ` ORDER BY timestamp ASC`;
    
    return this.getAllQuery(sql, params);
  }

  /**
   * Get metadata statistics
   */
  async getMetadataStats(timeRange = 24 * 60 * 60 * 1000) {
    const now = Date.now();
    const startTime = now - timeRange;
    
    const queries = [
      // Total messages
      `SELECT COUNT(*) as total FROM metadata WHERE timestamp >= ?`,
      
      // Unique devices
      `SELECT COUNT(DISTINCT device_id) as unique_devices FROM metadata WHERE timestamp >= ?`,
      
      // Average packet size
      `SELECT AVG(packet_size) as avg_size FROM metadata WHERE timestamp >= ?`,
      
      // Encrypted vs unencrypted
      `SELECT encrypted, COUNT(*) as count FROM metadata WHERE timestamp >= ? GROUP BY encrypted`,
      
      // Top applications
      `SELECT application, COUNT(*) as count FROM metadata WHERE timestamp >= ? GROUP BY application ORDER BY count DESC LIMIT 10`,
      
      // Hourly distribution
      `SELECT 
        strftime('%H', datetime(timestamp/1000, 'unixepoch')) as hour,
        COUNT(*) as count 
       FROM metadata 
       WHERE timestamp >= ? 
       GROUP BY hour 
       ORDER BY hour`
    ];
    
    const results = {};
    
    // Total messages
    const total = await this.getQuery(queries[0], [startTime]);
    results.totalMessages = total.total;
    
    // Unique devices
    const devices = await this.getQuery(queries[1], [startTime]);
    results.uniqueDevices = devices.unique_devices;
    
    // Average size
    const avgSize = await this.getQuery(queries[2], [startTime]);
    results.averagePacketSize = Math.round(avgSize.avg_size || 0);
    
    // Encryption stats
    const encryption = await this.getAllQuery(queries[3], [startTime]);
    results.encryptionStats = encryption.reduce((acc, row) => {
      acc[row.encrypted ? 'encrypted' : 'unencrypted'] = row.count;
      return acc;
    }, {});
    
    // Top applications
    const apps = await this.getAllQuery(queries[4], [startTime]);
    results.topApplications = apps;
    
    // Hourly distribution
    const hourly = await this.getAllQuery(queries[5], [startTime]);
    results.hourlyDistribution = hourly;
    
    return results;
  }

  /**
   * Insert analysis result
   */
  async insertAnalysisResult(result) {
    const sql = `INSERT INTO analysis_results (
      id, analysis_type, device_id, start_time, end_time,
      anomaly_score, anomaly_type, confidence, severity,
      description, metadata_ids
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    
    return this.runQuery(sql, [
      result.id,
      result.analysisType,
      result.deviceId,
      result.startTime,
      result.endTime,
      result.anomalyScore,
      result.anomalyType,
      result.confidence,
      result.severity,
      result.description,
      JSON.stringify(result.metadataIds || [])
    ]);
  }

  /**
   * Get analysis results
   */
  async getAnalysisResults(limit = 100, offset = 0) {
    const sql = `SELECT * FROM analysis_results 
                 ORDER BY created_at DESC 
                 LIMIT ? OFFSET ?`;
    
    const results = await this.getAllQuery(sql, [limit, offset]);
    
    // Parse metadata_ids JSON
    return results.map(result => ({
      ...result,
      metadataIds: JSON.parse(result.metadata_ids || '[]')
    }));
  }

  /**
   * Insert device
   */
  async insertDevice(device) {
    const sql = `INSERT OR REPLACE INTO devices (
      id, name, platform, model, version, ip_address,
      mac_address, capabilities, last_seen
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;
    
    return this.runQuery(sql, [
      device.id,
      device.name,
      device.platform,
      device.model,
      device.version,
      device.ipAddress,
      device.macAddress,
      JSON.stringify(device.capabilities || []),
      device.lastSeen
    ]);
  }

  /**
   * Get all devices
   */
  async getDevices() {
    const sql = `SELECT * FROM devices ORDER BY last_seen DESC`;
    const devices = await this.getAllQuery(sql);
    
    return devices.map(device => ({
      ...device,
      capabilities: JSON.parse(device.capabilities || '[]')
    }));
  }

  /**
   * Insert alert
   */
  async insertAlert(alert) {
    const sql = `INSERT INTO alerts (
      id, device_id, alert_type, severity, title,
      description, metadata
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`;
    
    return this.runQuery(sql, [
      alert.id,
      alert.deviceId,
      alert.alertType,
      alert.severity,
      alert.title,
      alert.description,
      JSON.stringify(alert.metadata || {})
    ]);
  }

  /**
   * Get alerts
   */
  async getAlerts(limit = 50, acknowledged = null) {
    let sql = `SELECT * FROM alerts`;
    let params = [];
    
    if (acknowledged !== null) {
      sql += ` WHERE acknowledged = ?`;
      params.push(acknowledged);
    }
    
    sql += ` ORDER BY created_at DESC LIMIT ?`;
    params.push(limit);
    
    const alerts = await this.getAllQuery(sql, params);
    
    return alerts.map(alert => ({
      ...alert,
      metadata: JSON.parse(alert.metadata || '{}')
    }));
  }

  /**
   * Close database connection
   */
  close() {
    return new Promise((resolve) => {
      if (this.db) {
        this.db.close((err) => {
          if (err) {
            console.error('Error closing database:', err);
          } else {
            console.log('Database connection closed');
          }
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

module.exports = DatabaseManager;