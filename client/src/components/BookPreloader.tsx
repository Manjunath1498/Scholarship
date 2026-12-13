/**
 * BookPreloader
 * A full-screen (or inline) animated book that opens its cover and fans its
 * pages while the app is loading. Used on the initial app-shell hydration
 * and on the login / register preloader overlay.
 */

interface BookPreloaderProps {
  /** Label shown below the book. Defaults to "Loading ScholarFlow…" */
  message?: string;
  /** When true renders a fixed full-screen overlay (login preloader).
   *  When false renders a centred flex column that fills the viewport
   *  naturally (app-shell loading state). Defaults to true. */
  overlay?: boolean;
}

function BookSVG() {
  return (
    <div className="sf-book-scene" aria-hidden="true">
      {/* Back cover */}
      <div className="sf-book-back" />
      {/* Inner pages (fan out from spine when cover opens) */}
      <div className="sf-book-page sf-book-page-3" />
      <div className="sf-book-page sf-book-page-2" />
      <div className="sf-book-page sf-book-page-1" />
      {/* Spine strip */}
      <div className="sf-book-spine" />
      {/* Front cover – opens outward */}
      <div className="sf-book-cover" />
    </div>
  );
}

export function BookPreloader({ message = 'Loading ScholarFlow…', overlay = true }: BookPreloaderProps) {
  if (overlay) {
    return (
      <div className="sf-preloader-overlay" role="status" aria-live="polite" aria-label={message}>
        <BookSVG />
        <div className="sf-preloader-dots">
          <span /><span /><span />
        </div>
        <span className="sf-preloader-text">{message}</span>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center gap-5 bg-slate-50 dark:bg-slate-950"
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <BookSVG />
      <div className="sf-preloader-dots">
        <span /><span /><span />
      </div>
      <span className="sf-preloader-text" style={{ color: '#64748b' }}>{message}</span>
    </div>
  );
}
