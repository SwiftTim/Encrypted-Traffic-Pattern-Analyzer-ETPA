const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');

/**
 * Analysis API Routes
 * Handles ML analysis, anomaly detection, and pattern recognition
 */

// Run analysis on metadata
router.post('/run', async (req, res) => {
  try {
    const { 
      deviceId, 
      startTime, 
      endTime, 
      analysisType = 'anomaly_detection',
      parameters = {} 
    } = req.body;
    
    if (!startTime || !endTime) {
      return res.status(400).json({
        error: 'startTime and endTime are required'
      });
    }
    
    const dbManager = req.app.locals.dbManager;
    const analysisEngine = req.app.locals.analysisEngine;
    
    // Get metadata for analysis
    const metadata = await dbManager.getMetadataByTimeRange(
      startTime,
      endTime,
      deviceId
    );
    
    if (metadata.length === 0) {
      return res.status(400).json({
        error: 'No metadata found for the specified time range'
      });
    }
    
    // Run analysis
    const analysisResult = await analysisEngine.runAnalysis(
      analysisType,
      metadata,
      parameters
    );
    
    // Store results
    const resultId = uuidv4();
    await dbManager.insertAnalysisResult({
      id: resultId,
      analysisType,
      deviceId: deviceId || 'all',
      startTime,
      endTime,
      anomalyScore: analysisResult.anomalyScore,
      anomalyType: analysisResult.anomalyType,
      confidence: analysisResult.confidence,
      severity: analysisResult.severity,
      description: analysisResult.description,
      metadataIds: analysisResult.metadataIds
    });
    
    res.json({
      analysisId: resultId,
      ...analysisResult
    });
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ error: 'Analysis failed' });
  }
});

