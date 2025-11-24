// App.tsx
import React, { useRef, useEffect, useState } from 'react';
import './App.css';

type Note = {
  id: number;
  title: string;
};

const notesSeed: Note[] = [
  { id: 1, title: 'First note' },
  { id: 2, title: 'Ideas' },
  { id: 3, title: 'Todo' },
];

const GRID_SPACING = 30;
const DOT_RADIUS = 1.5;

const App: React.FC = () => {
  const [notes] = useState<Note[]>(notesSeed);
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(1);

  return (
    <div className="app-root">
      <div className="sidebar">
        <h2>Notes</h2>
        <ul className="notes-list">
          {notes.map((note) => (
            <li
              key={note.id}
              className={
                'note-item' +
                (note.id === selectedNoteId ? ' note-item--active' : '')
              }
              onClick={() => setSelectedNoteId(note.id)}
            >
              {note.title}
            </li>
          ))}
        </ul>
      </div>

      <div className="canvas-pane">
        <h2 className="canvas-title">Infinite dotted canvas</h2>
        <DottedDrawingCanvas />
      </div>
    </div>
  );
};

const DottedDrawingCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const isPanning = useRef(false);
  const lastPanPos = useRef({ x: 0, y: 0 });

  const isDrawing = useRef(false);
  const lastDrawPos = useRef<{ x: number; y: number } | null>(null);
  const strokes = useRef<Array<Array<{ x: number; y: number }>>>([]);

  // Resize canvas to container size + device pixel ratio
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(ctx, rect.width, rect.height, scale, offset, strokes.current);
    };

    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [scale, offset]);

  // Draw everything (grid + strokes)
  const draw = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    scaleValue: number,
    offs: { x: number; y: number },
    allStrokes: Array<Array<{ x: number; y: number }>>
  ) => {
    ctx.clearRect(0, 0, width, height);
    ctx.save();

    // Apply pan and zoom
    ctx.translate(offs.x, offs.y);
    ctx.scale(scaleValue, scaleValue);

    // Draw dotted grid in world space
    const spacing = GRID_SPACING;
    const halfW = width / scaleValue;
    const halfH = height / scaleValue;

    const startX =
      Math.floor((-offs.x / scaleValue - halfW) / spacing) * spacing;
    const endX =
      Math.floor((-offs.x / scaleValue + width) / spacing + 1) * spacing;
    const startY =
      Math.floor((-offs.y / scaleValue - halfH) / spacing) * spacing;
    const endY =
      Math.floor((-offs.y / scaleValue + height) / spacing + 1) * spacing;

    ctx.fillStyle = '#ccc';
    for (let x = startX; x < endX; x += spacing) {
      for (let y = startY; y < endY; y += spacing) {
        ctx.beginPath();
        ctx.arc(x, y, DOT_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw user strokes
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2 / scaleValue;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    allStrokes.forEach((stroke) => {
      if (stroke.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i].x, stroke[i].y);
      }
      ctx.stroke();
    });

    ctx.restore();
  };

  // Redraw when scale/offset or strokes change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    draw(ctx, rect.width, rect.height, scale, offset, strokes.current);
  }, [scale, offset]);

  const toWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left - offset.x) / scale;
    const y = (clientY - rect.top - offset.y) / scale;
    return { x, y };
  };

  const handleMouseDown: React.MouseEventHandler<HTMLCanvasElement> = (e) => {
    // Left click -> draw, Middle or Right -> pan
    if (e.button === 0) {
      isDrawing.current = true;
      const point = toWorldCoords(e.clientX, e.clientY);
      lastDrawPos.current = point;
      strokes.current.push([point]);
    } else {
      isPanning.current = true;
      lastPanPos.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handleMouseMove: React.MouseEventHandler<HTMLCanvasElement> = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();

    if (isPanning.current) {
      const dx = e.clientX - lastPanPos.current.x;
      const dy = e.clientY - lastPanPos.current.y;
      lastPanPos.current = { x: e.clientX, y: e.clientY };
      setOffset((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
      draw(
        ctx,
        rect.width,
        rect.height,
        scale,
        {
          x: offset.x + dx,
          y: offset.y + dy,
        },
        strokes.current
      );
      return;
    }

    if (isDrawing.current) {
      const pt = toWorldCoords(e.clientX, e.clientY);
      const currentStroke = strokes.current[strokes.current.length - 1];
      currentStroke.push(pt);
      draw(ctx, rect.width, rect.height, scale, offset, strokes.current);
    }
  };

  const handleMouseUpOrLeave: React.MouseEventHandler<
    HTMLCanvasElement
  > = () => {
    isDrawing.current = false;
    isPanning.current = false;
    lastDrawPos.current = null;
  };

  const handleWheel: React.WheelEventHandler<HTMLCanvasElement> = (e) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    const zoomIntensity = 0.0015;
    const wheel = e.deltaY;
    const zoom = 1 - wheel * zoomIntensity;

    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    setScale((prevScale) => {
      const newScale = Math.max(0.2, Math.min(4, prevScale * zoom));
      const scaleRatio = newScale / prevScale;

      // Keep mouse position stable while zooming
      setOffset((prevOffset) => ({
        x: mouseX - (mouseX - prevOffset.x) * scaleRatio,
        y: mouseY - (mouseY - prevOffset.y) * scaleRatio,
      }));

      return newScale;
    });
  };

  return (
    <canvas
      ref={canvasRef}
      className="dotted-canvas"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUpOrLeave}
      onMouseLeave={handleMouseUpOrLeave}
      onWheel={handleWheel}
    />
  );
};

export default App;
