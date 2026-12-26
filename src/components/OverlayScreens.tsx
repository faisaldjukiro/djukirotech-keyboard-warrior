import type { BattleMode, CombatStyle, GameSnapshot } from '../game/engine';
import { MAX_LIVES } from '../game/engine';
import type { WordMode } from '../data/words';
import { Icon } from './Icons';
import { useDialogFocus } from '../utils/useDialogFocus';
import { getLevel } from '../game/levels';

interface Props {
  state: GameSnapshot;
  onStart: () => void;
  onMode: (mode: WordMode) => void;
  onBattleMode: (mode: BattleMode) => void;
  onCombatStyle: (style: CombatStyle) => void;
  onResume: () => void;
  onNextLevel: () => void;
  onMenu: () => void;
}
const number = (value: number) => new Intl.NumberFormat('id-ID').format(value);

export function OverlayScreens({
  state,
  onStart,
  onMode,
  onBattleMode,
  onCombatStyle,
  onResume,
  onNextLevel,
  onMenu,
}: Props) {
  const dialogRef = useDialogFocus(
    state.status === 'paused' ||
      state.status === 'over' ||
      state.status === 'levelComplete'
  );
  const developer = state.mode === 'developer';
  if (state.status === 'playing') return null;
  if (state.status === 'ready')
    return (
      <div className="start-position">
        <div className="start-card">
          <span className="eyebrow">
            <span className="small-star">✳</span> JARI SIAP. MENTAL SIAP.
          </span>
          <h2>
            {state.combatStyle === 'boxing'
              ? developer
                ? 'Bug naik ring.'
                : 'Naik ring.'
              : developer
                ? 'Bug datang.'
                : 'Netizen datang.'}
            <br />
            Balas pakai{' '}
            <em>{state.combatStyle === 'boxing' ? 'tinju.' : 'ketikan.'}</em>
          </h2>
          <p>
            {developer
              ? 'Ketik istilah IT. Bereskan bug sebelum menyerang balik.'
              : state.combatStyle === 'boxing'
                ? 'Ketik untuk memukul. Awas, musuh bisa membalas!'
                : 'Ketik kata di atas musuh. Habisi komentarnya.'}
          </p>
          <div
            className="mode-picker combat-picker"
            role="group"
            aria-label="Pilih gaya bertarung"
          >
            <button
              className={state.combatStyle === 'shooting' ? 'selected' : ''}
              aria-pressed={state.combatStyle === 'shooting'}
              onClick={() => onCombatStyle('shooting')}
            >
              <Icon name="gun" size={18} /> Tembak
            </button>
            <button
              className={state.combatStyle === 'boxing' ? 'selected' : ''}
              aria-pressed={state.combatStyle === 'boxing'}
              onClick={() => onCombatStyle('boxing')}
            >
              <Icon name="fist" size={15} /> Tinju
            </button>
          </div>
          <div
            className="mode-picker battle-picker"
            role="group"
            aria-label="Pilih jenis pertarungan"
          >
            <button
              className={state.battleMode === 'duel' ? 'selected' : ''}
              aria-pressed={state.battleMode === 'duel'}
              onClick={() => onBattleMode('duel')}
            >
              <span>1:1</span> By One
            </button>
            <button
              className={state.battleMode === 'horde' ? 'selected' : ''}
              aria-pressed={state.battleMode === 'horde'}
              onClick={() => onBattleMode('horde')}
            >
              <span>1:8</span> Keroyokan
            </button>
          </div>
          <span className="battle-description">
            {state.battleMode === 'duel'
              ? 'Satu lawan satu.'
              : 'Musuh datang berbarengan.'}{' '}
            Mulai level 1: kalahkan 5 lawan.
          </span>
          <div
            className="mode-picker"
            role="group"
            aria-label="Pilih tema kata"
          >
            <button
              className={state.mode === 'netizen' ? 'selected' : ''}
              aria-pressed={state.mode === 'netizen'}
              onClick={() => onMode('netizen')}
            >
              <span>#</span> Netizen ID
            </button>
            <button
              className={state.mode === 'developer' ? 'selected' : ''}
              aria-pressed={state.mode === 'developer'}
              onClick={() => onMode('developer')}
            >
              <span aria-hidden="true">&lt;/&gt;</span> IT
            </button>
          </div>
          <button className="primary-button" onClick={onStart}>
            MULAI PERANG <Icon name="arrow" size={21} />
          </button>
          <span className="start-footnote">
            <Icon name="keyboard" size={15} /> ↑ meloncat · ↓ merunduk · Esc
            jeda
          </span>
        </div>
      </div>
    );
  if (state.status === 'levelComplete') {
    const next = getLevel(state.level + 1);
    return (
      <div className="modal-backdrop">
        <section
          ref={dialogRef}
          className="modal-card level-clear-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="overlay-title"
        >
          <span className="eyebrow">
            {state.levelTitle.toUpperCase()} · {state.levelKills} LAWAN TUMBANG
          </span>
          <h2 id="overlay-title">
            LEVEL {state.level}
            <br />
            SELESAI!
          </h2>
          <p>Jari makin panas. Lawan berikutnya makin jago.</p>
          <div className="next-level-preview">
            <span>BERIKUTNYA: LEVEL {next.number}</span>
            <strong>{next.title}</strong>
            <p>{next.description}</p>
            <div>
              <b>{next.goal} lawan</b>
              <b>+1 mental, maks. {MAX_LIVES}</b>
            </div>
          </div>
          <button className="primary-button" onClick={onNextLevel}>
            LANJUT LEVEL {next.number}
            <Icon name="arrow" />
          </button>
          <button className="text-button" onClick={onMenu}>
            Kembali ke markas <span>↗</span>
          </button>
        </section>
      </div>
    );
  }
  return (
    <div className="modal-backdrop">
      <section
        ref={dialogRef}
        className={`modal-card ${state.status === 'over' ? 'game-over-card' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="overlay-title"
      >
        <span className="eyebrow">
          {state.status === 'paused'
            ? 'TARIK NAPAS SEBENTAR'
            : state.newRecord
              ? 'REKOR BARU. RESPEK!'
              : developer
                ? 'BUG MENANG KALI INI'
                : 'NETIZEN MENANG KALI INI'}
        </span>
        <h2 id="overlay-title">
          {state.status === 'paused' ? 'LAGI REHAT.' : 'MENTAL KENA!'}
        </h2>
        <p>
          {state.status === 'paused'
            ? developer
              ? 'Bug-nya bisa nunggu. Reboot semangat dulu.'
              : 'Komentarnya bisa nunggu. Kopi dulu juga boleh.'
            : 'Jari boleh lelah. Semangat jangan menyerah.'}
        </p>
        {state.status === 'over' && (
          <div className="result-grid">
            <div className="result-score">
              <span>SKOR AKHIR</span>
              <strong>{number(state.score)}</strong>
            </div>
            <div className="result-score">
              <span>SKOR TERTINGGI</span>
              <strong>{number(state.record)}</strong>
            </div>
            <div>
              <span>KATA / MENIT</span>
              <b>{state.wpm} WPM</b>
            </div>
            <div>
              <span>AKURASI</span>
              <b>{state.accuracy}%</b>
            </div>
            <div>
              <span>KOMBO TERTINGGI</span>
              <b>×{state.bestCombo}</b>
            </div>
            <div>
              <span>MUSUH KALAH</span>
              <b>{state.kills}</b>
            </div>
            <div>
              <span>LEVEL DICAPAI</span>
              <b>
                {state.level} · {state.levelTitle}
              </b>
            </div>
            <div>
              <span>PROGRES LEVEL</span>
              <b>
                {state.levelKills} / {state.levelGoal}
              </b>
            </div>
            <div>
              <span>SERANGAN DIHINDARI</span>
              <b>{state.dodges}</b>
            </div>
          </div>
        )}
        <button
          className="primary-button"
          onClick={state.status === 'paused' ? onResume : onStart}
          autoFocus
        >
          {state.status === 'paused' ? 'LANJUTKAN PERANG' : 'MAIN LAGI'}
          <Icon name={state.status === 'paused' ? 'play' : 'refresh'} />
        </button>
        <button className="text-button" onClick={onMenu}>
          Kembali ke markas <span>↗</span>
        </button>
      </section>
    </div>
  );
}
