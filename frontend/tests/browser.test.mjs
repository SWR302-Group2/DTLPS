import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { preview } from "vite";
import { globeCamera } from "../src/features/landing/atlas/globe.ts";
import { instrumentYaw } from "../src/features/landing/instrument/scene.ts";
import { songs } from "../src/features/songs/catalog.ts";
import { makeExercise } from "../src/features/practice/scoring.ts";

let server;
let browser;
let base;

before(async () => {
  server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
  base = `http://127.0.0.1:${server.httpServer.address().port}`;
  browser = await chromium.launch(process.platform === "win32" ? { channel: "msedge" } : {});
});

after(async () => {
  await browser?.close();
  if (server) await new Promise((resolve) => server.httpServer.close(resolve));
});

async function newPage(context, path = "/") {
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => {
    if (entry.type() === "error") errors.push(entry.text());
  });
  const response = await page.goto(base + path);
  assert.equal(response.status(), 200);
  return { page, errors };
}

async function checkWidth(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
}

function installSyntheticMic() {
  const tracks = [];
  let context;
  let receiver;
  let destination;
  let watcher;
  const WorkletNode = window.AudioWorkletNode;
  window.AudioWorkletNode = class extends WorkletNode {
    constructor(audio, ...options) {
      super(audio, ...options);
      receiver = audio;
    }
  };
  navigator.mediaDevices.getUserMedia = async () => {
    if (context) await context.close();
    context = new AudioContext();
    destination = context.createMediaStreamDestination();
    const floor = context.createConstantSource();
    floor.offset.value = 0.0002;
    floor.connect(destination);
    floor.start();
    const track = destination.stream.getAudioTracks()[0];
    const originalSettings = track.getSettings.bind(track);
    track.getSettings = () => ({ ...originalSettings(), deviceId: "synthetic-dtlps-test-mic" });
    tracks.push(track);
    await context.resume();
    return destination.stream;
  };

  function pluck(hz, delay = 0) {
    const when = context.currentTime + delay + 0.015;
    [0.28, 0.07, 0.035].forEach((amplitude, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = hz * (index + 1);
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(amplitude, when + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.25);
      oscillator.connect(gain).connect(destination);
      oscillator.start(when);
      oscillator.stop(when + 0.27);
    });
  }

  window.testMic = {
    pluck,
    ready: () => (receiver?.currentTime ?? 0) > 0.3,
    states: () => tracks.map((track) => track.readyState),
    disconnect: () => {
      const track = tracks.at(-1);
      track.stop();
      track.dispatchEvent(new Event("ended"));
    },
    follow(selector, notes = null, extra = null) {
      watcher?.disconnect();
      const emitted = new Set();
      watcher = new MutationObserver(() => {
        const active = document.querySelector(selector);
        if (!active) return;
        const key = notes ? active.dataset.noteId : Array.from(active.parentElement.children).indexOf(active);
        if (emitted.has(key)) return;
        emitted.add(key);
        const hz = notes ? notes[key] : 261.625565;
        if (hz) pluck(hz);
        if (extra?.note === key) pluck(extra.hz, 0.42);
      });
      watcher.observe(document.body, { attributes: true, attributeFilter: ["aria-current"], childList: true, subtree: true });
    },
    stopFollowing: () => watcher?.disconnect(),
  };
}