// Get analysis results
router.get('/results', async (req, res) => {
  try {
    const { limit = 50, offset = 0, deviceId, analysisType } = req.query;
    const dbManager = req.app.locals.dbManager;
    
    let sql = 'SELECT * FROM analysis_results WHERE 1=1';
    let params = [];
    
    if (deviceId) {
      sql += ' AND device_id = ?';
      params.push(deviceId);
    }
    
    if (analysisType) {
      sql += ' AND analysis_type = ?';
      params.push(analysisType);
    }
    
    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));
    
    const results = await dbManager.getAllQuery(sql, params);
    
    // Parse metadata_ids
    const parsedResults = results.map(result => ({
      ...result,
      metadataIds: JSON.parse(result.metadata_ids || '[]')
    }));
    
    res.json(parsedResults);
  } catch (error) {
    console.error('Error fetching analysis results:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get specific analysis result
router.get('/results/:analysisId', async (req, res) => {
  try {
    const { analysisId } = req.params;
    const dbManager = req.app.locals.dbManager;
    
    const result = await dbManager.getQuery(
      'SELECT * FROM analysis_results WHERE id = ?',
      [analysisId]
    );
    
    if (!result) {
      return res.status(404).json({ error: 'Analysis result not found' });
    }
    
    // Parse metadata_ids
    result.metadataIds = JSON.parse(result.metadata_ids || '[]');
    
    res.json(result);
  } catch (error) {
    console.error('Error fetching analysis result:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get analysis statistics
router.get('/stats', async (req, res) => {
  try {
    const { timeRange = 24 * 60 * 60 * 1000, deviceId } = req.query;
    const dbManager = req.app.locals.dbManager;
    
    const now = Date.now();
    const startTime = now - parseInt(timeRange);
    
    let sql = `SELECT 
      analysis_type,
      severity,
      COUNT(*) as count,
      AVG(anomaly_score) as avg_score,
      AVG(confidence) as avg_confidence
    FROM analysis_results 
    WHERE created_at >= datetime(?, 'unixepoch')`;
    
    let params = [startTime / 1000];
    
    if (deviceId) {
      sql += ' AND device_id = ?';
      params.push(deviceId);
    }
    
    sql += ' GROUP BY analysis_type, severity ORDER BY count DESC';
    
    const stats = await dbManager.getAllQuery(sql, params);
    
    // Get total counts
    const totalSql = `SELECT COUNT(*) as total FROM analysis_results WHERE created_at >= datetime(?, 'unixepoch')`;
    const totalParams = [startTime / 1000];
    
    if (deviceId) {
      totalSql += ' AND device_id = ?';
      totalParams.push(deviceId);
    }
    
    const total = await dbManager.getQuery(totalSql, totalParams);
    
    res.json({
      total: total.total,
      breakdown: stats,
      timeRange: parseInt(timeRange)
    });
  } catch (error) {
    console.error('Error fetching analysis stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get available analysis types
router.get('/types', (req, res) => {
  const analysisTypes = [
    {
      id: 'anomaly_detection',
      name: 'Anomaly Detection',
      description: 'Detect unusual patterns in network traffic',
      parameters: [
        { name: 'threshold', type: 'number', default: 0.85, min: 0.5, max: 0.99 },
        { name: 'window_size', type: 'number', default: 60, min: 10, max: 300 },
        { name: 'sensitivity', type: 'string', default: 'medium', options: ['low', 'medium', 'high'] }
      ]
    },
    {
      id: 'pattern_analysis',
      name: 'Pattern Analysis',
      description: 'Identify communication patterns and behaviors',
      parameters: [
        { name: 'cluster_count', type: 'number', default: 5, min: 2, max: 20 },
        { name: 'time_window', type: 'number', default: 3600, min: 300, max: 86400 }
      ]
    },
    {
      id: 'burst_detection',
      name: 'Burst Detection',
      description: 'Detect sudden spikes in communication activity',
      parameters: [
        { name: 'burst_threshold', type: 'number', default: 10, min: 3, max: 50 },
        { name: 'time_window', type: 'number', default: 30, min: 5, max: 300 }
      ]
    },
    {
      id: 'behavioral_analysis',
      name: 'Behavioral Analysis',
      description: 'Analyze user communication behaviors and habits',
      parameters: [
        { name: 'baseline_days', type: 'number', default: 7, min: 1, max: 30 },
        { name: 'deviation_threshold', type: 'number', default: 2.0, min: 1.0, max: 5.0 }
      ]
    }
  ];
  
  res.json(analysisTypes);
});

// Run real-time analysis
router.post('/realtime', async (req, res) => {
  try {
    const { deviceId, analysisType = 'anomaly_detection', parameters = {} } = req.body;
    const analysisEngine = req.app.locals.analysisEngine;
    
    // Start real-time analysis
    const analysisId = uuidv4();
    analysisEngine.startRealTimeAnalysis(analysisId, {
      deviceId,
      analysisType,
      parameters
    });
    
    res.json({
      analysisId,
      message: 'Real-time analysis started',
      status: 'running'
    });
  } catch (error) {
    console.error('Real-time analysis error:', error);
    res.status(500).json({ error: 'Failed to start real-time analysis' });
  }
});

// Stop real-time analysis
router.post('/realtime/:analysisId/stop', async (req, res) => {
  try {
    const { analysisId } = req.params;
    const analysisEngine = req.app.locals.analysisEngine;
    
    analysisEngine.stopRealTimeAnalysis(analysisId);
    
    res.json({
      analysisId,
      message: 'Real-time analysis stopped',
      status: 'stopped'
    });
  } catch (error) {
    console.error('Stop real-time analysis error:', error);
    res.status(500).json({ error: 'Failed to stop real-time analysis' });
  }
});

// Export analysis results
router.get('/export/:analysisId', async (req, res) => {
  try {
    const { analysisId } = req.params;
    const { format = 'json' } = req.query;
    const dbManager = req.app.locals.dbManager;
    
    const result = await dbManager.getQuery(
      'SELECT * FROM analysis_results WHERE id = ?',
      [analysisId]
    );
    
    if (!result) {
      return res.status(404).json({ error: 'Analysis result not found' });
    }
    
    // Get associated metadata
    const metadataIds = JSON.parse(result.metadata_ids || '[]');
    let metadata = [];
    
    if (metadataIds.length > 0) {
      const placeholders = metadataIds.map(() => '?').join(',');
      metadata = await dbManager.getAllQuery(
        `SELECT * FROM metadata WHERE id IN (${placeholders})`,
        metadataIds
      );
    }
    
    const exportData = {
      analysis: {
        ...result,
        metadataIds: JSON.parse(result.metadata_ids || '[]')
      },
      metadata
    };
    
    if (format === 'csv') {
      // Convert to CSV format
      let csv = 'Analysis Results\n';
      csv += `ID,${result.id}\n`;
      csv += `Type,${result.analysis_type}\n`;
      csv += `Device,${result.device_id}\n`;
      csv += `Score,${result.anomaly_score}\n`;
      csv += `Confidence,${result.confidence}\n`;
      csv += `Severity,${result.severity}\n`;
      csv += `Description,${result.description}\n\n`;
      
      csv += 'Associated Metadata\n';
      csv += 'ID,Timestamp,Source IP,Destination IP,Packet Size,Protocol\n';
      
      metadata.forEach(item => {
        csv += `${item.id},${item.timestamp},${item.source_ip},${item.destination_ip},${item.packet_size},${item.protocol}\n`;
      });
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=analysis_${analysisId}.csv`);
      res.send(csv);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename=analysis_${analysisId}.json`);
      res.json(exportData);
    }
  } catch (error) {
    console.error('Export analysis error:', error);
    res.status(500).json({ error: 'Export failed' });
  }
});

module.exports = router;