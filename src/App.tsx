import { useEffect, useRef, useState } from 'react';
import { GameEngine } from './game/engine';
import { GameCanvas } from './components/GameCanvas';
import { HUD } from './components/HUD';
import { CombatControls, UltimatePanel } from './components/CombatControls';
import { OverlayScreens } from './components/OverlayScreens';
import { Icon } from './components/Icons';
import { DesktopOnlyNotice } from './components/DesktopOnlyNotice';
import { isMobileDevice } from './utils/device';
import { useDialogFocus } from './utils/useDialogFocus';
import { useArenaFullscreen } from './utils/useArenaFullscreen';
import { gameAudio } from './game/audio';
import './styles.css';

function App() {
  const [mobile] = useState(isMobileDevice);
  return mobile ? <DesktopOnlyNotice /> : <DesktopGame />;
}

function DesktopGame() {
  const engineRef = useRef<GameEngine | null>(null);
  if (!(engineRef.current instanceof GameEngine))
    engineRef.current = new GameEngine();
  const engine = engineRef.current;
  const { arenaRef, fullscreen, changing, toggleFullscreen } =
    useArenaFullscreen(engine);
  const [state, setState] = useState(engine.snapshot);
  const [showHelp, setShowHelp] = useState(false);
  const helpDialogRef = useDialogFocus(showHelp);
  const helpCloseRef = useRef<HTMLButtonElement>(null);
  const helpTriggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setState(engine.snapshot);
    engine.onChange = () => setState(engine.snapshot);
    return () => {
      engine.onChange = null;
    };
  }, [engine]);
  useEffect(() => {
    gameAudio.setScene(state.status, state.combatStyle);
  }, [state.status, state.combatStyle]);
  useEffect(
    () => () => {
      gameAudio.setScene('ready', 'shooting');
    },
    []
  );
  useEffect(() => {
    if (!showHelp) return;
    helpCloseRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopImmediatePropagation();
        setShowHelp(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      helpTriggerRef.current?.focus();
    };
  }, [showHelp]);
  const openHelp = () => {
    if (engine.status === 'playing') engine.togglePause();
    setShowHelp(true);
  };
  const seconds = Math.floor(state.elapsed);
  const elapsed = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <main className={`app-shell ${fullscreen ? 'arena-focused' : ''}`}>
      <header className="site-header">
        <a className="brand" href="./" aria-label="djukirotech, halaman utama">
          <span className="brand-icon brand-monogram" aria-hidden="true">
            dj<span>•</span>
          </span>
          <span className="brand-name">
            djukiro<span>tech</span>
            <small>KEYBOARD WARRIOR</small>
          </span>
          <span className="brand-edition">
            GAME STUDIO
            <br />
            EDISI INDONESIA
          </span>
        </a>
        <div className="header-actions">
          <span className="edition-tag">
            <span /> 100% KETIKAN. 0% BACOT.
          </span>
          <button
            ref={helpTriggerRef}
            className="help-button"
            onClick={openHelp}
          >
            Cara main <span>↗</span>
          </button>
        </div>
      </header>

      <section className="page-intro">
        <div>
          <div className="eyebrow intro-eyebrow">
            <span className="tiny-line" /> DJUKIROTECH ORIGINAL / ARENA ADU
            KETIK
          </div>
          <h1>
            Ketik cepat.
            <br className="mobile-break" /> <span>Bikin mereka diam.</span>
            <span className="title-spark">✳</span>
          </h1>
          <p className="game-description">
            <strong>Keyboard Warrior</strong>, game mengetik stickman gratis
            dari djukirotech. Pilih Tembak atau Tinju, lalu adu ketik melawan
            kata lucu bertema Netizen ID atau IT.
          </p>
        </div>
        <div className="record">
          <Icon name="trophy" size={24} />
          <div>
            <span>REKOR PRIBADI</span>
            <strong>
              {new Intl.NumberFormat('id-ID')
                .format(state.record)
                .padStart(5, '0')}
            </strong>
          </div>
          <span className="record-note">
            Pecahkan
            <br />
            rekormu sendiri.
          </span>
        </div>
      </section>

      <section
        ref={arenaRef}
        className={`arena-panel ${fullscreen ? 'arena-fullscreen' : ''}`}
        aria-label="Keyboard Warrior Stickman"
      >
        <HUD
          state={state}
          onPause={() => engine.togglePause()}
          onMute={() => engine.toggleMute()}
          fullscreen={fullscreen}
          changingFullscreen={changing}
          onFullscreen={() => void toggleFullscreen()}
        />
        <div className="level-strip">
          <div>
            <span className="level-number">
              LEVEL {String(state.level).padStart(2, '0')}
            </span>
            <strong>{state.levelTitle}</strong>
          </div>
          <div
            className="level-progress"
            role="progressbar"
            aria-label={`Progres level ${state.level}`}
            aria-valuemin={0}
            aria-valuemax={state.levelGoal}
            aria-valuenow={state.levelKills}
          >
            <span
              style={{
                width: `${(state.levelKills / state.levelGoal) * 100}%`,
              }}
            />
          </div>
          <span className="level-count">
            <b>
              {state.levelKills} / {state.levelGoal}
            </b>{' '}
            LAWAN
          </span>
        </div>
        <div className="arena-topline">
          <span>
            <span
              className={`status-dot ${state.status === 'playing' ? 'live' : ''}`}
            />{' '}
            {state.status === 'ready'
              ? 'MENUNGGU PEJUANG'
              : state.status === 'playing'
                ? 'ARENA SEDANG PANAS'
                : state.status === 'paused'
                  ? 'ARENA DIJEDA'
                  : state.status === 'levelComplete'
                    ? 'LEVEL BERHASIL DITAKLUKKAN'
                    : 'PERTARUNGAN SELESAI'}
          </span>
          <span>
            <b className="combat-badge">
              {state.combatStyle === 'boxing' ? 'TINJU' : 'TEMBAK'}
            </b>{' '}
            <i>/</i>{' '}
            <b className="battle-badge">
              {state.battleMode === 'duel' ? 'BY ONE · 1 LAWAN 1' : 'KEROYOKAN'}
            </b>{' '}
            <i>/</i> {state.mode === 'netizen' ? 'NETIZEN ID' : 'IT'} <i>/</i>{' '}
            LEVEL {String(state.level).padStart(2, '0')}
          </span>
        </div>
        <UltimatePanel engine={engine} state={state} />
        <div
          className={`arena-viewport ${state.combatStyle === 'boxing' ? 'boxing-arena' : ''}`}
        >
          <GameCanvas engine={engine} fullscreen={fullscreen} />
          {state.combatStyle === 'boxing' &&
            state.status === 'playing' &&
            !state.ultimateCasting && (
              <div
                className={`boxing-status ${state.boxingWarning ? 'counter-warning' : ''} ${state.boxingDanger ? 'danger-now' : ''}`}
              >
                <Icon name="fist" size={15} />
                {state.counterIn === null ? (
                  'PENANTANG BERIKUTNYA SEGERA MASUK'
                ) : (
                  <>
                    {state.boxingDanger
                      ? '↓ HINDARI SEKARANG!'
                      : state.boxingWarning
                        ? 'ANCANG-ANCANG · MUSUH MEMBALAS DALAM'
                        : 'MUSUH MEMBALAS DALAM'}{' '}
                    <strong>{state.counterIn.toFixed(1)} dtk</strong>
                  </>
                )}
              </div>
            )}
          {state.combatStyle === 'shooting' &&
            state.status === 'playing' &&
            !state.ultimateCasting && (
              <div
                className={`boxing-status ranged-status ${state.incomingShots > 0 || state.shootingWarning ? 'counter-warning' : ''} ${state.incomingDanger ? 'danger-now' : ''}`}
              >
                <Icon name="gun" size={15} />
                {state.incomingDanger
                  ? '↓ HINDARI SEKARANG!'
                  : state.incomingShots > 0
                    ? 'PELURU DATANG · TUNGGU SAATNYA'
                    : state.shootingWarning
                      ? 'MUSUH MEMBIDIK · SIAP MENGHINDAR'
                      : 'MUSUH JUGA MENEMBAK. JANGAN LENGAH.'}
              </div>
            )}
          {state.ultimateCasting && state.status === 'playing' && (
            <div className="boxing-status ultimate-protection" role="status">
              KETIK ULTI · SEMUA SERANGAN DITAHAN
            </div>
          )}
          <CombatControls engine={engine} state={state} />
          <OverlayScreens
            state={state}
            onStart={() => engine.start()}
            onMode={(mode) => engine.setMode(mode)}
            onBattleMode={(mode) => engine.setBattleMode(mode)}
            onCombatStyle={(style) => engine.setCombatStyle(style)}
            onResume={() => engine.togglePause()}
            onNextLevel={() => engine.nextLevel()}
            onMenu={() => engine.menu()}
          />
          {state.status === 'ready' && (
            <span className="enemy-note">← Jangan kasih mereka panggung.</span>
          )}
        </div>
        <div className="arena-bottomline">
          <span>
            <span className="bracket">[</span>{' '}
            {state.targetWord ? (
              <>
                <span className="target-caption">TARGET</span>{' '}
                <b className="target-word">
                  <span>{state.targetWord.slice(0, state.targetProgress)}</span>
                  {state.targetWord.slice(state.targetProgress)}
                </b>
              </>
            ) : (
              'Ketikanmu adalah senjatamu.'
            )}{' '}
            <span className="bracket">]</span>
          </span>
          <span>
            <b>{String(state.kills).padStart(2, '0')}</b> MUSUH KALAH{' '}
            <span className="bottom-separator">/</span>{' '}
            <span className="timer">{elapsed}</span>
          </span>
        </div>
      </section>

      <section className="instruction-strip" aria-label="Kontrol permainan">
        <div className="instruction-title">
          <span className="instruction-number">01—03</span>
          <strong>
            JARI CEPAT.
            <br />
            GERAK JUGA CEPAT.
          </strong>
        </div>
        <div className="instruction">
          <span className="step-number">01</span>
          <p>
            <b>Lihat kata. Langsung ketik.</b>
            <span>Huruf pertama mengunci musuh.</span>
          </p>
        </div>
        <div className="instruction">
          <span className="step-number">02</span>
          <p>
            <b>Baca gerak lawan, menghindar.</b>
            <span>↑ meloncat · ↓ merunduk · ← mundur.</span>
          </p>
        </div>
        <div className="instruction last-instruction">
          <div className="keycaps">
            <kbd>esc</kbd>
            <kbd>tab</kbd>
          </div>
          <p>
            <b>Ganti target atau rehat.</b>
            <span>Esc untuk jeda. Tab ganti target.</span>
          </p>
        </div>
      </section>
      <footer className="site-footer">
        <span className="footer-brand">
          djukirotech
          <span>© {new Date().getFullYear()} · DIBUAT UNTUK MENTAL BAJA.</span>
        </span>
        <span>
          Tanpa iklan. Tanpa login. Cuma adu ketik.{' '}
          <span className="footer-star">✳</span>
        </span>
      </footer>

      {showHelp && (
        <div
          className="help-backdrop"
          data-block-game-input
          onClick={() => setShowHelp(false)}
        >
          <section
            ref={helpDialogRef}
            className="help-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="help-title"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              ref={helpCloseRef}
              className="icon-button help-close"
              aria-label="Tutup cara main"
              onClick={() => setShowHelp(false)}
            >
              <Icon name="cross" />
            </button>
            <span className="eyebrow">BUKU SAKU PEJUANG</span>
            <h2 id="help-title">JARIMU. SENJATAMU.</h2>
            <ol>
              <li>
                <b>Pilih lawanmu.</b> By One menghadirkan satu musuh setiap
                giliran. Keroyokan mendatangkan banyak musuh sekaligus. Keduanya
                bisa memakai tema Netizen ID atau IT. Netizen ID berisi candaan
                sehari-hari; IT khusus istilah dan candaan coding, server,
                jaringan, serta teknologi.
              </li>
              <li>
                <b>Pilih gaya bertarung.</b> Tembak meluncurkan peluru setiap
                huruf benar. Tinju membawa kamu ke ring: huruf benar menjadi jab
                bergantian, kata selesai menjadi pukulan KO. Dalam Tinju, lawan
                musuh paling depan dan ketik spasi juga jika ada.
              </li>
              <li>
                <b>Musuh bisa memukul balik.</b> Di mode Tinju, habiskan kata
                sebelum hitung mundur habis. Typo mempercepat serangan musuh.
                Musuh menarik tangan sebelum mengayunkan pukulan pelan. Tunggu
                tanda HINDARI SEKARANG, lalu mengelak. Jab yang tepat waktu bisa
                memotong serangannya; pukulan musuh mengurangi satu mental.
              </li>
              <li>
                <b>Gerak untuk menghindar.</b> Tekan ↑ atau klik Meloncat untuk
                melompat, ↓ untuk merunduk, dan ← untuk mundur. Tidak ada
                cooldown. Klik saat masih bergerak akan menyiapkan gerakan
                berikutnya setelah mendarat. Target dan progres ketikan tetap
                tersimpan.
              </li>
              <li>
                <b>Waspada tembakan balik.</b> Musuh Tembak tetap di posisinya,
                membidik, lalu menembak dari sana. Bidikan berlangsung 1,3 detik
                dan peluru biru musuh melaju lebih lambat agar sempat dihindari.
                Garis merah menandai bidikan. Hindari saat peluru sampai atau
                kalahkan penembaknya lebih dulu.
              </li>
              <li>
                <b>Ulti di semua mode.</b> Tersedia di By One dan Keroyokan,
                untuk Tembak maupun Tinju. Energi awal penuh; ulti bisa
                disiapkan kapan saja saat energi penuh, termasuk ketika menunggu
                lawan berikutnya. Tulisan ULTI SIAP! muncul di atas pemain
                setiap energi penuh. Tekan Enter atau Siapkan Ulti, lalu
                selesaikan kata khusus dalam 8 detik. Hitung mundur berhenti
                saat jeda; typo dan Backspace tidak mengulang waktu. Jika waktu
                habis, pertarungan berlanjut dan energi tetap penuh untuk
                mencoba lagi. Selama mengetik ulti, peluru, pukulan kedua pihak,
                dan kedatangan musuh ditahan; musik tetap berputar. Ulti
                menghabisi lawan di arena dan membersihkan peluru musuh. Tiap
                huruf benar pada kata musuh mengisi 5% energi. Tab membatalkan
                pengetikan ulti tanpa menghapus progres target.
              </li>
              <li>
                <b>Jaga mentalmu.</b> Kamu punya 5 mental. Peluru atau pukulan
                musuh yang mengenai kamu mengurangi satu mental.
              </li>
              <li>
                <b>Kombo itu mahal.</b> Tiap 5 kata tanpa salah menambah pengali
                skor. Salah ketik mengembalikan kombo ke ×1.
              </li>
              <li>
                <b>Waspada boss.</b> Mulai level 2, boss menjaga akhir setiap
                level dengan kalimat panjang: Admin Julid di Netizen ID, Bug
                Produksi di IT. Di mode Tembak, boss tetap menembak dari
                posisinya dan bereaksi saat terkena peluru. Di mode Tinju,
                kalimat boss memberi waktu balasan lebih panjang.
              </li>
              <li>
                <b>Naik level.</b> Kalahkan semua lawan sesuai progres level,
                lalu pilih Lanjut Level. Lawan makin jago, skor dan kombo
                berlanjut, dan kamu pulih satu mental (maksimal lima).
              </li>
              <li>
                <b>Atur napas.</b> Esc langsung menjeda atau melanjutkan
                permainan. Tab melepas target tanpa menghapus progres. Huruf P
                tetap untuk mengetik. Musik perang terus berputar saat jeda dan
                lanjut level; tombol bisu menghentikan semua suara.
              </li>
            </ol>
            <div className="help-scoring">
              <span>+10 / HURUF</span>
              <span>+50 / KATA</span>
              <span>+90 / BOT</span>
              <span>+150 / BOSS</span>
            </div>
            <p className="help-note">
              Huruf besar atau kecil sama saja. Rekor tersimpan di browser ini.
              Permainan otomatis dijeda saat kamu berpindah tab.
            </p>
          </section>
        </div>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {state.status === 'over'
          ? `Permainan selesai. Skor ${state.score}. Musuh kalah ${state.kills}.`
          : state.status === 'levelComplete'
            ? `Level ${state.level} selesai. Pilih lanjut level ${state.level + 1}.`
            : state.status === 'paused'
              ? 'Permainan dijeda.'
              : ''}
      </span>
    </main>
  );
}

export default App;