test("landing anchors scroll smoothly, respect reduced motion and open the library", { timeout: 20000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  t.after(() => context.close());
  const { page, errors } = await newPage(context);
  await page.getByRole("heading", { name: "Luyện đàn tranh có chấm từng nốt" }).waitFor();
  const heroImage = page.getByRole("img", { name: "Đôi tay nghệ sĩ đang diễn tấu đàn tranh" });
  assert.ok(await heroImage.evaluate(async (image) => { await image.decode(); return image.naturalWidth > 0; }));
  const navigation = page.getByRole("navigation", { name: "Mục trên trang giới thiệu" });
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "smooth");
  await page.evaluate(() => {
    window.scrollSamples = [];
    window.addEventListener("scroll", () => window.scrollSamples.push(window.scrollY));
  });
  await navigation.getByRole("link", { name: "Cách luyện" }).click();
  await page.waitForFunction(() => {
    const section = document.getElementById("cach-luyen");
    return Math.abs(section.getBoundingClientRect().top - parseFloat(getComputedStyle(section).scrollMarginTop)) < 2;
  });
  assert.equal(new URL(page.url()).hash, "#cach-luyen");
  assert.ok(await page.evaluate(() => window.scrollSamples.some((position) => position > 0 && position < window.scrollY - 2)));
  await page.locator('.landing-nav a[href="#cach-luyen"][aria-current="location"]').waitFor();
  await page.locator("#cach-luyen [data-revealed]").waitFor();
  assert.ok(await page.evaluate(() => Number(document.querySelector(".landing").style.getPropertyValue("--landing-progress")) > 0));
  const example = page.locator(".landing-feedback");
  await example.getByText("Trễ 120 ms", { exact: true }).waitFor();
  await example.getByText("Thấp 58 cent", { exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Thử một đoạn" }).getAttribute("href"), "/luyen/goi-day-ho?doan=cau-1");

  await navigation.getByRole("link", { name: "Đàn tranh", exact: true }).click();
  await page.locator('.landing-nav a[href="#dan-tranh"][aria-current="location"]').waitFor();
  await page.getByRole("heading", { name: "Đàn tranh Việt Nam" }).waitFor();
  assert.equal(await page.locator(".landing-history li").count(), 2);
  assert.equal(new URL(page.url()).hash, "#dan-tranh");

  await page.setViewportSize({ width: 360, height: 780 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "auto");
  assert.equal(await page.locator(".landing-hero h1").evaluate((title) => getComputedStyle(title).animationName), "none");
  await navigation.getByRole("link", { name: "Câu hỏi" }).click();
  assert.equal(new URL(page.url()).hash, "#cau-hoi");
  await page.getByText("Cổ tranh dùng được không?", { exact: true }).click();
  await page.getByText(/Cổ tranh có cấu hình dây tham chiếu/).waitFor();
  await checkWidth(page);

  const { page: deepLink, errors: deepLinkErrors } = await newPage(context, "/#bai-tap");
  await deepLink.waitForFunction(() => {
    const section = document.getElementById("bai-tap");
    const header = document.querySelector(".landing-header");
    return section && header && section.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 1
      && section.getBoundingClientRect().top < window.innerHeight / 2;
  });
  await page.getByRole("link", { name: "Vào luyện", exact: true }).click();
  await page.locator(".song-card").first().waitFor();
  assert.equal(new URL(page.url()).pathname, "/thu-vien");
  assert.deepEqual([...errors, ...deepLinkErrors], []);
});

test("the instrument follows scroll, plucks a phrase, and introduces history before technique", { timeout: 23000 }, async (t) => {
  assert.equal(instrumentYaw(1) - instrumentYaw(0), 2 * Math.PI);
  async function canvasAt(page, top) {
    await page.evaluate((position) => {
      window.scrollTo({ top: position, behavior: "instant" });
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, top);
    return page.locator(".landing-instrument-stage canvas").screenshot({ scale: "css" });
  }

  const normal = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  t.after(() => normal.close());
  const { page, errors } = await newPage(normal, "/#dan-tranh");
  const grid = page.locator(".landing-instrument-grid");
  await page.locator('[data-instrument="ready"]').waitFor();
  await grid.getByRole("img", { name: /Mô hình 3D đàn tranh 16 dây/ }).waitFor();
  assert.deepEqual(await page.locator("#dan-tranh h2, #dan-tranh h3").allTextContents(), [
    "Đàn tranh Việt Nam", "Bối cảnh lịch sử", "Cách chơi đàn tranh",
  ]);
  assert.equal(await grid.locator("figcaption").count(), 0);
  assert.ok(await grid.evaluate((el) => el.parentElement.offsetHeight - el.offsetHeight >= 200));
  await page.waitForFunction(() => {
    const notes = [...document.querySelectorAll(".landing-pluck-note")];
    return notes.length === 5 && notes.every((note) => note.style.transform && note.style.opacity === "0");
  });
  const anchor = await page.evaluate(() => window.scrollY);
  const initial = await canvasAt(page, anchor - 120);
  assert.equal(initial.equals(await canvasAt(page, anchor + 35)), false, "Scrolling down changes the rendered angle");
  assert.equal(initial.equals(await canvasAt(page, anchor - 120)), true, "Scrolling back restores the rendered angle");
  const history = page.locator(".landing-history");
  await history.scrollIntoViewIfNeeded();
  assert.deepEqual(await history.locator("figcaption strong").allTextContents(), ["Sài Gòn, 1911", "Marseille, 1906"]);
  assert.deepEqual(await history.locator("img").evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
    return images.map((image) => image.naturalWidth);
  }), [1200, 500]);

  const compact = await browser.newContext({ viewport: { width: 320, height: 720 }, reducedMotion: "reduce", isMobile: true });
  t.after(() => compact.close());
  const { page: still, errors: stillErrors } = await newPage(compact, "/#dan-tranh");
  await still.locator('[data-instrument="ready"]').waitFor();
  assert.equal(await still.locator(".landing-instrument-copy").evaluate((el) => getComputedStyle(el).opacity), "1");
  const stillAnchor = await still.evaluate(() => window.scrollY);
  const staticFrame = await canvasAt(still, stillAnchor);
  assert.equal(staticFrame.equals(await canvasAt(still, stillAnchor + 48)), true, "Reduced motion keeps the rendered angle fixed");
  assert.ok(await still.locator(".landing-pluck-note").evaluateAll((notes) => notes.every((note) => !note.style.transform)));
  await checkWidth(still);

  await compact.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : getContext.call(this, type, ...args);
    };
  });
  const { page: fallback, errors: fallbackErrors } = await newPage(compact, "/#dan-tranh");
  await fallback.locator('[data-instrument="fallback"]').waitFor();
  const photo = fallback.locator(".landing-instrument-stage img");
  await photo.waitFor();
  assert.ok(await photo.evaluate(async (el) => { await el.decode(); return el.naturalWidth > 0; }));
  await checkWidth(fallback);
  assert.deepEqual([...errors, ...stillErrors, ...fallbackErrors], []);
});

