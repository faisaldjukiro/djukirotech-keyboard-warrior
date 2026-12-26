import { useEffect, useRef, useState } from 'react';
import type { GameEngine } from '../game/engine';

export function useArenaFullscreen(engine: GameEngine) {
  const arenaRef = useRef<HTMLElement>(null);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [changing, setChanging] = useState(false);
  const requestedExit = useRef(false);

  useEffect(() => {
    let wasFullscreen = false;
    const sync = () => {
      const active = document.fullscreenElement === arenaRef.current;
      setNativeFullscreen(active);
      // Browsers consume Esc in native fullscreen. Preserve its pause behavior
      // when the browser exits fullscreen without our exit button.
      if (
        wasFullscreen &&
        !active &&
        !requestedExit.current &&
        engine.status === 'playing'
      )
        engine.togglePause();
      if (!active) requestedExit.current = false;
      wasFullscreen = active;
    };
    const exitOnEscape = (event: KeyboardEvent) => {
      if (
        event.key !== 'Escape' ||
        document.fullscreenElement !== arenaRef.current
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      void document.exitFullscreen().catch(() => {});
    };
    document.addEventListener('fullscreenchange', sync);
    window.addEventListener('keydown', exitOnEscape, true);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      window.removeEventListener('keydown', exitOnEscape, true);
    };
  }, [engine]);

  useEffect(() => {
    if (!expanded) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setExpanded(false);
      if (engine.status === 'playing') engine.togglePause();
    };
    window.addEventListener('keydown', exitOnEscape, true);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', exitOnEscape, true);
    };
  }, [expanded, engine]);

  const toggleFullscreen = async () => {
    const arena = arenaRef.current;
    if (!arena || changing) return;
    if (expanded) {
      setExpanded(false);
      return;
    }
    setChanging(true);
    try {
      if (document.fullscreenElement === arena) {
        requestedExit.current = true;
        await document.exitFullscreen();
      } else if (
        arena.requestFullscreen &&
        document.fullscreenEnabled !== false
      ) {
        await arena.requestFullscreen();
      } else setExpanded(true);
    } catch {
      requestedExit.current = false;
      // Still offer an arena-only view if fullscreen is unavailable or denied.
      if (document.fullscreenElement !== arena) setExpanded(true);
    } finally {
      setChanging(false);
    }
  };

  return {
    arenaRef,
    fullscreen: nativeFullscreen || expanded,
    changing,
    toggleFullscreen,
  };
}
