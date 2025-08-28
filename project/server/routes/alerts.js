const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');

/**
 * Alerts API Routes
 * Handles alert management, notifications, and acknowledgments
 */

// Get all alerts
router.get('/', async (req, res) => {
  try {
    const { 
      limit = 50, 
      offset = 0, 
      severity, 
      acknowledged, 
      deviceId 
    } = req.query;
    
    const dbManager = req.app.locals.dbManager;
    
    let sql = 'SELECT * FROM alerts WHERE 1=1';
    let params = [];
    
    if (severity) {
      sql += ' AND severity = ?';
      params.push(severity);
    }
    
    if (acknowledged !== undefined) {
      sql += ' AND acknowledged = ?';
      params.push(acknowledged === 'true');
    }
    
    if (deviceId) {
      sql += ' AND device_id = ?';
      params.push(deviceId);
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const alerts = await dbManager.getAllQuery(sql, params);
    
    // Parse metadata JSON
    const parsedAlerts = alerts.map(alert => ({
      ...alert,
      metadata: JSON.parse(alert.metadata || '{}')
    }));
    
    res.json(parsedAlerts);
  } catch (error) {
    console.error('Error fetching alerts:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get alert by ID
router.get('/:alertId', async (req, res) => {
  try {
    const { alertId } = req.params;
    const dbManager = req.app.locals.dbManager;
    
    const alert = await dbManager.getQuery(
      'SELECT * FROM alerts WHERE id = ?',
      [alertId]
    );
    
    if (!alert) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    
    // Parse metadata
    alert.metadata = JSON.parse(alert.metadata || '{}');
    
    res.json(alert);
  } catch (error) {
    console.error('Error fetching alert:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create new alert
router.post('/', async (req, res) => {
  try {
    const {
      deviceId,
      alertType,
      severity,
      title,
      description,
      metadata = {}
    } = req.body;
    
    if (!alertType || !severity || !title) {
      return res.status(400).json({
        error: 'alertType, severity, and title are required'
      });
    }
    
    const dbManager = req.app.locals.dbManager;
    const alertId = uuidv4();
    
    const alert = {
      id: alertId,
      deviceId: deviceId || null,
      alertType,
      severity,
      title,
      description: description || '',
      metadata
    };
    
    await dbManager.insertAlert(alert);
    
    // Broadcast alert via WebSocket
    const wsManager = req.app.locals.wsManager;
    if (wsManager) {
      wsManager.broadcast({
        type: 'alert',
        data: alert
      });
    }
    
    res.status(201).json({
      message: 'Alert created successfully',
      alert
    });
  } catch (error) {
    console.error('Error creating alert:', error);
    res.status(500).json({ error: 'Failed to create alert' });
  }
});

// Acknowledge alert
router.post('/:alertId/acknowledge', async (req, res) => {
  try {
    const { alertId } = req.params;
    const dbManager = req.app.locals.dbManager;
    
    const result = await dbManager.runQuery(
      'UPDATE alerts SET acknowledged = TRUE WHERE id = ?',
      [alertId]
    );
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    
    res.json({
      message: 'Alert acknowledged successfully',
      alertId
    });
  } catch (error) {
    console.error('Error acknowledging alert:', error);
    res.status(500).json({ error: 'Failed to acknowledge alert' });
  }
});

// Acknowledge multiple alerts
router.post('/acknowledge-batch', async (req, res) => {
  try {
    const { alertIds } = req.body;
    
    if (!Array.isArray(alertIds) || alertIds.length === 0) {
      return res.status(400).json({
        error: 'alertIds array is required'
      });
    }
    
    const dbManager = req.app.locals.dbManager;
    const placeholders = alertIds.map(() => '?').join(',');
    
    const result = await dbManager.runQuery(
      `UPDATE alerts SET acknowledged = TRUE WHERE id IN (${placeholders})`,
      alertIds
    );
    
    res.json({
      message: 'Alerts acknowledged successfully',
      acknowledgedCount: result.changes
    });
  } catch (error) {
    console.error('Error acknowledging alerts:', error);
    res.status(500).json({ error: 'Failed to acknowledge alerts' });
  }
});

// Delete alert
router.delete('/:alertId', async (req, res) => {
  try {
    const { alertId } = req.params;
    const dbManager = req.app.locals.dbManager;
    
    const result = await dbManager.runQuery(
      'DELETE FROM alerts WHERE id = ?',
      [alertId]
    );
    
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Alert not found' });
    }
    
    res.json({
      message: 'Alert deleted successfully',
      alertId
    });
  } catch (error) {
    console.error('Error deleting alert:', error);
    res.status(500).json({ error: 'Failed to delete alert' });
  }
});

// Get alert statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const { timeRange = 24 * 60 * 60 * 1000, deviceId } = req.query;
    const dbManager = req.app.locals.dbManager;
    
    const now = Date.now();
    const startTime = now - parseInt(timeRange);
    
    let baseQuery = `FROM alerts WHERE created_at >= datetime(?, 'unixepoch')`;
    let params = [startTime / 1000];
    
    if (deviceId) {
      baseQuery += ' AND device_id = ?';
      params.push(deviceId);
    }
    
    // Total alerts
    const total = await dbManager.getQuery(
      `SELECT COUNT(*) as count ${baseQuery}`,
      params
    );
    
    // Unacknowledged alerts
    const unacknowledged = await dbManager.getQuery(
      `SELECT COUNT(*) as count ${baseQuery} AND acknowledged = FALSE`,
      params
    );
    
    // Severity breakdown
    const severityBreakdown = await dbManager.getAllQuery(
      `SELECT severity, COUNT(*) as count ${baseQuery} GROUP BY severity`,
      params
    );
    
    // Alert type breakdown
    const typeBreakdown = await dbManager.getAllQuery(
      `SELECT alert_type, COUNT(*) as count ${baseQuery} GROUP BY alert_type ORDER BY count DESC`,
      params
    );
    
    // Recent alerts trend (last 24 hours by hour)
    const trendQuery = `
      SELECT 
        strftime('%H', created_at) as hour,
        COUNT(*) as count 
      ${baseQuery} 
      GROUP BY hour 
      ORDER BY hour
    `;
    const trend = await dbManager.getAllQuery(trendQuery, params);
    
    res.json({
      total: total.count,
      unacknowledged: unacknowledged.count,
      severityBreakdown,
      typeBreakdown,
      trend,
      timeRange: parseInt(timeRange)
    });
  } catch (error) {
    console.error('Error fetching alert stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get alert types and their configurations
router.get('/types/config', (req, res) => {
  const alertTypes = [
    {
      id: 'anomaly_detected',
      name: 'Anomaly Detected',
      description: 'Unusual pattern detected in network traffic',
      severityLevels: ['low', 'medium', 'high', 'critical'],
      defaultSeverity: 'medium',
      autoAcknowledge: false
    },
    {
      id: 'burst_activity',
      name: 'Burst Activity',
      description: 'Sudden spike in communication activity',
      severityLevels: ['low', 'medium', 'high'],
      defaultSeverity: 'medium',
      autoAcknowledge: false
    },
    {
      id: 'off_hours_activity',
      name: 'Off-Hours Activity',
      description: 'Communication activity during unusual hours',
      severityLevels: ['low', 'medium'],
      defaultSeverity: 'low',
      autoAcknowledge: true
    },
    {
      id: 'large_data_transfer',
      name: 'Large Data Transfer',
      description: 'Unusually large data transfer detected',
      severityLevels: ['medium', 'high', 'critical'],
      defaultSeverity: 'high',
      autoAcknowledge: false
    },
    {
      id: 'device_disconnected',
      name: 'Device Disconnected',
      description: 'Monitored device has disconnected',
      severityLevels: ['low', 'medium'],
      defaultSeverity: 'low',
      autoAcknowledge: true
    },
    {
      id: 'analysis_failed',
      name: 'Analysis Failed',
      description: 'Analysis process encountered an error',
      severityLevels: ['medium', 'high'],
      defaultSeverity: 'medium',
      autoAcknowledge: false
    }
  ];
  
  res.json(alertTypes);
});

// Update alert configuration
router.put('/config', async (req, res) => {
  try {
    const { alertRules } = req.body;
    
    // In a real implementation, this would update alert configuration
    // For now, we'll just acknowledge the request
    
    res.json({
      message: 'Alert configuration updated successfully',
      rules: alertRules
    });
  } catch (error) {
    console.error('Error updating alert config:', error);
    res.status(500).json({ error: 'Failed to update configuration' });
  }
});

module.exports = router;