test("the globe flies into Vietnam, shows all island views and supports reduced motion", { timeout: 23000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  t.after(() => context.close());
  const { page, errors } = await newPage(context, "/#viet-nam");
  const chapter = page.locator("#viet-nam");
  const canvas = chapter.locator("canvas");
  await chapter.locator('.atlas-frame[data-status="ready"]').waitFor();
  assert.equal(await chapter.getByText("Natural Earth").count(), 0);
  assert.equal(await chapter.locator(".atlas-frame").evaluate((frame) => getComputedStyle(frame).borderWidth), "0px");
  await page.waitForFunction(() => {
    const canvas = document.querySelector(".atlas-viewport canvas");
    return canvas.getContext("2d").getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] > 0;
  });
  assert.equal(await chapter.getAttribute("data-scene"), "globe");
  const world = await canvas.evaluate((el) => el.toDataURL().slice(-512));
  await page.evaluate(() => {
    const section = document.querySelector("#viet-nam");
    const sticky = section.querySelector(".atlas-sticky");
    const offset = window.scrollY + section.getBoundingClientRect().top - parseFloat(getComputedStyle(sticky).top);
    window.scrollTo({ top: offset + (section.offsetHeight - sticky.offsetHeight) * 0.58, behavior: "instant" });
  });
  await page.locator('#viet-nam[data-scene="flight"]').waitFor();
  await chapter.getByRole("button", { name: "Xem Việt Nam" }).click();
  await page.locator('#viet-nam[data-scene="map"]').waitFor();
  await chapter.getByRole("img", { name: /Bản đồ Việt Nam.*Hoàng Sa.*Trường Sa.*Phú Quốc/ }).waitFor();
  const country = await canvas.evaluate((el) => el.toDataURL().slice(-512));
  assert.notEqual(country, world);
  const picker = chapter.getByRole("group", { name: "Chọn vị trí trên bản đồ" });
  await canvas.evaluate((element) => {
    const context = element.getContext("2d");
    const clear = context.clearRect.bind(context);
    const arc = context.arc.bind(context);
    element.mapRadii = [];
    context.clearRect = (...args) => {
      element.mapRadii.push(0);
      clear(...args);
    };
    context.arc = (x, y, radius, ...angles) => {
      if (radius > 12) element.mapRadii[element.mapRadii.length - 1] = radius;
      arc(x, y, radius, ...angles);
    };
  });
  const waitForZoomFrames = () => page.waitForFunction(() => {
    const samples = document.querySelector(".atlas-viewport canvas").mapRadii;
    return samples.length >= 4 && samples.some((radius) => radius !== samples[0]);
  });
  await picker.getByRole("button", { name: "Hoàng Sa" }).click();
  await waitForZoomFrames();
  const currentRadius = await picker.getByRole("button", { name: "Phú Quốc" }).evaluate((button) => {
    const samples = document.querySelector(".atlas-viewport canvas").mapRadii;
    const current = samples.at(-1);
    samples.length = 0;
    button.click();
    return current;
  });
  await waitForZoomFrames();
  assert.equal(await canvas.evaluate((element) => element.mapRadii[0]), currentRadius);
  const [width, height] = await canvas.evaluate((element) => [element.clientWidth, element.clientHeight]);
  for (const [location, name] of [["hoang-sa", "Hoàng Sa"], ["truong-sa", "Trường Sa"], ["phu-quoc", "Phú Quốc"], ["vietnam", "Việt Nam"]]) {
    const button = picker.getByRole("button", { name, exact: true });
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    await chapter.getByRole("img", { name: new RegExp(`^Bản đồ ${name}\\.`) }).waitFor();
    await page.waitForFunction((radius) => {
      return Math.abs(document.querySelector(".atlas-viewport canvas").mapRadii.at(-1) - radius) < 1e-4;
    }, globeCamera(1, location, width, height).radius);
  }
  await page.getByRole("navigation", { name: "Mục trên trang giới thiệu" }).getByRole("link", { name: "Câu hỏi" }).click();
  assert.equal(new URL(page.url()).hash, "#cau-hoi");
  await page.getByRole("heading", { name: "Trước khi luyện" }).waitFor();

  const { page: compact, errors: compactErrors } = await newPage(context);
  await compact.setViewportSize({ width: 320, height: 720 });
  await compact.emulateMedia({ reducedMotion: "reduce" });
  await compact.goto(base + "/#viet-nam");
  await compact.locator('#viet-nam[data-scene="map"] .atlas-frame[data-status="ready"]').waitFor();
  assert.equal(await compact.locator(".atlas-sticky").evaluate((el) => getComputedStyle(el).position), "relative");
  assert.equal(await compact.getByRole("button", { name: "Xem Việt Nam" }).isVisible(), false);
  await compact.getByRole("group", { name: "Chọn vị trí trên bản đồ" }).getByRole("button", { name: "Phú Quốc" }).click();
  await compact.getByRole("img", { name: /^Bản đồ Phú Quốc/ }).waitFor();
  await checkWidth(compact);
  assert.deepEqual([...errors, ...compactErrors], []);
});

