import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

type StartedClip = {
  duration: number;
  music: boolean;
  loop: boolean;
  rate: number;
  offset: number;
  onset: number;
  peak: number;
  sampleRate: number;
};
type AudioProbe = {
  starts: StartedClip[];
  active: Set<AudioBufferSourceNode>;
  decoded: number;
};
type ProbeWindow = Window & { audioProbe: AudioProbe };

async function observeAudio(page: Page) {
  await page.addInitScript(() => {
    const probe: AudioProbe = { starts: [], active: new Set(), decoded: 0 };
    Object.assign(window, { audioProbe: probe });
    const start = AudioBufferSourceNode.prototype.start;
    const stop = AudioBufferSourceNode.prototype.stop;
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = function (
      data,
      success,
      failure
    ) {
      const result = decode.call(this, data, success, failure);
      void result.then(
        () => probe.decoded++,
        () => {}
      );
      return result;
    };
    AudioBufferSourceNode.prototype.start = function (
      when = 0,
      offset = 0,
      duration
    ) {
      let onset = 0;
      let peak = 0;
      const buffer = this.buffer;
      if (buffer) {
        const samples = buffer.getChannelData(0);
        const first = samples.findIndex((value) => Math.abs(value) > 0.01);
        onset = first / buffer.sampleRate;
        for (const value of samples) peak = Math.max(peak, Math.abs(value));
      }
      probe.starts.push({
        duration: buffer?.duration ?? 0,
        music: (buffer?.duration ?? 0) > 9,
        loop: this.loop,
        rate: this.playbackRate.value,
        offset,
        onset,
        peak,
        sampleRate: buffer?.sampleRate ?? 48000,
      });
      probe.active.add(this);
      this.addEventListener('ended', () => probe.active.delete(this));
      return start.call(this, when, offset, duration);
    };
    AudioBufferSourceNode.prototype.stop = function (when = 0) {
      probe.active.delete(this);
      return stop.call(this, when);
    };
  });
}

async function activeCount(page: Page) {
  return page.evaluate(
    () => (window as unknown as ProbeWindow).audioProbe.active.size
  );
}

async function starts(page: Page) {
  return page.evaluate(
    () => (window as unknown as ProbeWindow).audioProbe.starts
  );
}

async function typeFirstLetter(page: Page) {
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    await page.keyboard.press(letter);
    if (await page.locator('.target-word').count())
      return (await page.locator('.target-word').innerText()).trim();
  }
  throw new Error('Target tidak ditemukan');
}

test('aksi tinju dan senjata memakai MP3 yang sesuai, langsung berbunyi, dan punya finisher', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await observeAudio(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Tinju', exact: true }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as ProbeWindow).audioProbe.decoded)
    )
    .toBe(7);
  await expect
    .poll(async () => (await starts(page)).filter((clip) => clip.music).length)
    .toBe(1);
  const punchWord = await typeFirstLetter(page);
  await expect
    .poll(async () => (await starts(page)).filter((clip) => !clip.music).length)
    .toBeGreaterThan(0);
  const punch = (await starts(page)).find((clip) => !clip.music)!;
  expect(punch.music).toBe(false);
  expect(punch.duration).toBeLessThan(0.4);
  expect(punch.onset).toBeLessThan(0.015);
  await page.keyboard.type(punchWord.slice(1));
  await expect
    .poll(async () =>
      (await starts(page)).some((clip) => Math.abs(clip.rate - 0.88) < 0.001)
    )
    .toBe(true);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Kembali ke markas/ }).click();
  await page.getByRole('button', { name: 'Tembak', exact: true }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect
    .poll(async () =>
      (await starts(page)).some((clip) => clip.music && clip.duration > 9)
    )
    .toBe(true);
  const shotWord = await typeFirstLetter(page);
  await expect
    .poll(async () =>
      (await starts(page)).some(
        (clip) => !clip.music && clip.rate === 1 && clip.duration > 0.4
      )
    )
    .toBe(true);
  const shot = (await starts(page)).find(
    (clip) => !clip.music && clip.rate === 1 && clip.duration > 0.4
  )!;
  expect(shot.duration).toBeLessThan(1);
  expect(shot.onset).toBeLessThan(0.015);
  await page.keyboard.type(shotWord.slice(1));
  await expect
    .poll(async () =>
      (await starts(page)).some((clip) => Math.abs(clip.rate - 0.94) < 0.001)
    )
    .toBe(true);
  expect(
    await page.evaluate(
      () => (window as unknown as ProbeWindow).audioProbe.decoded
    )
  ).toBe(7);
  expect(errors).toEqual([]);
});

