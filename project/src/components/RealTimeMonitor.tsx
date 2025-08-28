import React, { useEffect, useRef } from 'react';

interface RealTimeMonitorProps {
  data: any[];
  isActive: boolean;
}

const RealTimeMonitor: React.FC<RealTimeMonitorProps> = ({ data, isActive }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  useEffect(() => {
    if (!canvasRef.current || !isActive) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const animate = () => {
      // Set canvas size
      canvas.width = canvas.offsetWidth * 2;
      canvas.height = canvas.offsetHeight * 2;
      ctx.scale(2, 2);

      const width = canvas.offsetWidth;
      const height = canvas.offsetHeight;

      // Clear canvas with fade effect
      ctx.fillStyle = 'rgba(31, 41, 55, 0.1)';
      ctx.fillRect(0, 0, width, height);

      if (data.length === 0) {
        animationRef.current = requestAnimationFrame(animate);
        return;
      }

      const padding = 40;
      const chartWidth = width - padding * 2;
      const chartHeight = height - padding * 2;

      // Find min/max values
      const values = data.map(d => d.value);
      const minValue = Math.min(...values, 0);
      const maxValue = Math.max(...values, 100);
      const range = maxValue - minValue || 1;

      // Draw grid
      ctx.strokeStyle = '#374151';
      ctx.lineWidth = 1;
      
      // Horizontal grid lines
      for (let i = 0; i <= 4; i++) {
        const y = padding + (chartHeight / 4) * i;
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(width - padding, y);
        ctx.stroke();
      }

      // Draw line chart
      if (data.length > 1) {
        ctx.beginPath();
        ctx.strokeStyle = '#3B82F6';
        ctx.lineWidth = 2;

        data.forEach((point, index) => {
          const x = padding + (index / (data.length - 1)) * chartWidth;
          const y = padding + chartHeight - ((point.value - minValue) / range) * chartHeight;

          if (index === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        });
        ctx.stroke();

        // Draw points and anomalies
        data.forEach((point, index) => {
          const x = padding + (index / (data.length - 1)) * chartWidth;
          const y = padding + chartHeight - ((point.value - minValue) / range) * chartHeight;

          if (point.anomaly) {
            // Anomaly point with pulsing effect
            const time = Date.now() / 1000;
            const pulse = Math.sin(time * 4) * 0.5 + 0.5;
            const radius = 4 + pulse * 2;

            ctx.beginPath();
            ctx.fillStyle = '#EF4444';
            ctx.globalAlpha = 0.7;
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;

            // Anomaly alert ring
            ctx.beginPath();
            ctx.strokeStyle = '#EF4444';
            ctx.lineWidth = 2;
            ctx.arc(x, y, radius + 3, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            // Normal point
            ctx.beginPath();
            ctx.fillStyle = '#10B981';
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      }

      // Current value indicator
      if (data.length > 0) {
        const lastPoint = data[data.length - 1];
        const x = width - padding;
        const y = padding + chartHeight - ((lastPoint.value - minValue) / range) * chartHeight;

        // Pulsing current value indicator
        const time = Date.now() / 1000;
        const pulse = Math.sin(time * 3) * 0.5 + 0.5;
        const radius = 6 + pulse * 3;

        ctx.beginPath();
        ctx.fillStyle = lastPoint.anomaly ? '#EF4444' : '#3B82F6';
        ctx.globalAlpha = 0.6 + pulse * 0.4;
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Value label
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '12px system-ui';
        ctx.textAlign = 'right';
        ctx.fillText(lastPoint.value.toString(), x - 15, y - 10);
      }

      // Labels
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '10px system-ui';
      ctx.textAlign = 'right';

      // Y-axis labels
      for (let i = 0; i <= 4; i++) {
        const y = padding + (chartHeight / 4) * i + 4;
        const value = Math.round(maxValue - (i / 4) * range);
        ctx.fillText(value.toString(), padding - 10, y);
      }

      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [data, isActive]);

  return (
    <div className="h-64 w-full">
      <canvas
        ref={canvasRef}
        className="w-full h-full"
        style={{ width: '100%', height: '100%' }}
      />
      {!isActive && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-50 rounded-lg">
          <p className="text-gray-400">Real-time monitoring paused</p>
        </div>
      )}
    </div>
  );
};

export default RealTimeMonitor;