test("desktop catalog, accent-insensitive search, tempo, sample and instrument preview", { timeout: 18000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  t.after(() => context.close());
  await context.addInitScript(installSyntheticMic);
  const { page, errors } = await newPage(context, "/thu-vien");
  await page.getByRole("heading", { name: "Tự luyện đàn tranh" }).waitFor();
  assert.equal(await page.locator(".song-card").count(), 5);
  await checkWidth(page);
  const search = page.getByRole("searchbox", { name: "Tìm bài tập" });
  await search.fill("goi day");
  assert.equal(await page.locator(".song-card").count(), 1);
  await search.fill("không có bài này");
  await page.getByText("Chưa tìm thấy bài tập phù hợp.").waitFor();
  await page.getByRole("button", { name: "Xóa tìm kiếm" }).click();
  await page.getByRole("link", { name: "Mở bài Gọi dây Hò" }).click();
  await page.getByLabel("Đoạn tập").selectOption("cau-1");
  await page.getByLabel("Tốc độ").selectOption("75");
  assert.equal(await page.locator(".measure").count(), 4);
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await page.locator('.score-note[aria-current="step"]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.testMic.states()), []);
  await page.getByRole("button", { name: "Dừng mẫu" }).click();
  await page.getByLabel("Nhạc cụ").selectOption("co-tranh");
  assert.equal(await page.getByRole("button", { name: "Luyện có chấm" }).isDisabled(), true);
  await page.getByText("Hò · A3", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await page.locator('.score-note[aria-current="step"]').waitFor();
  await page.getByRole("button", { name: "Dừng mẫu" }).click();
  assert.deepEqual(errors, []);
});

test("microphone denial preserves navigation and allows retry", { timeout: 15000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 720 } });
  t.after(() => context.close());
  await context.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("denied for test", "NotAllowedError"));
  });
  const { page, errors } = await newPage(context, "/hieu-chinh");
  await checkWidth(page);
  await page.getByRole("button", { name: "Bật và kiểm tra micro" }).click();
  await page.getByRole("alert").filter({ hasText: /Chưa có quyền micro/ }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Bật và kiểm tra micro" }).isEnabled(), true);
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Tiến độ" }).click();
  await page.getByText("Chưa có lượt luyện", { exact: true }).waitFor();
  await checkWidth(page);
  assert.deepEqual(errors, []);
});

