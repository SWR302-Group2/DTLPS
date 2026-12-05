import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import { preview } from "vite";
import { continentDestinations, followCrane, globeCamera, projectPoint } from "../src/features/landing/atlas/globe.ts";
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
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
}

const scrollAt = (page, top) => page.evaluate((position) => {
  window.scrollTo({ top: position, behavior: "instant" });
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}, top);

const pinnedRange = (stage) => stage.evaluate((element) => {
  const track = element.parentElement;
  const start = scrollY + track.getBoundingClientRect().top + track.clientTop - parseFloat(getComputedStyle(element).top);
  return [start, track.clientHeight - element.offsetHeight];
});

function keepDrawingBuffer() {
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, options) {
    return getContext.call(this, type, type === "webgl2" ? { ...options, preserveDrawingBuffer: true } : options);
  };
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

test("shows the loading screen during app startup and pending navigation", { timeout: 20000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  t.after(() => context.close());
  const entry = Promise.withResolvers();
  const landing = Promise.withResolvers();
  await context.route(/\/assets\/(index|LandingPage)-[^/]+\.js$/, async (route) => {
    await (route.request().url().includes("/index-") ? entry : landing).promise;
    await route.continue();
  });

  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(base, { waitUntil: "commit" });
  const initial = page.locator("#initial-loading");
  await initial.waitFor();
  assert.deepEqual(await initial.boundingBox(), { x: 0, y: 0, width: 390, height: 844 });
  const strings = initial.locator(".page-loading-strings");
  assert.equal(await strings.evaluate((indicator) => getComputedStyle(indicator, "::after").animationName), "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.ok(await strings.evaluate((indicator) => {
    const { animationName, animationDuration, animationIterationCount } = getComputedStyle(indicator, "::after");
    return animationName !== "none" && parseFloat(animationDuration) * Number(animationIterationCount) <= 5;
  }));
  await page.emulateMedia({ reducedMotion: "reduce" });

  entry.resolve();
  await initial.waitFor({ state: "detached" });
  const loading = (tab) => tab.getByRole("status").filter({ hasText: "Đang tải trang…" });
  await loading(page).waitFor();

  const { page: library } = await newPage(context, "/thu-vien");
  await library.getByRole("link", { name: "Về trang giới thiệu" }).click();
  await loading(library).waitFor();
  assert.equal(await library.locator("main").evaluate((main) => {
    main.focus();
    return document.activeElement === main;
  }), false);

  landing.resolve();
  for (const tab of [page, library]) {
    await tab.getByRole("heading", { name: "Tự tập đàn tranh", exact: true }).waitFor();
    await loading(tab).waitFor({ state: "detached" });
  }
});

test("page errors offer recovery in Vietnamese", { timeout: 18000 }, async (t) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const landingChunk = /\/assets\/LandingPage-[^/]+\.js$/;
  await page.route(landingChunk, (route) => route.abort());
  await page.goto(base);
  const alert = page.getByRole("alert");
  await alert.waitFor();
  assert.equal(await alert.textContent(), "Không tải được trang.");
  await page.unroute(landingChunk);
  await page.getByRole("button", { name: "Tải lại trang" }).click();
  await page.getByRole("heading", { name: "Tự tập đàn tranh", exact: true }).waitFor();

  await page.goto(base + "/khong-ton-tai");
  await page.getByRole("heading", { name: "Không tìm thấy trang" }).waitFor();
  await page.getByRole("link", { name: "Về thư viện" }).click();
  await page.getByRole("heading", { name: "Thư viện bài tập" }).waitFor();
});

test("landing note preview and chapter navigation work on a narrow screen", { timeout: 18000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 320, height: 700 }, reducedMotion: "reduce" });
  t.after(() => context.close());
  await context.route(/\/assets\/atlas-data-[^/]+\.json$/, (route) => route.abort());
  await context.addInitScript(() => {
    const start = OscillatorNode.prototype.start;
    window.previewFrequencies = [];
    OscillatorNode.prototype.start = function (...args) {
      window.previewFrequencies.push(this.frequency.value);
      return start.apply(this, args);
    };
  });
  const { page } = await newPage(context);
  const notes = page.getByRole("group", { name: "Nghe nốt mẫu" });
  await notes.waitFor();
  assert.equal(await notes.getByRole("button").count(), 5);
  await notes.getByRole("button", { name: "Nghe nốt Hò" }).press("Enter");
  await page.waitForFunction(() => window.previewFrequencies.some((hz) => Math.abs(hz - 261.626) < 0.01));

  const navigation = page.getByRole("navigation", { name: "Mục trên trang giới thiệu" });
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await navigation.evaluate((menu) => menu.scrollWidth <= menu.clientWidth));
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await checkWidth(page);
  await navigation.getByRole("link", { name: "Việt Nam" }).press("Enter");
  await page.getByRole("status").filter({ hasText: "Không tải được bản đồ. Hãy tải lại trang." }).waitFor();
  await navigation.getByRole("link", { name: "Câu hỏi" }).press("Enter");
  await page.waitForFunction(() => {
    const faq = document.getElementById("cau-hoi");
    return document.activeElement === faq && faq.getBoundingClientRect().top >= document.querySelector(".landing-header").offsetHeight;
  });
  await checkWidth(page);
});