for (const style of ['Tembak', 'Tinju']) {
  test(`musik ${style} terus berjalan saat jeda dan bantuan, sementara efek berhenti dan bisu tetap berlaku`, async ({
    page,
  }) => {
    await observeAudio(page);
    await page.goto('/');
    expect(await starts(page)).toHaveLength(0);
    await page.getByRole('button', { name: style, exact: true }).click();
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await expect.poll(() => activeCount(page)).toBe(1);
    await typeFirstLetter(page);
    await expect.poll(() => activeCount(page)).toBeGreaterThan(1);
    const loops = (await starts(page)).filter((clip) => clip.music).length;
    await page.keyboard.press('Escape');
    await expect.poll(() => activeCount(page)).toBe(1);
    expect((await starts(page)).filter((clip) => clip.music).length).toBe(
      loops
    );
    await page.getByRole('button', { name: 'Bisukan suara' }).click();
    await expect.poll(() => activeCount(page)).toBe(0);
    await page.getByRole('button', { name: 'Aktifkan suara' }).click();
    await expect.poll(() => activeCount(page)).toBe(1);
    const resumedLoops = (await starts(page)).filter(
      (clip) => clip.music
    ).length;
    await page.keyboard.press('Escape');
    await expect.poll(() => activeCount(page)).toBe(1);
    expect((await starts(page)).filter((clip) => clip.music).length).toBe(
      resumedLoops
    );
    await page.getByRole('button', { name: 'Bisukan suara' }).click();
    await expect.poll(() => activeCount(page)).toBe(0);
    const mutedCount = (await starts(page)).length;
    await page.keyboard.press('ArrowDown');
    expect((await starts(page)).length).toBe(mutedCount);
    await page.getByRole('button', { name: 'Aktifkan suara' }).click();
    await expect.poll(() => activeCount(page)).toBe(1);
    const helpLoops = (await starts(page)).filter((clip) => clip.music).length;
    await page.getByRole('button', { name: 'Cara main' }).click();
    await expect.poll(() => activeCount(page)).toBe(1);
    expect((await starts(page)).filter((clip) => clip.music).length).toBe(
      helpLoops
    );
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Kembali ke markas/ }).click();
    await expect.poll(() => activeCount(page)).toBe(0);
  });

  test(`musik ${style} memakai pemutaran yang sama selama level selesai dan lanjut level`, async ({
    page,
  }) => {
    await observeAudio(page);
    await page.clock.install();
    await page.goto('/');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.getByRole('button', { name: style, exact: true }).click();
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await expect.poll(() => activeCount(page)).toBe(1);
    for (let i = 0; i < 5; i++) {
      const word = await typeFirstLetter(page);
      await page.keyboard.type(word.slice(1));
      await page.clock.runFor(1300);
    }
    await expect(
      page.getByRole('heading', { name: 'LEVEL 1 SELESAI!' })
    ).toBeVisible();
    await expect.poll(() => activeCount(page)).toBe(1);
    expect((await starts(page)).filter((clip) => clip.music)).toHaveLength(1);
    await page.clock.runFor(2000);
    expect((await starts(page)).filter((clip) => clip.music)).toHaveLength(1);
    await page.getByRole('button', { name: 'LANJUT LEVEL 2' }).click();
    await expect(page.locator('.level-number')).toHaveText('LEVEL 02');
    await expect.poll(() => activeCount(page)).toBe(1);
    expect((await starts(page)).filter((clip) => clip.music)).toHaveLength(1);
  });
}

