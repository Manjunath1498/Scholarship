import { useEffect, useRef, useState } from 'react';

interface BookPreloaderProps {
  message?: string;
  overlay?: boolean;
}

/* ─── animated progress 0→100 over ~2.8 s ─────────────────────────── */
function useProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    let frame: number;
    const start = performance.now();
    const duration = 2800; // ms
    function tick(now: number) {
      const elapsed = now - start;
      const next = Math.min(100, Math.floor((elapsed / duration) * 100));
      setPct(next);
      if (next < 100) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return pct;
}

/* ─── Book SVG (pure inline-styles, no CSS classes needed) ────────── */
function AnimatedBook() {
  const coverRef = useRef<HTMLDivElement>(null);
  const page1Ref = useRef<HTMLDivElement>(null);
  const page2Ref = useRef<HTMLDivElement>(null);
  const page3Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const CYCLE = 3200; // ms per cycle
    let raf: number;
    let startTime: number | null = null;

    function lerp(a: number, b: number, t: number) {
      return a + (b - a) * t;
    }
    // ease in-out cubic
    function ease(t: number) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    // For a given normalised time (0–1 in a cycle), return the cover angle
    function coverAngle(t: number): number {
      // open:  0→0.4  → 0 to -145
      // hold:  0.4→0.6 → -145
      // close: 0.6→0.95 → -145 to 0
      if (t < 0.4)  return lerp(0, -145, ease(t / 0.4));
      if (t < 0.6)  return -145;
      if (t < 0.95) return lerp(-145, 0, ease((t - 0.6) / 0.35));
      return 0;
    }

    // Page angles staggered slightly after cover
    function pageAngle(t: number, delay: number, peak: number): number {
      const start = 0.08 + delay;
      const holdS = 0.38 + delay;
      const holdE = 0.58 - delay;
      const end   = 0.90 - delay;
      if (t < start) return 0;
      if (t < holdS) return lerp(0, peak, ease((t - start) / (holdS - start)));
      if (t < holdE) return peak;
      if (t < end)   return lerp(peak, 0, ease((t - holdE) / (end - holdE)));
      return 0;
    }

    function frame(ts: number) {
      if (!startTime) startTime = ts;
      const t = ((ts - startTime) % CYCLE) / CYCLE;

      const ca = coverAngle(t);
      const p1 = pageAngle(t, 0,    -112);
      const p2 = pageAngle(t, 0.03, -95);
      const p3 = pageAngle(t, 0.06, -78);

      if (coverRef.current)
        coverRef.current.style.transform = `rotateY(${ca}deg)`;
      if (page1Ref.current)
        page1Ref.current.style.transform = `rotateY(${p1}deg)`;
      if (page2Ref.current)
        page2Ref.current.style.transform = `rotateY(${p2}deg)`;
      if (page3Ref.current)
        page3Ref.current.style.transform = `rotateY(${p3}deg)`;

      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const scene: React.CSSProperties = {
    width: 80,
    height: 100,
    position: 'relative',
    perspective: '400px',
    perspectiveOrigin: 'center center',
  };

  const inner: React.CSSProperties = {
    width: '100%',
    height: '100%',
    position: 'relative',
    transformStyle: 'preserve-3d',
  };

  const base: React.CSSProperties = {
    position: 'absolute',
    inset: 0,
    borderRadius: '2px 7px 7px 2px',
    transformOrigin: 'left center',
    transformStyle: 'preserve-3d',
    backfaceVisibility: 'hidden',
  };

  return (
    <div style={scene}>
      <div style={inner}>
        {/* Back cover */}
        <div style={{
          ...base,
          background: 'linear-gradient(135deg,#1e3a5f 0%,#0f2341 100%)',
          boxShadow: '4px 5px 22px rgba(0,0,0,0.6)',
          transformOrigin: 'center center',
        }} />

        {/* Page 3 (deepest) */}
        <div ref={page3Ref} style={{
          ...base,
          inset: '3px',
          background: 'linear-gradient(to right,#c8d3e0,#eaf0f8)',
        }} />

        {/* Page 2 */}
        <div ref={page2Ref} style={{
          ...base,
          inset: '2px',
          background: 'linear-gradient(to right,#d4dde9,#f0f5fb)',
        }} />

        {/* Page 1 (top page, has ruled lines) */}
        <div ref={page1Ref} style={{
          ...base,
          inset: '1px',
          background: 'linear-gradient(to right,#dde4ee,#f8fafc)',
        }}>
          {/* ruled lines */}
          {[20,30,40,50,60,70,78].map((top) => (
            <div key={top} style={{
              position: 'absolute',
              left: 8, right: 8, top,
              height: 1,
              background: 'rgba(148,163,184,0.4)',
              borderRadius: 1,
            }} />
          ))}
        </div>

        {/* Spine */}
        <div style={{
          position: 'absolute',
          top: 0, bottom: 0, left: 0,
          width: 7,
          background: 'linear-gradient(to bottom,#92400e,#78350f)',
          borderRadius: '2px 0 0 2px',
          zIndex: 20,
        }} />

        {/* Front cover (animated) */}
        <div ref={coverRef} style={{
          ...base,
          background: 'linear-gradient(135deg,#f59e0b 0%,#d97706 55%,#b45309 100%)',
          boxShadow: 'inset -3px 0 8px rgba(0,0,0,0.2), 2px 3px 12px rgba(245,158,11,0.35)',
          zIndex: 10,
        }}>
          {/* cover decorative lines */}
          <div style={{
            position:'absolute', left:12, right:12, top:24,
            height:3, background:'rgba(255,255,255,0.55)', borderRadius:2,
          }}/>
          <div style={{
            position:'absolute', left:12, right:20, top:33,
            height:2, background:'rgba(255,255,255,0.3)', borderRadius:2,
          }}/>
          <div style={{
            position:'absolute', left:12, right:16, top:42,
            height:2, background:'rgba(255,255,255,0.2)', borderRadius:2,
          }}/>
          {/* small graduation cap icon on cover */}
          <div style={{
            position:'absolute', bottom:14, right:12,
            width:18, height:18,
            opacity:0.6,
          }}>
            <svg viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3zM5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z"/>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Progress counter bottom-left ────────────────────────────────── */
function ProgressBar({ pct }: { pct: number }) {
  return (
    <div style={{
      position: 'fixed',
      bottom: 24,
      left: 24,
      zIndex: 10000,
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      minWidth: 160,
    }}>
      {/* label row */}
      <div style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 8,
      }}>
        <span style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.06em',
          color: '#64748b',
          textTransform: 'uppercase',
        }}>Loading</span>
        <span style={{
          fontSize: 15,
          fontWeight: 800,
          color: '#f59e0b',
          fontVariantNumeric: 'tabular-nums',
          minWidth: 38,
          textAlign: 'right',
        }}>{pct}%</span>
      </div>

      {/* track */}
      <div style={{
        width: '100%',
        height: 4,
        background: 'rgba(255,255,255,0.08)',
        borderRadius: 999,
        overflow: 'hidden',
      }}>
        <div style={{
          height: '100%',
          width: `${pct}%`,
          background: 'linear-gradient(to right,#f59e0b,#fbbf24)',
          borderRadius: 999,
          transition: 'width 0.08s linear',
        }} />
      </div>
    </div>
  );
}