test("landing anchors scroll smoothly, respect reduced motion and open the library", { timeout: 20000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  t.after(() => context.close());
  await context.addInitScript(keepDrawingBuffer);
  const { page, errors } = await newPage(context);
  await page.getByRole("heading", { name: "Tự tập đàn tranh", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarWidth), "none");
  const heroImage = page.getByRole("img", { name: "Mô hình đàn tranh 3D với nốt nhạc bay trên dây" });
  assert.ok(await heroImage.evaluate(async (image) => { await image.decode(); return image.naturalWidth > 0; }));
  assert.equal(await page.locator(".landing-header .landing-logo").textContent(), "");
  const logos = page.locator(":is(.landing-header, .landing-footer) .brand-icon");
  assert.ok(await logos.evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
    return images.length === 2 && images.every((logo) => logo.src.endsWith("/bridges-logo.png")
      && logo.naturalWidth === 192 && getComputedStyle(logo).backgroundColor === "rgba(0, 0, 0, 0)");
  }));
  assert.match(await page.locator(".landing-hero h1").evaluate((title) => getComputedStyle(title).fontFamily), /^"?Playfair Display"?[, ]/);
  assert.ok(await page.locator(".landing-lesson").evaluateAll(([featured, ...lessons]) =>
    lessons.length === 2 && lessons.every((lesson) => lesson.clientHeight < featured.clientHeight)));
  const navigation = page.getByRole("navigation", { name: "Mục trên trang giới thiệu" });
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
  assert.ok(await page.locator(".landing-scroll-progress").evaluate((bar) => {
    const progress = new DOMMatrixReadOnly(getComputedStyle(bar).transform).m11;
    return progress > 0 && progress < 1;
  }));
  const example = page.locator(".landing-feedback");
  await example.getByText("Muộn 120 ms", { exact: true }).waitFor();
  await example.getByText("Thấp 58 cent", { exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Tập thử câu 1" }).getAttribute("href"), "/luyen/goi-day-ho?doan=cau-1");
  const score = page.locator(".landing-score-board");
  const notes = score.getByRole("list", { name: "Năm ký hiệu đàn tranh" }).getByRole("listitem");
  const guide = score.locator(".landing-string-guide");
  const model = guide.locator('.landing-string-visual[data-model="ready"] canvas.landing-string-model');
  const strings = guide.locator(".landing-guide-string");
  const highlights = guide.locator(".landing-guide-pluck");
  const activeString = guide.locator('.landing-guide-pluck[data-active="true"]');
  const noteDepths = () => notes.evaluateAll((items) => items.map((note) => new DOMMatrixReadOnly(getComputedStyle(note).transform).m43));
  const facingFront = () => score.evaluate((board) => new DOMMatrixReadOnly(getComputedStyle(board).transform).isIdentity);
  const waitForScore = (target) => page.waitForFunction((target) => {
    const position = Number(document.querySelector(".landing-project-demo").style.getPropertyValue("--score-scrub"));
    return target === 0 ? position === 0 : position >= target;
  }, target);
  const walkthrough = page.getByRole("region", { name: "Cách luyện từng đoạn", exact: true });
  const walkthroughOpacity = () => walkthrough.evaluate((section) => Number(getComputedStyle(section).opacity));
  const [scoreStart, scoreTravel] = await pinnedRange(page.locator(".landing-project"));
  assert.ok(scoreTravel > 0);
  const names = ["Hò", "Xự", "Xang", "Xê", "Cống"];
  assert.deepEqual(await notes.locator("strong").allTextContents(), names);
  assert.deepEqual(await notes.locator("span").allTextContents(), ["C4", "D4", "F4", "G4", "A4"]);
  assert.equal(await strings.count(), 16);
  assert.deepEqual(await strings.evaluateAll((items) => items.flatMap((wire, index) => wire.firstElementChild ? [index] : [])), [5, 6, 7, 8, 9]);
  assert.equal(await facingFront(), false);
  assert.equal(await walkthroughOpacity(), 0);
  assert.ok(await model.evaluate((canvas) => {
    const { width, height } = canvas;
    const gl = canvas.getContext("webgl2");
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels.some((value, index) => index % 4 === 3 && value > 120);
  }));
  await scrollAt(page, scoreStart + scoreTravel * 0.135);
  const ringing = guide.locator(".landing-guide-string[data-ringing]");
  await ringing.locator('[data-note="Hò"]').waitFor({ state: "attached" });
  await page.waitForFunction(() => {
    const note = document.querySelector(".landing-string-visual[data-model='ready'] .landing-pluck-note");
    return note && Number(getComputedStyle(note).opacity) > 0.45;
  });
  await ringing.first().waitFor({ state: "detached" });
  assert.equal(await guide.locator(".landing-pluck-note").first().evaluate((note) => getComputedStyle(note).opacity), "0");
  await scrollAt(page, scoreStart + scoreTravel * 0.42);
  await waitForScore(0.405);
  const lift = await noteDepths();
  assert.ok(lift[0] > lift[1] && lift[1] > lift[2] && lift[2] > 0 && lift[3] === 0 && lift[4] === 0);
  assert.deepEqual(await highlights.evaluateAll((items) => items.map((wire) => Number(getComputedStyle(wire).opacity) > 0)), [true, true, true, false, false]);
  await scrollAt(page, Math.ceil(scoreStart + scoreTravel));
  await waitForScore(1);
  assert.equal(await facingFront(), true);
  assert.equal(await walkthroughOpacity(), 0);
  assert.ok((await noteDepths()).every((depth) => depth > 0));
  await ringing.first().waitFor({ state: "detached" });
  const allStrings = await model.evaluate((canvas) => canvas.toDataURL());
  for (const [index, name] of names.entries()) {
    const button = notes.nth(index).getByRole("button");
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    assert.equal(await activeString.getAttribute("data-note"), name);
  }
  await page.waitForFunction((frame) => document.querySelector(".landing-string-model").toDataURL() !== frame, allStrings);
  await notes.last().getByRole("button").press("Enter");
  assert.equal(await activeString.count(), 0);
  await scrollAt(page, Math.floor(scoreStart));
  await waitForScore(0);
  assert.deepEqual(await noteDepths(), [0, 0, 0, 0, 0]);

  const entry = await walkthrough.evaluate((section) => scrollY + section.getBoundingClientRect().top - innerHeight);
  await scrollAt(page, entry + 120);
  await page.waitForFunction(() => {
    const opacity = Number(getComputedStyle(document.getElementById("cach-luyen-tung-doan")).opacity);
    return opacity > 0.35 && opacity < 0.65;
  });
  await scrollAt(page, entry + 300);
  await page.waitForFunction(() => getComputedStyle(document.getElementById("cach-luyen-tung-doan")).opacity === "1");
  const preview = walkthrough.getByRole("region", { name: "Minh họa bước luyện" });
  await preview.getByRole("heading", { name: "Gọi dây Hò" }).waitFor();
  await preview.scrollIntoViewIfNeeded();
  await preview.locator(".landing-walkthrough-panel[data-revealed]").waitFor();
  const previewNotes = preview.locator(".landing-demo-note");
  assert.deepEqual(await previewNotes.allTextContents(), ["Hò", "Hò", "Xự", "Xang"]);
  assert.deepEqual(await previewNotes.evaluateAll((notes) => notes.map((note) => Number(note.dataset.beat))), [0, 1, 2, 3]);
  await walkthrough.getByText("Hiệu chỉnh micro", { exact: true }).click();
  await preview.getByText("Nhịp 1 / 8", { exact: true }).waitFor();
  await walkthrough.getByRole("radio", { name: "Hiệu chỉnh micro" }).press("ArrowDown");
  assert.equal(await walkthrough.getByRole("radio", { name: "Tập với micro" }).isChecked(), true);
  await preview.getByText("Tập lại ô 2 · Nốt Xang", { exact: true }).waitFor();
  await walkthrough.getByText("Nghe mẫu", { exact: true }).click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector(".landing-demo-note")).color === "rgb(245, 206, 131)");
  await page.waitForFunction(() => {
    const [first, second] = document.querySelectorAll(".landing-demo-note");
    return getComputedStyle(first).color !== "rgb(245, 206, 131)" && getComputedStyle(second).color === "rgb(245, 206, 131)";
  });

  await navigation.getByRole("link", { name: "Đàn tranh", exact: true }).click();
  await page.locator('.landing-nav a[href="#dan-tranh"][aria-current="location"]').waitFor();
  await page.getByRole("heading", { name: "Đàn tranh Việt Nam" }).waitFor();
  assert.deepEqual(await page.locator(".landing-history li strong").allTextContents(), ["Thế kỷ XIX", "Đầu thế kỷ XX", "Giữa thế kỷ XX", "2013"]);
  assert.equal(new URL(page.url()).hash, "#dan-tranh");

  await page.setViewportSize({ width: 781, height: 690 });
  await checkWidth(page);
  await page.setViewportSize({ width: 320, height: 720 });
  const demoTop = await page.locator(".landing-project-demo").evaluate((demo) => scrollY + demo.getBoundingClientRect().top);
  await scrollAt(page, demoTop - 470);
  await waitForScore(0);
  assert.deepEqual(await noteDepths(), [0, 0, 0, 0, 0]);
  await checkWidth(page);
  await scrollAt(page, demoTop - 210);
  await waitForScore(1);
  assert.ok((await noteDepths()).every((depth) => depth > 0));
  await checkWidth(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "auto");
  await scrollAt(page, 0);
  assert.equal(await facingFront(), true);
  assert.equal(await walkthroughOpacity(), 1);
  assert.ok((await noteDepths()).every((depth) => depth > 0));
  await walkthrough.getByText("Nghe mẫu", { exact: true }).click();
  await preview.getByRole("heading", { name: "Gọi dây Hò" }).waitFor();
  assert.ok(await previewNotes.evaluateAll((notes) => notes.every((note) => getComputedStyle(note).color === "rgb(244, 234, 215)")));
  await checkWidth(page);
  await navigation.getByRole("link", { name: "Câu hỏi" }).click();
  assert.equal(new URL(page.url()).hash, "#cau-hoi");
  await page.getByRole("heading", { name: "Trước khi tập với micro" }).waitFor();
  await page.getByText("Cổ tranh dùng được không?", { exact: true }).click();
  await page.getByText(/Bạn có thể nghe mẫu và so dây cho cổ tranh/).waitFor();
  const footer = page.getByRole("contentinfo");
  await footer.getByRole("heading", { name: "Bắt đầu bằng một câu đàn" }).waitFor();
  assert.ok(await footer.locator(".landing-footer-art").evaluate(async (image) => {
    await image.decode();
    return image.naturalWidth === 766;
  }));
  await footer.getByRole("link", { name: "Cách chơi", exact: true }).click();
  assert.equal(new URL(page.url()).hash, "#cach-choi");
  await footer.getByRole("link", { name: "Về đầu trang" }).press("Enter");
  await page.waitForFunction(() => location.hash === "#dau-trang" && scrollY <= 1);
  await checkWidth(page);

  const { page: deepLink, errors: deepLinkErrors } = await newPage(context, "/#bai-tap");
  await deepLink.waitForFunction(() => {
    const section = document.getElementById("bai-tap");
    const header = document.querySelector(".landing-header");
    return section && header && section.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 1
      && section.getBoundingClientRect().top < window.innerHeight / 2;
  });
  assert.ok(await deepLink.locator(".landing-lesson > img").evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
    return images.length === 3 && images.every((image) => image.naturalWidth === 960);
  }));
  await footer.getByRole("link", { name: "Chọn bài tập" }).click();
  await page.locator(".song-card").first().waitFor();
  assert.equal(new URL(page.url()).pathname, "/thu-vien");
  assert.deepEqual([...errors, ...deepLinkErrors], []);
});