test('file yang terlambat dimuat tidak berbunyi setelah pemain membisukan suara', async ({
  page,
}) => {
  await observeAudio(page);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route('**/sound/*.mp3', async (route) => {
    requests++;
    await gate;
    await route.continue();
  });
  try {
    await page.goto('/');
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await expect.poll(() => requests).toBe(7);
    await typeFirstLetter(page);
    await page.getByRole('button', { name: 'Bisukan suara' }).click();
    release();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as ProbeWindow).audioProbe.decoded
        )
      )
      .toBe(7);
    expect(await starts(page)).toHaveLength(0);
    await page.getByRole('button', { name: 'Aktifkan suara' }).click();
    await expect.poll(() => activeCount(page)).toBe(1);
    expect((await starts(page)).every((clip) => clip.music)).toBe(true);
  } finally {
    release();
  }
});

test('menghindar berbunyi sekali per aksi dan kalah berbunyi sekali lalu berhenti saat main lagi', async ({
  page,
}) => {
  await observeAudio(page);
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: 'Tinju', exact: true }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as ProbeWindow).audioProbe.decoded)
    )
    .toBe(7);
  await expect.poll(() => activeCount(page)).toBe(1);
  await page.keyboard.press('ArrowDown');
  await expect
    .poll(async () => (await starts(page)).filter((clip) => !clip.music).length)
    .toBe(1);
  expect((await starts(page)).find((clip) => !clip.music)!.onset).toBeLessThan(
    0.015
  );
  await page.keyboard.press('Escape');
  await expect.poll(() => activeCount(page)).toBe(1);
  expect((await starts(page)).filter((clip) => clip.music)).toHaveLength(1);
  await page.clock.runFor(2000);
  expect((await starts(page)).filter((clip) => !clip.music).length).toBe(1);
  await page.keyboard.press('Escape');
  await page.clock.runFor(35000);
  await expect(
    page.getByRole('heading', { name: 'MENTAL KENA!' })
  ).toBeVisible();
  // Enemy punches use rate 0.88; the two unchanged recordings are dodge and defeat.
  await expect
    .poll(
      async () =>
        (await starts(page)).filter((clip) => !clip.music && clip.rate === 1)
          .length
    )
    .toBe(2);
  expect((await starts(page)).at(-1)?.rate).toBe(1);
  expect((await starts(page)).at(-1)?.music).toBe(false);
  const count = (await starts(page)).length;
  await page.clock.runFor(2000);
  expect((await starts(page)).length).toBe(count);
  await page.getByRole('button', { name: 'MAIN LAGI' }).click();
  await expect.poll(() => activeCount(page)).toBe(1);
  expect((await starts(page)).at(-1)?.music).toBe(true);
});

test('suara kalah tetap bisu dan tidak diputar belakangan saat suara diaktifkan di hasil pertandingan', async ({
  page,
}) => {
  await observeAudio(page);
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: 'Tinju', exact: true }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as ProbeWindow).audioProbe.decoded)
    )
    .toBe(7);
  await expect.poll(() => activeCount(page)).toBe(1);
  await page.getByRole('button', { name: 'Bisukan suara' }).click();
  const count = (await starts(page)).length;
  await page.clock.runFor(35000);
  await expect(
    page.getByRole('heading', { name: 'MENTAL KENA!' })
  ).toBeVisible();
  expect((await starts(page)).length).toBe(count);
  await page.getByRole('button', { name: 'Aktifkan suara' }).click();
  expect((await starts(page)).length).toBe(count);
});

