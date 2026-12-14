import React, { useEffect, useRef, useState } from 'react';

interface BookPreloaderProps {
  /** Label shown below the book. */
  message?: string;
  /**
   * true  → fixed full-screen dark overlay (login / sign-in action)
   * false → fills the viewport inline (initial app-shell hydration)
   */
  overlay?: boolean;
}

/* ─── progress 0 → 100 that loops so it never stalls ──────────────── */
function useProgress() {
  const [pct, setPct] = useState(1);
  useEffect(() => {
    let raf: number;
    const duration = 2600; // ms per sweep
    const startTs = performance.now();

    function tick(now: number) {
      const elapsed = (now - startTs) % duration;
      const next = Math.min(99, Math.floor((elapsed / duration) * 100) + 1);
      setPct(next);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      setPct(100); // snap to 100 on unmount (loading done)
    };
  }, []);
  return pct;
}

/* ─── 3-D animated book ────────────────────────────────────────────── */
function AnimatedBook() {
  const coverRef = useRef<HTMLDivElement>(null);
  const page1Ref = useRef<HTMLDivElement>(null);
  const page2Ref = useRef<HTMLDivElement>(null);
  const page3Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const CYCLE = 3400;
    let raf: number;
    let startTime: number | null = null;

    function ease(t: number) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }
    function lerp(a: number, b: number, t: number) {
      return a + (b - a) * t;
    }

    function coverAngle(t: number): number {
      if (t < 0.38) return lerp(0, -150, ease(t / 0.38));
      if (t < 0.60) return -150;
      if (t < 0.95) return lerp(-150, 0, ease((t - 0.60) / 0.35));
      return 0;
    }

    function pageAngle(t: number, delay: number, peak: number): number {
      const s = 0.10 + delay;
      const hs = 0.37 + delay;
      const he = 0.57 - delay;
      const e = 0.88 - delay;
      if (t < s)  return 0;
      if (t < hs) return lerp(0, peak, ease((t - s) / (hs - s)));
      if (t < he) return peak;
      if (t < e)  return lerp(peak, 0, ease((t - he) / (e - he)));
      return 0;
    }

    function frame(ts: number) {
      if (startTime === null) startTime = ts;
      const t = ((ts - startTime) % CYCLE) / CYCLE;

      const ca = coverAngle(t);
      const p1 = pageAngle(t, 0,    -118);
      const p2 = pageAngle(t, 0.04, -100);
      const p3 = pageAngle(t, 0.08,  -82);

      if (coverRef.current) coverRef.current.style.transform = `rotateY(${ca}deg)`;
      if (page1Ref.current) page1Ref.current.style.transform = `rotateY(${p1}deg)`;
      if (page2Ref.current) page2Ref.current.style.transform = `rotateY(${p2}deg)`;
      if (page3Ref.current) page3Ref.current.style.transform = `rotateY(${p3}deg)`;

      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* Every animated element needs transformStyle:'preserve-3d' AND
     backfaceVisibility:'hidden' set directly — not just on the wrapper. */
  const shared: React.CSSProperties = {
    position: 'absolute',
    top: 0, right: 0, bottom: 0, left: 0,
    borderRadius: '2px 8px 8px 2px',
    transformOrigin: 'left center',
    transformStyle: 'preserve-3d',
    backfaceVisibility: 'hidden',
    WebkitBackfaceVisibility: 'hidden',
  };

  return (
    <div style={{ width: 86, height: 108, position: 'relative', perspective: '500px', perspectiveOrigin: '50% 50%' }}>
      {/* wrapper — must preserve-3d so children exist in the same 3-D space */}
      <div style={{ width: '100%', height: '100%', position: 'relative', transformStyle: 'preserve-3d' }}>

        {/* Back cover – static, no rotation */}
        <div style={{
          ...shared,
          transformOrigin: 'center center',
          background: 'linear-gradient(135deg,#1e3a5f 0%,#0f2341 100%)',
          boxShadow: '5px 6px 24px rgba(0,0,0,0.65)',
        }} />

        {/* Pages – stacked, fan out from spine */}
        <div ref={page3Ref} style={{
          ...shared,
          top: 4, right: 4, bottom: 4, left: 4,
          background: 'linear-gradient(to right,#b8c8d8,#e4ecf4)',
        }} />
        <div ref={page2Ref} style={{
          ...shared,
          top: 2, right: 2, bottom: 2, left: 2,
          background: 'linear-gradient(to right,#cdd8e5,#edf3fb)',
        }} />
        <div ref={page1Ref} style={{
          ...shared,
          top: 1, right: 1, bottom: 1, left: 1,
          background: 'linear-gradient(to right,#dce5f0,#f7fafc)',
        }}>
          {/* ruled lines on the top page */}
          {[18, 28, 38, 48, 58, 68, 78].map((top) => (
            <div key={top} style={{
              position: 'absolute',
              left: 10, right: 10, top,
              height: 1,
              background: 'rgba(148,163,184,0.45)',
              borderRadius: 1,
            }} />
          ))}
        </div>

        {/* Spine – sits on top of everything on the left edge */}
        <div style={{
          position: 'absolute',
          top: 0, bottom: 0, left: 0,
          width: 8,
          background: 'linear-gradient(to bottom,#92400e,#78350f)',
          borderRadius: '2px 0 0 2px',
          zIndex: 30,
        }} />

        {/* Front cover – the one that opens */}
        <div ref={coverRef} style={{
          ...shared,
          background: 'linear-gradient(135deg,#f59e0b 0%,#d97706 50%,#b45309 100%)',
          boxShadow: 'inset -3px 0 10px rgba(0,0,0,0.25), 2px 4px 14px rgba(245,158,11,0.4)',
          zIndex: 20,
        }}>
          {/* cover decorative title lines */}
          <div style={{ position:'absolute', left:14, right:14, top:22, height:3, background:'rgba(255,255,255,0.6)', borderRadius:2 }} />
          <div style={{ position:'absolute', left:14, right:22, top:32, height:2, background:'rgba(255,255,255,0.35)', borderRadius:2 }} />
          <div style={{ position:'absolute', left:14, right:18, top:41, height:2, background:'rgba(255,255,255,0.2)', borderRadius:2 }} />
          {/* graduation cap */}
          <div style={{ position:'absolute', bottom:12, right:10, width:22, height:22, opacity:0.65 }}>
            <svg viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3zM5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z"/>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── bottom-left progress bar ─────────────────────────────────────── */
function ProgressBar({ pct, dark }: { pct: number; dark: boolean }) {
  return (
    <div style={{
      position: 'fixed',
      bottom: 20,
      left: 20,
      zIndex: 10001,
      display: 'flex',
      flexDirection: 'column',
      gap: 5,
      minWidth: 170,
      padding: '10px 14px',
      background: dark ? 'rgba(15,23,42,0.75)' : 'rgba(248,250,252,0.85)',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)',
      borderRadius: 10,
      border: dark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(0,0,0,0.08)',
      boxShadow: '0 4px 16px rgba(0,0,0,0.18)',
    }}>
      {/* label + number row */}
      <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', gap:8 }}>
        <span style={{
          fontSize: 10,
          fontWeight: 700,
          letterSpacing: '0.08em',
          color: dark ? '#64748b' : '#94a3b8',
          textTransform: 'uppercase',
        }}>Loading</span>
        <span style={{
          fontSize: 16,
          fontWeight: 800,
          color: '#f59e0b',
          fontVariantNumeric: 'tabular-nums',
          minWidth: 42,
          textAlign: 'right',
          lineHeight: 1,
        }}>{pct}%</span>
      </div>
      {/* track */}
      <div style={{
        width: '100%',
        height: 5,
        background: dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
        borderRadius: 999,
        overflow: 'hidden',
      }}>
        <div style={{
          height: '100%',
          width: `${pct}%`,
          background: 'linear-gradient(to right,#f59e0b,#fbbf24)',
          borderRadius: 999,
          transition: 'width 0.1s linear',
        }} />
      </div>
    </div>
  );
}

/* ─── exported component ───────────────────────────────────────────── */
export function BookPreloader({
  message = 'Loading ScholarFlow…',
  overlay = true,
}: BookPreloaderProps) {
  const pct = useProgress();

  /* Overlay (login action): dark frosted-glass fixed screen */
  if (overlay) {
    return (
      <>
        <div
          role="status"
          aria-label={message}
          style={{
            position: 'fixed',
            top: 0, right: 0, bottom: 0, left: 0,
            zIndex: 9999,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 22,
            background: 'rgba(2,6,23,0.90)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            animation: 'sf-fade-in 0.18s ease both',
          }}
        >
          <AnimatedBook />

          {/* bouncing dots */}
          <div style={{ display:'flex', gap:7, alignItems:'center' }}>
            {[0, 200, 400].map((delay) => (
              <span key={delay} style={{
                display: 'inline-block',
                width: 8, height: 8,
                borderRadius: '50%',
                background: '#f59e0b',
                animation: `sf-dot-bounce 1.3s ${delay}ms ease-in-out infinite`,
              }} />
            ))}
          </div>

          <span style={{
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: '0.05em',
            color: '#94a3b8',
            animation: 'sf-text-pulse 2s ease-in-out infinite',
          }}>
            {message}
          </span>
        </div>

        <ProgressBar pct={pct} dark={true} />
      </>
    );
  }

  /* Inline (app-shell hydration): light full-viewport centred */
  return (
    <>
      <div
        role="status"
        aria-label={message}
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 22,
          background: '#f8fafc',
        }}
      >
        <AnimatedBook />

        <div style={{ display:'flex', gap:7, alignItems:'center' }}>
          {[0, 200, 400].map((delay) => (
            <span key={delay} style={{
              display: 'inline-block',
              width: 8, height: 8,
              borderRadius: '50%',
              background: '#f59e0b',
              animation: `sf-dot-bounce 1.3s ${delay}ms ease-in-out infinite`,
            }} />
          ))}
        </div>

        <span style={{
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: '0.05em',
          color: '#64748b',
          animation: 'sf-text-pulse 2s ease-in-out infinite',
        }}>
          {message}
        </span>
      </div>

      <ProgressBar pct={pct} dark={false} />
    </>
  );
}
