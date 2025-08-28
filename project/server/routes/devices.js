const express = require('express');
const router = express.Router();

/**
 * Device Management API Routes
 * Handles device discovery, registration, and monitoring
 */

// Get all devices
router.get('/', async (req, res) => {
  try {
    const dbManager = req.app.locals.dbManager;
    const metadataCapture = req.app.locals.metadataCapture;
    
    // Get devices from database
    const dbDevices = await dbManager.getDevices();
    
    // Get currently connected devices
    const connectedDevices = metadataCapture.getDevices();
    
    // Merge data
    const devices = dbDevices.map(dbDevice => {
      const connected = connectedDevices.find(cd => cd.id === dbDevice.id);
      return {
        ...dbDevice,
        isConnected: !!connected,
        lastSeen: connected ? connected.lastSeen : dbDevice.last_seen
      };
    });
    
    // Add any new connected devices not in database
    connectedDevices.forEach(connected => {
      if (!devices.find(d => d.id === connected.id)) {
        devices.push({
          ...connected,
          isConnected: true
        });
      }
    });
    
    res.json(devices);
  } catch (error) {
    console.error('Error fetching devices:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get device by ID
router.get('/:deviceId', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const dbManager = req.app.locals.dbManager;
    
    const device = await dbManager.getQuery(
      'SELECT * FROM devices WHERE id = ?',
      [deviceId]
    );
    
    if (!device) {
      return res.status(404).json({ error: 'Device not found' });
    }
    
    // Parse capabilities
    device.capabilities = JSON.parse(device.capabilities || '[]');
    
    res.json(device);
  } catch (error) {
    console.error('Error fetching device:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Register/update device
router.post('/', async (req, res) => {
  try {
    const deviceData = req.body;
    const dbManager = req.app.locals.dbManager;
    
    const device = {
      id: deviceData.id,
      name: deviceData.name,
      platform: deviceData.platform,
      model: deviceData.model,
      version: deviceData.version,
      ipAddress: deviceData.ipAddress,
      macAddress: deviceData.macAddress,
      capabilities: deviceData.capabilities || [],
      lastSeen: Date.now()
    };
    
    await dbManager.insertDevice(device);
    
    res.json({
      message: 'Device registered successfully',
      device
    });
  } catch (error) {
    console.error('Error registering device:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Get device metadata statistics
router.get('/:deviceId/stats', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const { timeRange = 24 * 60 * 60 * 1000 } = req.query;
    const dbManager = req.app.locals.dbManager;
    
    const now = Date.now();
    const startTime = now - parseInt(timeRange);
    
    // Get basic stats
    const totalMessages = await dbManager.getQuery(
      'SELECT COUNT(*) as count FROM metadata WHERE device_id = ? AND timestamp >= ?',
      [deviceId, startTime]
    );
    
    const avgPacketSize = await dbManager.getQuery(
      'SELECT AVG(packet_size) as avg FROM metadata WHERE device_id = ? AND timestamp >= ?',
      [deviceId, startTime]
    );
    
    // Get application distribution
    const appDistribution = await dbManager.getAllQuery(
      `SELECT application, COUNT(*) as count 
       FROM metadata 
       WHERE device_id = ? AND timestamp >= ? 
       GROUP BY application 
       ORDER BY count DESC`,
      [deviceId, startTime]
    );
    
    // Get hourly activity
    const hourlyActivity = await dbManager.getAllQuery(
      `SELECT 
        strftime('%H', datetime(timestamp/1000, 'unixepoch')) as hour,
        COUNT(*) as count 
       FROM metadata 
       WHERE device_id = ? AND timestamp >= ?
       GROUP BY hour 
       ORDER BY hour`,
      [deviceId, startTime]
    );
    
    // Get protocol distribution
    const protocolDistribution = await dbManager.getAllQuery(
      `SELECT protocol, COUNT(*) as count 
       FROM metadata 
       WHERE device_id = ? AND timestamp >= ?
       GROUP BY protocol 
       ORDER BY count DESC`,
      [deviceId, startTime]
    );
    
    res.json({
      deviceId,
      timeRange: parseInt(timeRange),
      totalMessages: totalMessages.count,
      averagePacketSize: Math.round(avgPacketSize.avg || 0),
      applicationDistribution: appDistribution,
      hourlyActivity: hourlyActivity,
      protocolDistribution: protocolDistribution
    });
  } catch (error) {
    console.error('Error fetching device stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start monitoring device
router.post('/:deviceId/monitor', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const metadataCapture = req.app.locals.metadataCapture;
    
    // Check if device exists
    const devices = metadataCapture.getDevices();
    const device = devices.find(d => d.id === deviceId);
    
    if (!device) {
      return res.status(404).json({ error: 'Device not found' });
    }
    
    // Start monitoring (this would trigger specific monitoring for the device)
    // For now, we'll just acknowledge the request
    res.json({
      message: `Monitoring started for device ${deviceId}`,
      deviceId,
      status: 'monitoring'
    });
  } catch (error) {
    console.error('Error starting device monitoring:', error);
    res.status(500).json({ error: 'Failed to start monitoring' });
  }
});

// Stop monitoring device
router.post('/:deviceId/stop-monitor', async (req, res) => {
  try {
    const { deviceId } = req.params;
    
    res.json({
      message: `Monitoring stopped for device ${deviceId}`,
      deviceId,
      status: 'stopped'
    });
  } catch (error) {
    console.error('Error stopping device monitoring:', error);
    res.status(500).json({ error: 'Failed to stop monitoring' });
  }
});

// Get device capabilities
router.get('/:deviceId/capabilities', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const metadataCapture = req.app.locals.metadataCapture;
    
    const devices = metadataCapture.getDevices();
    const device = devices.find(d => d.id === deviceId);
    
    if (!device) {
      return res.status(404).json({ error: 'Device not found' });
    }
    
    const capabilities = {
      networkMonitoring: device.capabilities.includes('network_monitoring'),
      appMetadata: device.capabilities.includes('app_metadata'),
      logcatAccess: device.capabilities.includes('logcat_access'),
      systemLogs: device.capabilities.includes('system_logs'),
      realTimeAnalysis: true,
      historicalData: true
    };
    
    res.json({
      deviceId,
      capabilities,
      platform: device.platform,
      supportedFeatures: Object.keys(capabilities).filter(key => capabilities[key])
    });
  } catch (error) {
    console.error('Error fetching device capabilities:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete device
router.delete('/:deviceId', async (req, res) => {
  try {
    const { deviceId } = req.params;
    const dbManager = req.app.locals.dbManager;
    
    // Delete device and associated data
    await dbManager.runQuery('DELETE FROM devices WHERE id = ?', [deviceId]);
    await dbManager.runQuery('DELETE FROM metadata WHERE device_id = ?', [deviceId]);
    await dbManager.runQuery('DELETE FROM analysis_results WHERE device_id = ?', [deviceId]);
    await dbManager.runQuery('DELETE FROM alerts WHERE device_id = ?', [deviceId]);
    
    res.json({
      message: 'Device deleted successfully',
      deviceId
    });
  } catch (error) {
    console.error('Error deleting device:', error);
    res.status(500).json({ error: 'Delete failed' });
  }
});

module.exports = router;