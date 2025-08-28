const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');

/**
 * Metadata API Routes
 * Handles metadata capture, retrieval, and analysis endpoints
 */

// Get metadata by time range
router.get('/', async (req, res) => {
  try {
    const { 
      startTime, 
      endTime, 
      deviceId, 
      limit = 1000, 
      offset = 0 
    } = req.query;
    
    const dbManager = req.app.locals.dbManager;
    
    if (!startTime || !endTime) {
      return res.status(400).json({
        error: 'startTime and endTime parameters are required'
      });
    }
    
    const metadata = await dbManager.getMetadataByTimeRange(
      parseInt(startTime),
      parseInt(endTime),
      deviceId
    );
    
    // Apply pagination
    const paginatedData = metadata.slice(
      parseInt(offset),
      parseInt(offset) + parseInt(limit)
    );
    
    res.json({
      data: paginatedData,
      total: metadata.length,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (error) {
    console.error('Error fetching metadata:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get metadata statistics
router.get('/stats', async (req, res) => {
  try {
    const { timeRange = 24 * 60 * 60 * 1000 } = req.query;
    const dbManager = req.app.locals.dbManager;
    
    const stats = await dbManager.getMetadataStats(parseInt(timeRange));
    
    res.json(stats);
  } catch (error) {
    console.error('Error fetching metadata stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get real-time metadata stream
router.get('/stream', (req, res) => {
  // Set up Server-Sent Events
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Cache-Control'
  });
  
  const metadataCapture = req.app.locals.metadataCapture;
  
  // Send initial connection message
  res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);
  
  // Listen for metadata events
  const onMetadata = (metadata) => {
    res.write(`data: ${JSON.stringify({ 
      type: 'metadata', 
      data: metadata 
    })}\n\n`);
  };
  
  metadataCapture.on('metadataCapture', onMetadata);
  
  // Handle client disconnect
  req.on('close', () => {
    metadataCapture.removeListener('metadataCapture', onMetadata);
  });
});

// Upload metadata file
router.post('/upload', async (req, res) => {
  try {
    const { data, format = 'json' } = req.body;
    
    if (!data) {
      return res.status(400).json({ error: 'No data provided' });
    }
    
    const dbManager = req.app.locals.dbManager;
    let parsedData = [];
    
    if (format === 'json') {
      parsedData = Array.isArray(data) ? data : [data];
    } else if (format === 'csv') {
      // Parse CSV data
      const lines = data.split('\n');
      const headers = lines[0].split(',');
      
      for (let i = 1; i < lines.length; i++) {
        if (lines[i].trim()) {
          const values = lines[i].split(',');
          const entry = {};
          headers.forEach((header, index) => {
            entry[header.trim()] = values[index]?.trim();
          });
          parsedData.push(entry);
        }
      }
    }
    
    // Transform data to match our schema
    const transformedData = parsedData.map(item => ({
      id: uuidv4(),
      timestamp: item.timestamp || Date.now(),
      deviceId: item.deviceId || item.device_id || 'uploaded',
      sourceIP: item.sourceIP || item.source_ip || '0.0.0.0',
      sourcePort: parseInt(item.sourcePort || item.source_port || 0),
      destinationIP: item.destinationIP || item.destination_ip || '0.0.0.0',
      destinationPort: parseInt(item.destinationPort || item.destination_port || 0),
      packetSize: parseInt(item.packetSize || item.packet_size || item.messageSize || 0),
      direction: item.direction || 'unknown',
      protocol: item.protocol || 'unknown',
      encrypted: Boolean(item.encrypted),
      application: item.application || 'unknown'
    }));
    
    await dbManager.insertMetadataBatch(transformedData);
    
    res.json({
      message: 'Metadata uploaded successfully',
      count: transformedData.length
    });
  } catch (error) {
    console.error('Error uploading metadata:', error);
    res.status(500).json({ error: 'Failed to upload metadata' });
  }
});

// Get metadata export
router.get('/export', async (req, res) => {
  try {
    const { 
      startTime, 
      endTime, 
      deviceId, 
      format = 'json' 
    } = req.query;
    
    const dbManager = req.app.locals.dbManager;
    
    if (!startTime || !endTime) {
      return res.status(400).json({
        error: 'startTime and endTime parameters are required'
      });
    }
    
    const metadata = await dbManager.getMetadataByTimeRange(
      parseInt(startTime),
      parseInt(endTime),
      deviceId
    );
    
    if (format === 'csv') {
      // Convert to CSV
      const headers = [
        'id', 'timestamp', 'device_id', 'source_ip', 'source_port',
        'destination_ip', 'destination_port', 'packet_size', 'direction',
        'protocol', 'encrypted', 'application'
      ];
      
      let csv = headers.join(',') + '\n';
      metadata.forEach(row => {
        csv += headers.map(header => row[header] || '').join(',') + '\n';
      });
      
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=metadata.csv');
      res.send(csv);
    } else {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', 'attachment; filename=metadata.json');
      res.json(metadata);
    }
  } catch (error) {
    console.error('Error exporting metadata:', error);
    res.status(500).json({ error: 'Export failed' });
  }
});

// Delete metadata
router.delete('/', async (req, res) => {
  try {
    const { startTime, endTime, deviceId } = req.body;
    const dbManager = req.app.locals.dbManager;
    
    let sql = 'DELETE FROM metadata WHERE 1=1';
    let params = [];
    
    if (startTime && endTime) {
      sql += ' AND timestamp BETWEEN ? AND ?';
      params.push(startTime, endTime);
    }
    
    if (deviceId) {
      sql += ' AND device_id = ?';
      params.push(deviceId);
    }
    
    const result = await dbManager.runQuery(sql, params);
    
    res.json({
      message: 'Metadata deleted successfully',
      deletedCount: result.changes
    });
  } catch (error) {
    console.error('Error deleting metadata:', error);
    res.status(500).json({ error: 'Delete failed' });
  }
});

module.exports = router;