test("mobile practice runs through synthetic microphone, calibration, live feedback and saved history", { timeout: 48000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  t.after(() => context.close());
  await context.addInitScript(installSyntheticMic);
  const { page, errors } = await newPage(context, "/luyen/goi-day-ho?doan=cau-1&tocdo=75");
  await page.getByRole("button", { name: "Luyện có chấm" }).click();
  await page.getByRole("button", { name: "Bật và kiểm tra micro" }).click();
  const calibrate = page.getByRole("button", { name: "Hiệu chỉnh 8 nhịp" });
  await calibrate.waitFor();
  await page.waitForFunction(() => window.testMic.ready());
  await page.evaluate(() => window.testMic.pluck(261.625565));
  await page.getByText("Đã nhận nốt", { exact: true }).waitFor();
  await page.evaluate(() => window.testMic.follow('.beat-dots [aria-current="step"]'));
  await calibrate.click();
  await page.getByText(/Đã hiệu chỉnh ·/).waitFor({ timeout: 14000 });
  assert.deepEqual(await page.evaluate(() => window.testMic.states()), ["ended"]);
  await page.getByRole("link", { name: "Quay lại bài tập" }).click();
  assert.equal(await page.getByLabel("Đoạn tập").inputValue(), "cau-1");
  assert.equal(await page.getByLabel("Tốc độ").inputValue(), "75");

  const song = songs[0];
  const exercise = makeExercise(song, song.sections[1], 0.75, "dan-tranh");
  const tones = Object.fromEntries(exercise.targets.map(({ note, hz }, index) => [note.id, index === 0 ? hz * 1.104 : index === 2 ? null : hz]));
  await page.evaluate(({ notes, extra }) => window.testMic.follow('.score-note[aria-current="step"]', notes, extra), {
    notes: tones, extra: { note: exercise.targets[0].note.id, hz: 261.625565 },
  });
  await page.getByRole("button", { name: "Luyện có chấm" }).click();
  await page.getByText(/Đếm vào 1\/2/).waitFor();
  assert.equal(await page.evaluate(() => {
    const score = document.querySelector(".score-viewport").getBoundingClientRect();
    const navigation = document.querySelector(".sidebar").getBoundingClientRect();
    return score.top >= 0 && score.bottom <= navigation.top;
  }), true);
  await page.getByText("Đang chấm qua micro", { exact: true }).waitFor();
  await context.setOffline(true);
  await page.locator(".score-note.needs-review").first().waitFor();
  await page.getByRole("heading", { name: "Kết quả lượt tập" }).waitFor({ timeout: 15000 });
  await checkWidth(page);
  await page.locator(".mistakes summary").click();
  assert.ok(await page.locator(".mistakes li").count() >= 2);
  assert.deepEqual(await page.evaluate(() => window.testMic.states()), ["ended", "ended"]);

  const history = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("dtlps.attempt.v1.")).map((key) => JSON.parse(localStorage.getItem(key))));
  assert.equal(history.length, 1);
  assert.equal(history[0].total, exercise.targets.length);
  assert.equal(history[0].missed, 1);
  assert.equal(history[0].extras, 1);
  assert.equal(history[0].pitchCorrect, exercise.targets.length - 2);
  assert.equal(history[0].rhythmCorrect, exercise.targets.length - 1);
  await context.setOffline(false);
  await page.getByRole("link", { name: "Xem tiến độ" }).click();
  await page.locator(".history-row").waitFor();
  await page.reload();
  assert.equal(await page.locator(".history-row").count(), 1);
  await page.getByRole("link", { name: "Tập lại" }).click();
  assert.equal(await page.getByLabel("Đoạn tập").inputValue(), "cau-1");
  assert.equal(await page.getByLabel("Tốc độ").inputValue(), "75");
  await page.getByRole("button", { name: "Luyện có chấm" }).click();
  await page.getByText(/Đếm vào/).waitFor();
  await page.evaluate(() => window.testMic.disconnect());
  await page.getByText(/Micro đã ngắt/).waitFor();
  await page.getByRole("button", { name: "Luyện có chấm" }).click();
  await page.getByText(/Đếm vào/).waitFor();
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
  });
  await page.getByText(/Micro đã dừng/).waitFor();
  assert.ok(await page.evaluate(() => window.testMic.states().every((state) => state === "ended")));
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Tiến độ" }).click();
  assert.equal(await page.locator(".history-row").count(), 1);
  await checkWidth(page);
  assert.deepEqual(errors, []);
});
