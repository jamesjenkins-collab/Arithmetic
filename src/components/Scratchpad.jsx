import React, { useRef, useEffect, useState } from 'react';

export function Scratchpad({ onClose, question }) {
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [color, setColor] = useState('#2563eb');
    const [lineWidth, setLineWidth] = useState(3);

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        // Initial setup
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Save background to white if needed, but transparent is fine for overlay
    }, []);

    const startDrawing = (e) => {
        const { offsetX, offsetY } = getCoordinates(e);
        const ctx = canvasRef.current.getContext('2d');
        ctx.beginPath();
        ctx.moveTo(offsetX, offsetY);
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        setIsDrawing(true);
    };

    const draw = (e) => {
        if (!isDrawing) return;
        const { offsetX, offsetY } = getCoordinates(e);
        const ctx = canvasRef.current.getContext('2d');
        ctx.lineTo(offsetX, offsetY);
        ctx.stroke();
    };

    const endDrawing = () => {
        setIsDrawing(false);
    };

    const getCoordinates = (e) => {
        const canvas = canvasRef.current;
        const rect = canvas.getBoundingClientRect();

        let clientX, clientY;
        if (e.touches && e.touches.length > 0) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = e.clientX;
            clientY = e.clientY;
        }

        return {
            offsetX: (clientX - rect.left) * (canvas.width / rect.width),
            offsetY: (clientY - rect.top) * (canvas.height / rect.height)
        };
    };

    const clear = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    return (
        <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'white',
            zIndex: 50,
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 'inherit',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
        }}>
            <div style={{
                padding: '8px 12px',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#f8fafc'
            }}>
                <span style={{ fontSize: '10px', color: '#64748b', fontWeight: 'bold' }}>Q: {question}</span>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button onClick={() => setColor('#2563eb')} style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#2563eb', border: color === '#2563eb' ? '2px solid black' : 'none', padding: 0 }} />
                    <button onClick={() => setColor('#ef4444')} style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#ef4444', border: color === '#ef4444' ? '2px solid black' : 'none', padding: 0 }} />
                    <button onClick={() => setColor('#000000')} style={{ width: '16px', height: '16px', borderRadius: '50%', background: '#000000', border: color === '#000000' ? '2px solid black' : 'none', padding: 0 }} />
                    <button onClick={clear} style={{ fontSize: '10px', padding: '1px 6px' }} className="secondary">Clear</button>
                    <button onClick={onClose} style={{ fontSize: '10px', padding: '1px 6px', background: 'var(--ink)', color: 'white' }}>Done</button>
                </div>
            </div>

            <div style={{ flex: 1, position: 'relative', touchAction: 'none' }}>
                <canvas
                    ref={canvasRef}
                    width={400} // Default, will be scaled by CSS
                    height={300} // Default
                    style={{
                        width: '100%',
                        height: '100%',
                        cursor: 'crosshair',
                        touchAction: 'none'
                    }}
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={endDrawing}
                    onMouseLeave={endDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={endDrawing}
                />
            </div>
            <div style={{ padding: '4px 12px', fontSize: '10px', color: 'var(--muted)', background: '#f8fafc', textAlign: 'center' }}>
                Use your mouse or finger to work out the answer.
            </div>
        </div>
    );
}
