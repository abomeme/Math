import React, { useEffect, useRef } from 'react';

interface RosesConfettiOverlayProps {
  active: boolean;
  durationMs?: number;
  continuous?: boolean;
  onComplete?: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  kind: 'confetti' | 'rose' | 'star';
  opacity: number;
  swayPhase: number;
}

const COLORS = [
  '#E11D48',
  '#F59E0B',
  '#0284C7',
  '#10B981',
  '#EC4899',
  '#FACC15',
];

export const RosesConfettiOverlay: React.FC<RosesConfettiOverlayProps> = ({
  active,
  durationMs = 4500,
  continuous = false,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (prefersReduced) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const makeParticle = (startAbove = true): Particle => {
      const rand = Math.random();
      const kind: Particle['kind'] =
        rand < 0.28 ? 'rose' : rand < 0.44 ? 'star' : 'confetti';
      return {
        x: Math.random() * canvas.width,
        y: startAbove ? -20 - Math.random() * 260 : Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 1.8,
        vy: 1.8 + Math.random() * 3.1,
        size: kind === 'rose' ? 22 + Math.random() * 10 : 8 + Math.random() * 8,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.08,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        kind,
        opacity: 1,
        swayPhase: Math.random() * Math.PI * 2,
      };
    };

    const particles: Particle[] = Array.from({ length: 85 }, () =>
      makeParticle(true)
    );

    const startTime = performance.now();
    let frameId = 0;

    const draw = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const fading = !continuous && elapsed > durationMs - 1000;
      const fadeAlpha = fading
        ? Math.max(0, (durationMs - elapsed) / 1000)
        : 1;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.swayPhase += 0.03;
        p.x += p.vx + Math.sin(p.swayPhase) * 0.9;
        p.y += p.vy;
        p.rotation += p.vRot;

        if (p.y > canvas.height + 40) {
          if (continuous || elapsed < durationMs - 1200) {
            particles[i] = makeParticle(true);
            continue;
          }
        }

        ctx.save();
        ctx.globalAlpha = p.opacity * fadeAlpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        if (p.kind === 'rose') {
          ctx.font = `${Math.round(p.size)}px serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🌹', 0, 0);
        } else if (p.kind === 'star') {
          ctx.font = `${Math.round(p.size + 4)}px serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✨', 0, 0);
        } else {
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size * 0.3, p.size, p.size * 0.6);
        }

        ctx.restore();
      }

      if (continuous || elapsed < durationMs) {
        frameId = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        onComplete?.();
      }
    };

    frameId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', resize);
    };
  }, [active, durationMs, continuous, onComplete]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
};