/* ─── Main export ──────────────────────────────────────────────────── */
export function BookPreloader({ message = 'Loading ScholarFlow…', overlay = true }: BookPreloaderProps) {
  const pct = useProgress();

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    inset: 0,
    zIndex: 9999,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    background: 'rgba(2,6,23,0.88)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
  };

  const inlineStyle: React.CSSProperties = {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    background: '#f8fafc',
  };

  const dotRow: React.CSSProperties = {
    display: 'flex',
    gap: 6,
    alignItems: 'center',
  };

  return (
    <>
      <div style={overlay ? overlayStyle : inlineStyle} role="status" aria-label={message}>
        <AnimatedBook />

        {/* bouncing dots */}
        <div style={dotRow}>
          {[0, 180, 360].map((delay) => (
            <span
              key={delay}
              style={{
                display: 'inline-block',
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: '#f59e0b',
                animation: `sf-dot-bounce 1.2s ${delay}ms ease-in-out infinite`,
              }}
            />
          ))}
        </div>

        <span style={{
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: '0.04em',
          color: overlay ? '#94a3b8' : '#64748b',
          animation: 'sf-text-pulse 1.8s ease-in-out infinite',
        }}>
          {message}
        </span>
      </div>

      {/* Bottom-left progress counter — always fixed */}
      <ProgressBar pct={pct} />
    </>
  );
}