for (const style of ['Tembak', 'Tinju']) {
  test(`pengetikan ulti ${style} menghentikan efek serangan, menjaga musik, dan memutar sound ulti sekali`, async ({
    page,
  }) => {
    await observeAudio(page);
    await page.clock.install();
    await page.goto('/');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await page.getByRole('button', { name: style, exact: true }).click();
    await page.getByRole('button', { name: /Keroyokan/ }).click();
    await page.getByRole('button', { name: 'MULAI PERANG' }).click();
    await expect
      .poll(() =>
        page.evaluate(
          () => (window as unknown as ProbeWindow).audioProbe.decoded
        )
      )
      .toBe(7);
    await typeFirstLetter(page);
    await page.clock.runFor(120);
    await expect
      .poll(
        async () => (await starts(page)).filter((clip) => !clip.music).length
      )
      .toBeGreaterThan(0);
    await page.keyboard.press('Enter');
    await expect.poll(() => activeCount(page)).toBe(1);
    const countBefore = (await starts(page)).length;
    const word = await page.locator('.ultimate-word').innerText();
    await page.clock.runFor(6000);
    expect((await starts(page)).length).toBe(countBefore);
    expect((await starts(page)).filter((clip) => clip.music)).toHaveLength(1);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.keyboard.type(word.toLowerCase());
    await expect
      .poll(async () => (await starts(page)).length)
      .toBe(countBefore + 1);
    const played = (await starts(page))[countBefore];
    expect(played.music).toBe(false);
    const peak = await page.evaluate(async (sampleRate) => {
      const context = new OfflineAudioContext(2, 1, sampleRate);
      const response = await fetch('/sound/ulti.mp3');
      const buffer = await context.decodeAudioData(
        await response.arrayBuffer()
      );
      let peak = 0;
      for (const value of buffer.getChannelData(0))
        peak = Math.max(peak, Math.abs(value));
      return peak;
    }, played.sampleRate);
    expect(played.peak).toBeCloseTo(peak, 4);
    expect(played.onset).toBeLessThan(0.015);
    expect((await starts(page)).filter((clip) => clip.music)).toHaveLength(1);
    await expect(
      page.getByRole('progressbar', { name: 'Energi ulti' })
    ).toHaveAttribute('aria-valuenow', '0');
  });
}

test('playlist musik berganti ke lagu berbeda saat selesai, dengan satu musik aktif dan bisu tetap melanjutkan lagu yang sama', async ({
  page,
}) => {
  await observeAudio(page);
  await page.clock.install();
  await page.goto('/');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await page.getByRole('button', { name: /Keroyokan/ }).click();
  await page.getByRole('button', { name: 'MULAI PERANG' }).click();
  await page.keyboard.press('Enter');
  await expect
    .poll(async () => (await starts(page)).filter((clip) => clip.music).length)
    .toBe(1);
  const first = (await starts(page)).find((clip) => clip.music)!;
  expect(first.loop).toBe(false);
  // End the actual Web Audio source without waiting for the entire recording.
  await page.evaluate(() => {
    const source = [
      ...(window as unknown as ProbeWindow).audioProbe.active,
    ].find((node) => (node.buffer?.duration ?? 0) > 9)!;
    source.stop();
  });
  await expect
    .poll(async () => (await starts(page)).filter((clip) => clip.music).length)
    .toBe(2);
  const second = (await starts(page)).filter((clip) => clip.music)[1];
  expect(second.duration).not.toBe(first.duration);
  await expect.poll(() => activeCount(page)).toBe(1);
  await page.getByRole('button', { name: 'Bisukan suara' }).click();
  await expect.poll(() => activeCount(page)).toBe(0);
  expect((await starts(page)).filter((clip) => clip.music)).toHaveLength(2);
  await page.getByRole('button', { name: 'Aktifkan suara' }).click();
  await expect
    .poll(async () => (await starts(page)).filter((clip) => clip.music).length)
    .toBe(3);
  expect((await starts(page)).filter((clip) => clip.music)[2].duration).toBe(
    second.duration
  );
  await expect.poll(() => activeCount(page)).toBe(1);
});
