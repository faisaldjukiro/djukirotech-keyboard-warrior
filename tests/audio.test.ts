import { beforeEach, expect, it, vi } from 'vitest';

type BufferStub = {
  duration: number;
  length: number;
  sampleRate: number;
  numberOfChannels: number;
  getChannelData: () => Float32Array;
  copyToChannel: () => void;
};
class Source {
  buffer: BufferStub | null = null;
  loop = false;
  playbackRate = { value: 1 };
  onended: (() => void) | null = null;
  active = false;
  offset = 0;
  connect() {}
  disconnect() {}
  start(_when = 0, offset = 0) {
    this.offset = offset;
    this.active = true;
  }
  stop() {
    this.active = false;
    this.onended?.();
  }
  finish() {
    this.stop();
  }
}
const sources: Source[] = [];
const buffers = new Map<ArrayBuffer, BufferStub>();
let time = 0;
let failFirstTrack = false;
let unblockFetch: (() => void) | null = null;
let fetchGate: Promise<void> | null = null;
const buffer = (duration: number): BufferStub => ({
  duration,
  length: 128,
  sampleRate: 48000,
  numberOfChannels: 1,
  getChannelData: () => new Float32Array(128).fill(0.1),
  copyToChannel() {},
});
const gain = () => ({
  gain: { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} },
  connect() {},
  disconnect() {},
});
class Context {
  state = 'running';
  get currentTime() {
    return time;
  }
  destination = {};
  createDynamicsCompressor() {
    return {
      threshold: {},
      knee: {},
      ratio: {},
      attack: {},
      release: {},
      connect() {},
    };
  }
  createGain() {
    return gain();
  }
  createBuffer() {
    return buffer(0.1);
  }
  createBufferSource() {
    const source = new Source();
    sources.push(source);
    return source;
  }
  async decodeAudioData(data: ArrayBuffer) {
    return buffers.get(data)!;
  }
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.resetModules();
  sources.length = 0;
  buffers.clear();
  time = 0;
  failFirstTrack = false;
  fetchGate = null;
  unblockFetch = null;
  vi.stubGlobal('localStorage', { getItem: () => null, setItem() {} });
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const gate = fetchGate;
      if (gate) await gate;
      const data = new ArrayBuffer(1);
      buffers.set(
        data,
        buffer(
          url.includes('perang_1') ? 40 : url.includes('perang_2') ? 240 : 0.2
        )
      );
      return {
        ok: !(failFirstTrack && url.includes('perang_1')),
        arrayBuffer: async () => data,
      };
    })
  );
});

async function start(random = 0) {
  vi.spyOn(Math, 'random').mockReturnValue(random);
  const { gameAudio } = await import('../src/game/audio');
  gameAudio.setScene('playing', 'shooting');
  gameAudio.unlock();
  return gameAudio;
}
function music() {
  return sources.filter((source) => (source.buffer?.duration ?? 0) > 9);
}
async function expectStarts(count: number) {
  await vi.waitFor(() => expect(music()).toHaveLength(count));
}

it.each([
  [0, 40],
  [0.99, 240],
])(
  'memilih lagu pertama secara acak (%s), lalu berganti tanpa pengulangan langsung',
  async (random, duration) => {
    await start(random);
    await expectStarts(1);
    expect(music()[0].buffer?.duration).toBe(duration);
    expect(music()[0].loop).toBe(false);
    const first = music()[0].buffer;
    music()[0].finish();
    await expectStarts(2);
    expect(music()[1].buffer).not.toBe(first);
    music()[1].finish();
    await expectStarts(3);
    expect(music()[2].buffer).toBe(first);
    expect(music().filter((source) => source.active)).toHaveLength(1);
  }
);

it('jeda dan pergantian level menjaga pemutaran, lalu playlist tetap berganti saat lagu habis', async () => {
  const audio = await start();
  await expectStarts(1);
  audio.setScene('paused', 'shooting');
  audio.unlock();
  audio.setScene('levelComplete', 'shooting');
  audio.setScene('playing', 'shooting');
  await expectStarts(1);
  expect(music()[0].active).toBe(true);
  audio.setScene('paused', 'shooting');
  music()[0].finish();
  await expectStarts(2);
  expect(music()[1].active).toBe(true);
});

it('bisu menghentikan musik tanpa mengganti lagu dan melanjutkan dari posisi terakhir', async () => {
  const audio = await start();
  await expectStarts(1);
  const first = music()[0].buffer;
  time = 5;
  audio.toggle();
  await expectStarts(1);
  expect(music()[0].active).toBe(false);
  audio.toggle();
  await expectStarts(2);
  expect(music()[1].buffer).toBe(first);
  expect(music()[1].offset).toBe(5);
  expect(music().filter((source) => source.active)).toHaveLength(1);
});

it('menu menghentikan playlist dan rekaman lama tidak memulai lagu baru', async () => {
  const audio = await start();
  await expectStarts(1);
  const first = music()[0];
  audio.setScene('ready', 'shooting');
  first.finish();
  await expectStarts(1);
  expect(music().filter((source) => source.active)).toHaveLength(0);
  audio.setScene('playing', 'boxing');
  audio.unlock();
  await expectStarts(2);
  expect(music()[1].offset).toBe(0);
});

it('mengabaikan pemuatan lama setelah bisu atau pertandingan baru dan tidak menumpuk musik', async () => {
  fetchGate = new Promise((resolve) => {
    unblockFetch = resolve;
  });
  const audio = await start();
  audio.toggle();
  audio.setScene('ready', 'shooting');
  audio.setScene('playing', 'shooting');
  audio.toggle();
  unblockFetch!();
  await expectStarts(1);
  expect(music().filter((source) => source.active)).toHaveLength(1);
});

it('melanjutkan dengan lagu lain jika salah satu file gagal dimuat', async () => {
  failFirstTrack = true;
  await start();
  await expectStarts(1);
  expect(music()[0].buffer?.duration).toBe(240);
  music()[0].finish();
  await expectStarts(2);
  expect(music()[1].buffer?.duration).toBe(240);
});
