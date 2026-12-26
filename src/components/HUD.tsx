import type { GameSnapshot } from '../game/engine';
import { MAX_LIVES } from '../game/engine';
import { Icon } from './Icons';

const number = (value: number) => new Intl.NumberFormat('id-ID').format(value);

export function HUD({
  state,
  onPause,
  onMute,
  fullscreen,
  changingFullscreen,
  onFullscreen,
}: {
  state: GameSnapshot;
  onPause: () => void;
  onMute: () => void;
  fullscreen: boolean;
  changingFullscreen: boolean;
  onFullscreen: () => void;
}) {
  const active = state.status === 'playing' || state.status === 'paused';
  return (
    <div className="hud">
      <div className="mental-stat">
        <span className="stat-label">MENTAL</span>
        <div
          className="hearts"
          aria-label={`${state.lives} dari ${MAX_LIVES} nyawa`}
        >
          {Array.from({ length: MAX_LIVES }, (_, i) => (
            <Icon
              key={i}
              name="heart"
              size={23}
              className={i < state.lives ? 'heart full' : 'heart'}
            />
          ))}
          <span className="mental-caption">
            {state.lives >= 4
              ? 'Masih waras'
              : state.lives === 3
                ? 'Mulai panas'
                : state.lives === 2
                  ? 'Mulai oleng'
                  : state.lives === 1
                    ? 'Tarik napas'
                    : 'Butuh rehat'}
          </span>
        </div>
      </div>
      <div className="score-stat">
        <span className="stat-label">SKOR</span>
        <strong>{number(state.score).padStart(5, '0')}</strong>
        <span className={`combo ${state.combo > 1 ? 'combo-active' : ''}`}>
          KOMBO ×{state.combo}
        </span>
      </div>
      <div className="speed-stat">
        <span className="stat-label">KATA / MENIT</span>
        <strong>
          {state.wpm}
          <small> WPM</small>
        </strong>
      </div>
      <div className="accuracy-stat">
        <span className="stat-label">AKURASI</span>
        <strong>
          {state.accuracy}
          <small>%</small>
        </strong>
      </div>
      <div className="hud-actions">
        <button
          className="icon-button"
          onClick={onFullscreen}
          disabled={changingFullscreen}
          aria-label={
            fullscreen ? 'Keluar layar penuh' : 'Layar penuh pertarungan'
          }
          aria-pressed={fullscreen}
          title={
            fullscreen ? 'Keluar layar penuh' : 'Layar penuh khusus pertarungan'
          }
        >
          <Icon name={fullscreen ? 'shrink' : 'expand'} />
        </button>
        <button
          className="icon-button"
          onClick={onMute}
          aria-label={state.muted ? 'Aktifkan suara' : 'Bisukan suara'}
          aria-pressed={state.muted}
          title={state.muted ? 'Aktifkan suara' : 'Bisukan suara'}
        >
          <Icon name={state.muted ? 'mute' : 'sound'} />
        </button>
        <button
          className="icon-button"
          onClick={onPause}
          disabled={!active}
          aria-label={
            state.status === 'paused' ? 'Lanjutkan permainan' : 'Jeda permainan'
          }
          title="Jeda / lanjutkan (Esc)"
        >
          <Icon name={state.status === 'paused' ? 'play' : 'pause'} />
        </button>
      </div>
    </div>
  );
}
