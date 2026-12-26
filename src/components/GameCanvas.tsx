import { useEffect, useRef } from 'react';
import { ARENA_HEIGHT, ARENA_WIDTH, GameEngine } from '../game/engine';
import { renderArena } from '../game/renderer';

export function GameCanvas({
  engine,
  fullscreen = false,
}: {
  engine: GameEngine;
  fullscreen?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fitArena = useRef(fullscreen);
  useEffect(() => {
    fitArena.current = fullscreen;
  }, [fullscreen]);
  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let frame = 0;
    let lastTime = performance.now();
    let visualTime = 0;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (
        (engine.status === 'playing' && !engine.ultimateCasting) ||
        engine.status === 'ready'
      )
        visualTime += dt;
      engine.update(dt);
      if (fitArena.current) {
        const scale = Math.min(
          canvas.width / ARENA_WIDTH,
          canvas.height / ARENA_HEIGHT
        );
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(
          scale,
          0,
          0,
          scale,
          (canvas.width - ARENA_WIDTH * scale) / 2,
          (canvas.height - ARENA_HEIGHT * scale) / 2
        );
      } else
        ctx.setTransform(
          canvas.width / ARENA_WIDTH,
          0,
          0,
          canvas.height / ARENA_HEIGHT,
          0,
          0
        );
      renderArena(ctx, engine, visualTime);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing)
        return;
      if (document.querySelector('[data-block-game-input]')) return;
      const active = document.activeElement;
      if (
        active instanceof HTMLInputElement ||
        active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLElement && active.isContentEditable)
      )
        return;
      if (engine.status !== 'playing' && engine.status !== 'paused') return;
      if (event.key === 'Escape' && document.fullscreenElement) return;
      if (engine.status === 'paused' && event.key !== 'Escape') return;
      if (
        event.key === ' ' ||
        event.key === 'Tab' ||
        event.key === 'Escape' ||
        event.key === 'Enter' ||
        (event.key === 'Backspace' && engine.ultimateCasting) ||
        event.key === 'ArrowUp' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' ||
        /^[a-zA-Z]$/.test(event.key)
      ) {
        // Spasi pada tombol yang terfokus juga harus masuk ke arena.
        event.preventDefault();
        if (!event.repeat) engine.handleKey(event.key);
      }
    };
    const pauseOnLeave = () => {
      if (engine.status === 'playing') engine.togglePause();
    };
    const onVisibility = () => {
      if (document.hidden) pauseOnLeave();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('blur', pauseOnLeave);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('blur', pauseOnLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [engine]);
  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      width={ARENA_WIDTH}
      height={ARENA_HEIGHT}
      role="img"
      aria-label="Arena pertarungan stickman. Ketik kata di atas musuh dan hindari serangan balik."
    />
  );
}