test("scroll moves the camera from the foot to the strings with room for the notes", { timeout: 23000 }, async (t) => {
  const canvasFrame = (page) => page.locator(".landing-instrument-stage canvas").evaluate((canvas) => canvas.toDataURL());
  const instrumentBounds = (page) => page.locator(".landing-instrument-stage canvas").evaluate((canvas) => {
    const { width, height } = canvas;
    const gl = canvas.getContext("webgl2");
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let left = width, right = -1, bottom = height, top = -1;
    for (let index = 0; index < width * height; index++) {
      if (pixels[index * 4 + 3] < 180) continue;
      const x = index % width;
      const y = Math.floor(index / width);
      left = Math.min(left, x);
      right = Math.max(right, x);
      bottom = Math.min(bottom, y);
      top = Math.max(top, y);
    }
    return { span: right - left + 1, inset: Math.min(left, bottom, width - right - 1, height - top - 1) };
  });

  const normal = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  t.after(() => normal.close());
  await normal.addInitScript(keepDrawingBuffer);
  const { page, errors } = await newPage(normal, "/#dan-tranh");
  const grid = page.locator(".landing-instrument-grid");
  await page.locator('[data-instrument="ready"]').waitFor();
  await grid.getByRole("img", { name: /Mô hình 3D đàn tranh 16 dây/ }).waitFor();
  assert.equal(await grid.locator(".landing-instrument-stage").evaluate((stage) => getComputedStyle(stage).backgroundImage), "none");
  assert.deepEqual(await page.locator("#dan-tranh h2, #dan-tranh h3").allTextContents(), [
    "Đàn tranh Việt Nam", "Bối cảnh lịch sử", "Cách chơi đàn tranh",
  ]);
  assert.equal(await grid.locator("figcaption").count(), 0);
  assert.ok(await grid.evaluate((el) => el.parentElement.offsetHeight - el.offsetHeight >= 200));
  const [anchor, travel] = await grid.evaluate((element) => {
    const track = element.parentElement;
    const chapter = element.closest("#dan-tranh");
    return [scrollY, track.getBoundingClientRect().top - chapter.getBoundingClientRect().top + track.offsetHeight - element.offsetHeight];
  });
  await scrollAt(page, anchor);
  const initial = await canvasFrame(page);
  const opening = await instrumentBounds(page);
  assert.ok(opening.span > 0 && opening.inset > 5, "The opening frames the whole instrument");
  assert.ok(await grid.locator(".landing-pluck-note").evaluateAll((notes) => notes.every((note) => !note.style.transform)));
  await scrollAt(page, anchor + travel - 10);
  await page.waitForFunction(() => [...document.querySelectorAll(".landing-pluck-note")].some((note) => Number(note.style.opacity) > 0.7));
  assert.notEqual(await canvasFrame(page), initial, "Scrolling down moves the camera into the strings");
  const close = await instrumentBounds(page);
  assert.ok(close.span > opening.span * 1.2 && close.inset > 5, "The close view enlarges the instrument with room around it");
  assert.ok(await grid.locator(".landing-instrument-stage").evaluate((stage) => {
    const bounds = stage.getBoundingClientRect();
    return [...stage.querySelectorAll(".landing-pluck-note")].filter((note) => Number(note.style.opacity) > 0).every((note) => {
      const box = note.getBoundingClientRect();
      return box.top >= bounds.top && box.bottom <= bounds.bottom && box.left >= bounds.left && box.right <= bounds.right;
    });
  }));
  await page.waitForFunction(() => {
    const notes = [...document.querySelectorAll(".landing-instrument-stage .landing-pluck-note")];
    return notes.length === 5 && notes.every((note) => note.style.transform && note.style.opacity === "0");
  });
  await scrollAt(page, anchor);
  await page.waitForFunction((frame) => document.querySelector(".landing-instrument-stage canvas").toDataURL() === frame, initial);
  const history = page.locator(".landing-history");
  await history.scrollIntoViewIfNeeded();
  assert.deepEqual(await history.locator("figcaption strong").allTextContents(), ["Sài Gòn, 1911", "Marseille, 1906"]);
  assert.deepEqual(await history.locator("img").evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
    return images.map((image) => image.naturalWidth);
  }), [1200, 500]);
  const techniques = page.locator("#cach-choi");
  const stage = techniques.locator(".landing-technique-stage");
  const leftCue = stage.locator('.landing-technique-cue[data-hand="left"]');
  assert.equal(await techniques.locator("canvas").count(), 1);
  await stage.scrollIntoViewIfNeeded();
  const notesAreFlying = () => [...document.querySelectorAll('#cach-choi [data-action="right"] .landing-pluck-note')]
    .some((note) => Number(note.style.opacity) > 0.65);
  await page.waitForFunction(notesAreFlying);
  const untouched = await leftCue.evaluate((cue) => cue.style.transform);
  await page.waitForFunction((restingContact) => {
    const cue = document.querySelector('#cach-choi [data-action="left"] .landing-technique-cue[data-hand="left"]');
    return cue && cue.style.transform !== restingContact;
  }, untouched);
  assert.equal(await techniques.getByRole("button").count(), 0);
  await scrollAt(page, anchor);
  await page.waitForFunction(() => !document.querySelector("#cach-choi [data-action]")
    && [...document.querySelectorAll("#cach-choi .landing-pluck-note")].every((note) => note.style.opacity === "0"));
  await stage.scrollIntoViewIfNeeded();
  await page.waitForFunction(notesAreFlying);

  const compact = await browser.newContext({ viewport: { width: 320, height: 720 }, reducedMotion: "reduce", isMobile: true });
  t.after(() => compact.close());
  await compact.addInitScript(keepDrawingBuffer);
  const { page: still, errors: stillErrors } = await newPage(compact, "/#dan-tranh");
  await still.locator('[data-instrument="ready"]').waitFor();
  assert.equal(await still.locator(".landing-instrument-copy").evaluate((el) => getComputedStyle(el).opacity), "1");
  const stillAnchor = await still.evaluate(() => window.scrollY);
  const staticFrame = await canvasFrame(still);
  await scrollAt(still, stillAnchor + 48);
  assert.equal(await canvasFrame(still), staticFrame, "Reduced motion keeps the camera fixed");
  assert.ok(await still.locator(".landing-pluck-note").evaluateAll((notes) => notes.every((note) => !note.style.transform)));
  const stillTechnique = still.locator(".landing-technique-stage");
  await stillTechnique.scrollIntoViewIfNeeded();
  await still.locator('.landing-technique-stage[data-technique="ready"]').waitFor();
  assert.equal(await still.locator("#cach-choi [data-action]").count(), 0);
  assert.ok(await stillTechnique.locator(".landing-pluck-note").evaluateAll((notes) => notes.every((note) => !note.style.transform)));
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
  const fallbackTechnique = fallback.locator(".landing-technique-stage");
  await fallbackTechnique.scrollIntoViewIfNeeded();
  await fallback.locator('.landing-technique-stage[data-technique="fallback"]').waitFor();
  assert.ok(await fallbackTechnique.locator("img").evaluate(async (img) => { await img.decode(); return img.naturalWidth === 1120; }));
  const diagram = fallback.locator(".landing-string-visual");
  await diagram.scrollIntoViewIfNeeded();
  await fallback.locator('.landing-string-visual[data-model="fallback"] .landing-string-body').waitFor();
  await fallback.getByRole("button", { name: "Hò C4" }).press("Enter");
  assert.equal(await diagram.locator('[data-active="true"]').getAttribute("data-note"), "Hò");
  await checkWidth(fallback);
  assert.deepEqual([...errors, ...stillErrors, ...fallbackErrors], []);
});

