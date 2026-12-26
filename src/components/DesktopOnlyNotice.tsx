import { Icon } from './Icons';

export function DesktopOnlyNotice() {
  return (
    <main className="desktop-only-page">
      <section
        className="desktop-only-card"
        role="alert"
        aria-labelledby="desktop-only-title"
      >
        <span className="desktop-only-brand">
          djukiro<span>tech</span>
        </span>
        <div className="desktop-only-icon">
          <Icon name="keyboard" size={48} />
        </div>
        <span className="eyebrow">KEYBOARD WARRIOR · DUKUNGAN PERANGKAT</span>
        <h1 id="desktop-only-title">BUKA DI DESKTOP.</h1>
        <p>
          Keyboard Warrior adalah game mengetik stickman dari djukirotech. Game
          ini hanya mendukung desktop atau laptop dengan keyboard fisik.
        </p>
        <p className="desktop-only-hint">
          HP dan tablet belum didukung. Buka website ini melalui komputer untuk
          bermain.
        </p>
      </section>
    </main>
  );
}
