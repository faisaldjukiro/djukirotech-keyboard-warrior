import type { GameEngine, GameSnapshot } from '../game/engine';
import { ULTIMATE_CAST_DURATION } from '../game/engine';

interface Props {
  engine: GameEngine;
  state: GameSnapshot;
}

export function CombatControls({ engine, state }: Props) {
  if (state.status !== 'playing' && state.status !== 'paused') return null;
  return (
    <div className="combat-controls">
      <button
        className={`dodge-button ${state.dodging && state.dodgeStyle === 'jump' ? 'dodging' : ''}`}
        aria-label="Meloncat"
        title="Meloncat (↑). Klik lagi untuk menyiapkan lompatan berikutnya."
        onClick={() => engine.dodge('jump')}
        disabled={state.status !== 'playing'}
      >
        <span>
          <kbd>↑</kbd>{' '}
          {state.queuedDodge === 'jump' ? 'LOMPAT LAGI SIAP' : 'MELONCAT'}
        </span>
      </button>
      <button
        className={`dodge-button secondary-dodge ${state.dodging && state.dodgeStyle === 'duck' ? 'dodging' : ''}`}
        aria-label="Merunduk"
        onClick={() => engine.dodge('duck')}
        disabled={state.status !== 'playing'}
      >
        <span>
          <kbd>↓</kbd> RUNDUK
        </span>
      </button>
      <button
        className={`dodge-button secondary-dodge ${state.dodging && state.dodgeStyle === 'backstep' ? 'dodging' : ''}`}
        aria-label="Mengelak mundur"
        onClick={() => engine.dodge('backstep')}
        disabled={state.status !== 'playing'}
      >
        <span>
          <kbd>←</kbd> MUNDUR
        </span>
      </button>
      <span className="dodge-hint">
        TANPA COOLDOWN <i>·</i> <kbd>esc</kbd> jeda
      </span>
      <span className="dodge-count">
        <b>{state.dodges}</b> DIHINDARI
      </span>
    </div>
  );
}

export function UltimatePanel({ engine, state }: Props) {
  if (state.status !== 'playing' && state.status !== 'paused') return null;
  const charged = state.ultimateCharge >= 100 && !state.ultimateCasting;
  return (
    <div
      className={`ultimate-panel ${charged ? 'charged' : ''} ${state.ultimateCasting ? 'casting' : ''} ${state.ultimateError ? 'typing-error' : ''}`}
    >
      <div
        className="ultimate-notice"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {charged && (
          <>
            <b>ULTI SUDAH TERBUKA!</b>
            <span>
              {state.ultimateTimedOut
                ? 'WAKTU ULTI HABIS · Tekan Enter untuk mencoba lagi.'
                : 'Siap dipakai · Tekan Enter, lalu ketik kata khusus dalam 8 detik.'}
            </span>
          </>
        )}
      </div>
      <div className="ultimate-heading">
        <b>ULTI ARENA</b>
        <span>
          {state.battleMode === 'duel'
            ? 'Tumbangkan lawanmu sekaligus.'
            : 'Bersihkan semua lawan di arena.'}
        </span>
      </div>
      <div className="ultimate-energy">
        <div
          role="progressbar"
          aria-label="Energi ulti"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={state.ultimateCharge}
        >
          <span style={{ width: `${state.ultimateCharge}%` }} />
        </div>
        <b>{state.ultimateCharge}%</b>
      </div>
      {state.ultimateCasting ? (
        <>
          <div className="ultimate-cast" role="status" aria-live="polite">
            <span>
              {state.ultimateError ? 'ULANGI KATANYA' : 'KETIK SEKARANG'}
            </span>
            <strong className="ultimate-word">
              <span>{state.ultimateWord.slice(0, state.ultimateProgress)}</span>
              {state.ultimateWord.slice(state.ultimateProgress)}
            </strong>
            <small>Tab batal · Backspace hapus</small>
          </div>
          <div
            className={`ultimate-countdown ${state.ultimateTimeLeft <= 2 ? 'urgent' : ''}`}
            role="timer"
            aria-label="Sisa waktu mengetik ulti"
            aria-live="off"
          >
            <span>
              SISA WAKTU <b>{state.ultimateTimeLeft.toFixed(1)} dtk</b>
            </span>
            <div>
              <span
                style={{
                  width: `${(state.ultimateTimeLeft / ULTIMATE_CAST_DURATION) * 100}%`,
                }}
              />
            </div>
          </div>
        </>
      ) : (
        <button
          className="ultimate-button"
          aria-label="Siapkan ulti"
          onClick={() => engine.beginUltimate()}
          disabled={state.status !== 'playing' || !state.ultimateReady}
        >
          <span>
            {state.ultimateCharge < 100 ? (
              'KETIK LAWAN UNTUK MENGISI'
            ) : (
              <>
                <kbd>enter</kbd> KETIK{' '}
                <strong className="ultimate-prompt">
                  {state.ultimateWord}
                </strong>
              </>
            )}
          </span>
        </button>
      )}
    </div>
  );
}