test("the sphere follows a selected crane and releases after the five flights", { timeout: 25000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  t.after(() => context.close());
  await context.addInitScript(() => { Math.random = () => 0.74; });
  const following = 3;
  const { page, errors } = await newPage(context, "/#viet-nam");
  const chapter = page.locator("#viet-nam");
  const canvas = chapter.locator("canvas");
  await chapter.locator('.atlas-frame[data-status="ready"]').waitFor();
  assert.equal(await chapter.getByText("Natural Earth").count(), 0);
  assert.equal(await chapter.locator(".atlas-frame").evaluate((frame) => getComputedStyle(frame).borderWidth), "0px");
  assert.ok(await canvas.evaluate((element) => {
    const canvasBox = element.getBoundingClientRect();
    const stage = element.closest(".atlas-sticky").getBoundingClientRect();
    return canvasBox.left === stage.left && canvasBox.top === stage.top
      && canvasBox.width === stage.width && canvasBox.height === stage.height
      && getComputedStyle(element).maskImage === "none";
  }));
  await page.waitForFunction(() => {
    const canvas = document.querySelector(".atlas-viewport canvas");
    return canvas.getContext("2d").getImageData(canvas.width / 16, canvas.height / 2, 1, 1).data[3] > 0;
  });
  assert.equal(await chapter.getAttribute("data-scene"), "map");
  await chapter.getByRole("img", { name: /Bản đồ Việt Nam.*Hoàng Sa.*Trường Sa.*Phú Quốc/ }).waitFor();
  const [start, travel] = await pinnedRange(chapter.locator(".atlas-sticky"));
  const faqTop = (page) => page.locator("#cau-hoi").evaluate((section) => section.getBoundingClientRect().top);
  const picker = chapter.getByRole("group", { name: "Chọn vị trí trên bản đồ" });
  await canvas.evaluate((element) => {
    const context = element.getContext("2d");
    const clear = context.clearRect.bind(context);
    const arc = context.arc.bind(context);
    const translate = context.translate.bind(context);
    const move = context.moveTo.bind(context);
    const begin = context.beginPath.bind(context);
    const stroke = context.stroke.bind(context);
    let pathStart;
    element.mapRadii = [];
    context.clearRect = (...args) => {
      element.mapRadii.push(0);
      element.cranes = [];
      element.radii = [];
      element.departures = [];
      clear(...args);
    };
    context.arc = (x, y, radius, ...angles) => {
      if (radius > 12) element.mapRadii[element.mapRadii.length - 1] = radius;
      element.radii.push(radius);
      arc(x, y, radius, ...angles);
    };
    context.translate = (x, y) => {
      element.cranes.push([x, y]);
      translate(x, y);
    };
    context.beginPath = () => { pathStart = undefined; begin(); };
    context.moveTo = (x, y) => {
      pathStart ??= [x, y];
      move(x, y);
    };
    context.stroke = (...args) => {
      if (context.getLineDash().length && pathStart) element.departures.push(pathStart);
      stroke(...args);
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
  const [width, height, offsetX, offsetY] = await canvas.evaluate((element) => {
    const view = element.parentElement;
    const area = view.getBoundingClientRect();
    const surface = element.getBoundingClientRect();
    return [view.clientWidth, view.clientHeight, area.left - surface.left, area.top - surface.top];
  });
  for (const [location, name] of [["hoang-sa", "Hoàng Sa"], ["truong-sa", "Trường Sa"], ["phu-quoc", "Phú Quốc"], ["vietnam", "Việt Nam"]]) {
    const button = picker.getByRole("button", { name, exact: true });
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    await chapter.getByRole("img", { name: new RegExp(`^Bản đồ ${name}\\.`) }).waitFor();
    await page.waitForFunction((radius) => {
      return Math.abs(document.querySelector(".atlas-viewport canvas").mapRadii.at(-1) - radius) < 1e-4;
    }, globeCamera(1, location, width, height).radius);
  }
  await chapter.getByRole("button", { name: "Xem năm châu" }).click();
  await chapter.getByRole("button", { name: "Về Việt Nam" }).waitFor();
  const finish = await page.evaluate(() => scrollY);
  assert.ok(start > 0 && finish > start && start + travel - finish > 100);
  const camera = followCrane(following, 1, width, height);
  camera.x += offsetX;
  camera.y += offsetY;
  const frame = () => canvas.evaluate((element) => ({ cranes: element.cranes, radii: element.radii, departures: element.departures }));
  const distance = ([x, y], point) => Math.hypot(x - point.x, y - point.y);
  const scrollFlight = (progress) => scrollAt(page, start + (finish - start) * progress);
  await scrollFlight(0.455);
  await page.locator('#viet-nam[data-scene="flight"]').waitFor();
  assert.ok(await faqTop(page) >= 900);
  await chapter.getByText("Châu Mỹ", { exact: true }).waitFor();
  const takeoff = await frame();
  assert.equal(takeoff.cranes.length, 5);
  assert.equal(takeoff.departures.length, 5);
  assert.ok(takeoff.departures.every(([x, y]) => x === takeoff.departures[0][0] && y === takeoff.departures[0][1]));
  assert.ok(takeoff.radii.includes(camera.radius));
  await scrollFlight(0.73);
  const midflight = await frame();
  assert.ok(midflight.radii.includes(camera.radius));
  assert.ok(distance(midflight.cranes.at(-1), camera) < camera.radius * 0.22);
  assert.notDeepEqual(midflight.departures, takeoff.departures);
  await scrollFlight(0.99);
  assert.equal(await chapter.getAttribute("data-scene"), "flight");
  await scrollAt(page, finish + 40);
  await chapter.getByRole("img", { name: /Châu Á.*Châu Âu.*Châu Phi.*Châu Mỹ.*Châu Đại Dương/ }).waitFor();
  assert.equal(await chapter.getAttribute("data-scene"), "world");
  const arrival = await frame();
  assert.ok(arrival.radii.includes(camera.radius));
  assert.ok(distance(arrival.cranes.at(-1), projectPoint(camera, continentDestinations[following].at)) < 1);
  assert.ok(await faqTop(page) >= 900);
  await scrollAt(page, start + travel + 100);
  assert.ok(await faqTop(page) < 900);
  await page.getByRole("navigation", { name: "Mục trên trang giới thiệu" }).getByRole("link", { name: "Câu hỏi" }).click();
  assert.equal(new URL(page.url()).hash, "#cau-hoi");
  await page.getByRole("heading", { name: "Trước khi luyện" }).waitFor();

  const mobile = await browser.newContext({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true });
  t.after(() => mobile.close());
  await mobile.addInitScript(() => { Math.random = () => 0.1; });
  const { page: compact, errors: compactErrors } = await newPage(mobile, "/#viet-nam");
  assert.equal(await compact.locator(".atlas-viewport canvas").evaluate((element) => element.clientWidth), 320);
  const [mobileStart, mobileTravel] = await pinnedRange(compact.locator(".atlas-sticky"));
  await scrollAt(compact, mobileStart + mobileTravel * 0.55);
  await compact.locator('#viet-nam[data-scene="flight"]').waitFor();
  assert.ok(await faqTop(compact) >= 720);
  await scrollAt(compact, mobileStart + mobileTravel * 0.93);
  await compact.locator('#viet-nam[data-scene="world"] .atlas-frame[data-status="ready"]').waitFor();
  await compact.getByText("Châu Á", { exact: true }).waitFor();
  assert.ok(await faqTop(compact) >= 720);
  await scrollAt(compact, mobileStart + mobileTravel + 80);
  assert.ok(await faqTop(compact) < 720);
  await compact.emulateMedia({ reducedMotion: "reduce" });
  await compact.goto(base + "/#viet-nam");
  await compact.locator('#viet-nam[data-scene="map"] .atlas-frame[data-status="ready"]').waitFor();
  assert.equal(await compact.locator(".atlas-sticky").evaluate((el) => getComputedStyle(el).position), "relative");
  await compact.getByRole("button", { name: "Xem năm châu" }).click();
  await compact.locator('#viet-nam[data-scene="world"]').waitFor();
  assert.ok(await compact.getByRole("button", { name: "Về Việt Nam" }).evaluate((button) => {
    const canvas = document.createElement("canvas");
    const paint = canvas.getContext("2d");
    paint.fillStyle = getComputedStyle(button).backgroundColor;
    paint.fillRect(0, 0, 1, 1);
    const [red, green, blue] = paint.getImageData(0, 0, 1, 1).data;
    return red > 200 && red > green && green > blue;
  }));
  await compact.getByRole("button", { name: "Về Việt Nam" }).click();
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
  await page.getByRole("heading", { name: "Thư viện bài tập" }).waitFor();
  assert.equal(await page.locator(".song-card").count(), 5);
  await checkWidth(page);
  const search = page.getByRole("searchbox", { name: "Tìm bài tập" });
  await search.fill("goi day");
  assert.equal(await page.locator(".song-card").count(), 1);
  await search.fill("không có bài này");
  await page.getByText("Không có bài tập nào khớp với “không có bài này”.").waitFor();
  await page.getByRole("button", { name: "Xóa từ khóa" }).click();
  await page.getByRole("link", { name: "Mở bài Gọi dây Hò" }).press("Enter");
  await page.waitForFunction(() => document.activeElement?.id === "main-content");
  assert.equal(await page.title(), "Bài tập | Luyện đàn tranh");
  await page.getByRole("combobox", { name: "Đoạn tập" }).selectOption("cau-1");
  await page.getByLabel("Tốc độ").selectOption("75");
  assert.equal(await page.locator(".measure").count(), 4);
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await page.locator('.score-note[aria-current="step"]').waitFor();
  assert.deepEqual(await page.evaluate(() => window.testMic.states()), []);
  await page.getByRole("button", { name: "Dừng nghe mẫu" }).click();
  await page.getByLabel("Nhạc cụ").selectOption("co-tranh");
  assert.equal(await page.getByRole("button", { name: "Tập với micro" }).isDisabled(), true);
  await page.getByText("Hò · A3", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await page.locator('.score-note[aria-current="step"]').waitFor();
  await page.getByRole("button", { name: "Dừng nghe mẫu" }).click();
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
  const openMic = page.getByRole("button", { name: "Bật và kiểm tra micro" });
  await openMic.click();
  await page.getByRole("alert").filter({ hasText: /Chưa có quyền micro/ }).waitFor();
  assert.equal(await openMic.isEnabled(), true);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new Error("Audio device error"));
  });
  await openMic.click();
  await page.getByRole("alert").filter({ hasText: "Không mở được micro. Kiểm tra kết nối micro rồi thử lại." }).waitFor();
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Tiến độ" }).click();
  await page.getByText("Chưa có lượt tập", { exact: true }).waitFor();
  await checkWidth(page);
  assert.deepEqual(errors, []);
});

test("mobile practice runs through synthetic microphone, calibration, live feedback and saved history", { timeout: 48000 }, async (t) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  t.after(() => context.close());
  await context.addInitScript(installSyntheticMic);
  const { page, errors } = await newPage(context, "/luyen/goi-day-ho?doan=cau-1&tocdo=75");
  await page.getByRole("button", { name: "Tập với micro" }).click();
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
  assert.equal(await page.getByRole("combobox", { name: "Đoạn tập" }).inputValue(), "cau-1");
  assert.equal(await page.getByLabel("Tốc độ").inputValue(), "75");

  const song = songs[0];
  const exercise = makeExercise(song, song.sections[1], 0.75, "dan-tranh");
  const tones = Object.fromEntries(exercise.targets.map(({ note, hz }, index) => [note.id, index === 0 ? hz * 1.104 : index === 2 ? null : hz]));
  await page.evaluate(({ notes, extra }) => window.testMic.follow('.score-note[aria-current="step"]', notes, extra), {
    notes: tones, extra: { note: exercise.targets[0].note.id, hz: 261.625565 },
  });
  await page.getByRole("button", { name: "Tập với micro" }).click();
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
  assert.equal(await page.getByRole("combobox", { name: "Đoạn tập" }).inputValue(), "cau-1");
  assert.equal(await page.getByLabel("Tốc độ").inputValue(), "75");
  await page.getByRole("button", { name: "Tập với micro" }).click();
  await page.getByText(/Đếm vào/).waitFor();
  await page.evaluate(() => window.testMic.disconnect());
  await page.getByText(/Micro đã ngắt/).waitFor();
  await page.getByRole("button", { name: "Tập với micro" }).click();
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
