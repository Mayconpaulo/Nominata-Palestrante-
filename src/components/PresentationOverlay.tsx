import React, {useEffect, useRef, useState} from 'react';
import {Minimize2} from 'lucide-react';
import {
  PREVIEW_DIMENSIONS,
  renderPlateToCanvas,
  type PlateConfig,
} from '../utils/metallicRenderer';

interface PresentationOverlayProps {
  isOpen: boolean;
  config: PlateConfig;
  onClose: () => void;
}

export const PresentationOverlay: React.FC<PresentationOverlayProps> = ({
  isOpen,
  config,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const [showExitHint, setShowExitHint] = useState(false);

  // Render full-resolution artwork onto the presentation canvas
  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    let cancelled = false;
    void renderPlateToCanvas(canvasRef.current, config, PREVIEW_DIMENSIONS).catch(() => {
      if (!cancelled) {
        // Fallback already drawn by renderer
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, config]);

  // Sync with browser Fullscreen API when available
  useEffect(() => {
    if (!isOpen) return;

    const el = containerRef.current;
    let enteredNativeFullscreen = false;

    if (el && typeof el.requestFullscreen === 'function') {
      el.requestFullscreen()
        .then(() => {
          enteredNativeFullscreen = true;
        })
        .catch(() => {
          // Iframe or iOS Safari fallback: CSS fixed viewport overlay stays active
        });
    }

    const handleFullscreenChange = () => {
      if (enteredNativeFullscreen && !document.fullscreenElement) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
      if (document.fullscreenElement === el && typeof document.exitFullscreen === 'function') {
        document.exitFullscreen().catch(() => {});
      }
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleSurfaceClick = () => {
    setShowExitHint(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setShowExitHint(false);
    }, 2200);
  };

  const handleExitClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClose();
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Modo apresentação em tela cheia"
      onClick={handleSurfaceClick}
      onDoubleClick={onClose}
      className="fixed inset-0 z-50 flex h-dvh w-screen items-center justify-center bg-[#0a0102] select-none overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        width={PREVIEW_DIMENSIONS.width}
        height={PREVIEW_DIMENSIONS.height}
        className="h-full w-full object-contain"
      />

      {showExitHint && (
        <button
          type="button"
          onClick={handleExitClick}
          className="fixed right-5 bottom-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-black/70 px-4 py-2 text-xs font-medium text-white/90 backdrop-blur-md transition-opacity hover:bg-black/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c69f5d] whitespace-nowrap cursor-pointer"
        >
          <Minimize2 className="h-4 w-4" aria-hidden="true" />
          <span>Sair da tela cheia</span>
        </button>
      )}
    </div>
  );
};
