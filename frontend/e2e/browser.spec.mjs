import assert from "node:assert/strict";
import { expect, test as baseTest } from "@playwright/test";
import { continentDestinations, followCrane, globeCamera, projectPoint } from "../src/features/landing/atlas/globe.ts";
import { songs } from "../src/features/songs/catalog.ts";
import { makeExercise } from "../src/features/practice/scoring.ts";

const test = baseTest.extend({
  newContext: async ({ browser, baseURL }, use) => {
    const contexts = [];
    try {
      await use(async (options, guide = false, signedIn = true) => {
        const context = await browser.newContext({ baseURL, ...options });
        await stubAuth(context, signedIn);
        if (!guide) await context.addInitScript(() => {
          for (const name of ["library", "practice", "microphone"]) localStorage.setItem(`luyen-tranh.guide.${name}.v1`, "done");
        });
        contexts.push(context);
        return context;
      });
    } finally {
      await Promise.all(contexts.map((context) => context.close()));
    }
  },
});

async function stubAuth(context, signedIn, storageKey = "luyen-tranh.auth.session") {
  const user = { id: "be16220a-21c1-4ca6-b7a9-c6e70e9e47d7", aud: "authenticated", email: "ban@example.com",
    app_metadata: {}, user_metadata: {}, created_at: "2026-12-08T00:00:00.000Z" };
  const session = { access_token: "verified-test-token", refresh_token: "test-refresh-token", token_type: "bearer",
    expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, user };
  let password = "LuyenTranh-test-original";
  await context.route("**/__test-auth/**", async (route) => {
    const request = route.request();
    const endpoint = new URL(request.url()).pathname.split("/").at(-1);
    if (endpoint === "signup") {
      const data = request.postDataJSON();
      user.user_metadata = data.data;
      password = data.password;
      return route.fulfill({ json: user });
    }
    if (endpoint === "recover" || endpoint === "resend") return route.fulfill({ json: {} });
    if (endpoint === "token") return request.postDataJSON().password === password
      ? route.fulfill({ json: session }) : route.fulfill({ status: 400, json: { code: "invalid_credentials" } });
    if (endpoint === "verify") return request.postDataJSON().token === "123456"
      ? route.fulfill({ json: session }) : route.fulfill({ status: 403, json: { msg: "Invalid code" } });
    if (endpoint === "logout") return route.fulfill({ status: 204 });
    if (endpoint === "user" && request.headers().authorization === `Bearer ${session.access_token}`) {
      if (request.method() === "PUT") {
        const data = request.postDataJSON();
        if (data.current_password !== undefined && data.current_password !== password) {
          return route.fulfill({
            status: 400,
            headers: { "x-supabase-api-version": "2024-01-01" },
            json: { code: "current_password_invalid" },
          });
        }
        if (data.password !== undefined) password = data.password;
        if (data.data) Object.assign(user.user_metadata, data.data);
      }
      return route.fulfill({ json: user });
    }
    return route.fulfill({ status: 401, json: { msg: "Sign in first" } });
  });
  if (signedIn) await context.addInitScript(({ storageKey, session }) => {
    localStorage.setItem(storageKey, JSON.stringify(session));
  }, { storageKey, session });
}

async function newPage(context, path = "/") {
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (entry) => {
    if (entry.type() === "error") errors.push(entry.text());
  });
  const response = await page.goto(path);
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

function installSyntheticMic(initialUsb = false) {
  const tracks = [];
  const builtIn = "synthetic-luyen-tranh-test-mic";
  const usb = "synthetic-luyen-tranh-test-usb";
  let usbConnected = initialUsb;
  let permitted = false;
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
  navigator.mediaDevices.enumerateDevices = async () => permitted ? [
    { kind: "audioinput", deviceId: builtIn, label: "Micro mô phỏng" },
    ...(usbConnected ? [{ kind: "audioinput", deviceId: usb, label: "Card thu âm USB mô phỏng" }] : []),
  ] : [];
  navigator.mediaDevices.getUserMedia = async ({ audio }) => {
    const deviceId = audio.deviceId?.exact ?? builtIn;
    if (deviceId !== builtIn && !(usbConnected && deviceId === usb)) {
      throw new DOMException("Selected input is unavailable", "OverconstrainedError");
    }
    if (context) await context.close();
    context = new AudioContext();
    destination = context.createMediaStreamDestination();
    const floor = context.createConstantSource();
    floor.offset.value = 0.0002;
    floor.connect(destination);
    floor.start();
    const track = destination.stream.getAudioTracks()[0];
    const originalSettings = track.getSettings.bind(track);
    track.getSettings = () => ({ ...originalSettings(), deviceId });
    tracks.push(track);
    permitted = true;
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
    inputs: () => tracks.map((track) => track.getSettings().deviceId),
    setUsb(connected) {
      usbConnected = connected;
      navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
    },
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

test("landing anchors scroll smoothly, respect reduced motion and open the library", async ({ newContext }) => {
  const context = await newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  const { page, errors } = await newPage(context);
  await page.getByRole("heading", { name: "Tự tập đàn tranh" }).waitFor();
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
  assert.match(await page.locator(".landing-hero h1").evaluate((title) => getComputedStyle(title).fontFamily), /^"?Inter"?[, ]/);
  assert.ok(await page.locator(".landing-lesson > img").evaluateAll((images) =>
    images.length === 3 && images.every((image) => image.clientWidth / image.clientHeight > 2)));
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
  const score = page.locator(".landing-score-board");
  const notes = score.getByRole("list", { name: "Năm ký hiệu đàn tranh" }).getByRole("listitem");
  const guide = score.locator(".landing-string-guide");
  const strings = guide.locator(".landing-guide-string");
  const highlights = guide.locator(".landing-guide-pluck");
  const activeString = guide.locator('.landing-guide-pluck[data-active="true"]');
  const noteDepths = () => notes.evaluateAll((items) => items.map((note) => new DOMMatrixReadOnly(getComputedStyle(note).transform).m43));
  const facingFront = () => score.evaluate((board) => new DOMMatrixReadOnly(getComputedStyle(board).transform).isIdentity);
  const [scoreStart, scoreTravel] = await pinnedRange(page.locator(".landing-project"));
  assert.ok(scoreTravel > 0);
  const names = ["Hò", "Xự", "Xang", "Xê", "Cống"];
  assert.deepEqual(await notes.locator("strong").allTextContents(), names);
  assert.deepEqual(await notes.locator("span").allTextContents(), ["C4", "D4", "F4", "G4", "A4"]);
  assert.equal(await strings.count(), 16);
  assert.deepEqual(await strings.evaluateAll((items) => items.flatMap((wire, index) => wire.firstElementChild ? [index] : [])), [5, 6, 7, 8, 9]);
  assert.equal(await facingFront(), false);
  await scrollAt(page, scoreStart + scoreTravel * 0.135);
  const ringing = guide.locator(".landing-guide-string[data-ringing]");
  await ringing.locator('[data-note="Hò"]').waitFor();
  await page.waitForFunction(() => {
    const note = document.querySelector(".landing-guide-string[data-ringing] .landing-guide-flying-note");
    const wave = document.querySelector(".landing-guide-wave");
    return note && Number(getComputedStyle(note).opacity) > 0.45
      && wave.getContext("2d").getImageData(0, 0, wave.width, wave.height).data.some((value, index) => index % 4 === 3 && value > 20);
  });
  await ringing.first().waitFor({ state: "detached" });
  assert.equal(await guide.locator(".landing-guide-flying-note").first().evaluate((note) => getComputedStyle(note).opacity), "0");
  await scrollAt(page, scoreStart + scoreTravel * 0.42);
  const lift = await noteDepths();
  assert.ok(lift[0] > lift[1] && lift[1] > lift[2] && lift[2] > 0 && lift[3] === 0 && lift[4] === 0);
  assert.deepEqual(await highlights.evaluateAll((items) => items.map((wire) => Number(getComputedStyle(wire).opacity) > 0)), [true, true, true, false, false]);
  await scrollAt(page, Math.ceil(scoreStart + scoreTravel));
  assert.equal(await facingFront(), true);
  assert.ok((await noteDepths()).every((depth) => depth > 0));
  for (const [index, name] of names.entries()) {
    const button = notes.nth(index).getByRole("button");
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    assert.equal(await activeString.getAttribute("data-note"), name);
  }
  await notes.last().getByRole("button").press("Enter");
  assert.equal(await activeString.count(), 0);
  await scrollAt(page, Math.floor(scoreStart));
  assert.deepEqual(await noteDepths(), [0, 0, 0, 0, 0]);

  const walkthrough = page.getByRole("region", { name: "Cách luyện từng đoạn", exact: true });
  const preview = walkthrough.getByRole("region", { name: "Minh họa bước luyện" });
  await preview.getByRole("heading", { name: "Gọi dây Hò" }).waitFor();
  await walkthrough.getByText("Hiệu chỉnh micro", { exact: true }).click();
  await preview.getByText("Nhịp 1 / 8", { exact: true }).waitFor();
  await walkthrough.getByRole("radio", { name: "Hiệu chỉnh micro" }).press("ArrowDown");
  assert.equal(await walkthrough.getByRole("radio", { name: "Tập với micro" }).isChecked(), true);
  await preview.getByText("Tập lại ô 2 · Nốt Xang", { exact: true }).waitFor();

  await navigation.getByRole("link", { name: "Đàn tranh", exact: true }).click();
  await page.locator('.landing-nav a[href="#dan-tranh"][aria-current="location"]').waitFor();
  await page.getByRole("heading", { name: "Đàn tranh Việt Nam" }).waitFor();
  assert.deepEqual(await page.locator(".landing-history ol li time").evaluateAll((dates) => dates.map((date) => date.dateTime)), ["1906", "1911", "2013"]);
  assert.equal(new URL(page.url()).hash, "#dan-tranh");

  await page.setViewportSize({ width: 781, height: 690 });
  await checkWidth(page);
  await page.setViewportSize({ width: 320, height: 720 });
  const demoTop = await page.locator(".landing-project-demo").evaluate((demo) => scrollY + demo.getBoundingClientRect().top);
  await scrollAt(page, demoTop - 470);
  assert.deepEqual(await noteDepths(), [0, 0, 0, 0, 0]);
  await checkWidth(page);
  await scrollAt(page, demoTop - 210);
  assert.ok((await noteDepths()).every((depth) => depth > 0));
  await checkWidth(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), "auto");
  assert.equal(await page.locator(".landing-hero h1").evaluate((title) => getComputedStyle(title).animationName), "none");
  await scrollAt(page, 0);
  assert.equal(await facingFront(), true);
  assert.ok((await noteDepths()).every((depth) => depth > 0));
  await walkthrough.getByText("Nghe mẫu", { exact: true }).click();
  await preview.getByRole("heading", { name: "Gọi dây Hò" }).waitFor();
  assert.equal(await preview.locator(".landing-walkthrough-paper").evaluate((paper) => getComputedStyle(paper).animationName), "none");
  await checkWidth(page);
  await navigation.getByRole("link", { name: "Câu hỏi" }).click();
  assert.equal(new URL(page.url()).hash, "#cau-hoi");
  await page.getByRole("heading", { name: "Chuẩn bị micro" }).waitFor();
  await page.getByText("Cổ tranh dùng được không?", { exact: true }).click();
  await page.getByText(/Tính năng Tập với micro dành cho đàn tranh/).waitFor();
  const footer = page.getByRole("contentinfo");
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
  await footer.getByRole("link", { name: "Chọn bài tập" }).click();
  await page.locator(".song-card").first().waitFor();
  assert.equal(new URL(page.url()).pathname, "/thu-vien");
  assert.deepEqual([...errors, ...deepLinkErrors], []);
});

test("project introduction links to the historical context on a narrow screen", async ({ newContext }) => {
  const context = await newContext({ viewport: { width: 320, height: 800 }, reducedMotion: "reduce" }, false, false);
  const { page, errors } = await newPage(context);
  await page.getByRole("link", { name: "Dự án", exact: true }).click();
  await expect(page).toHaveURL(/\/gioi-thieu$/);
  await expect(page.getByRole("heading", { name: "Một chỗ để tự luyện đàn tranh" })).toBeVisible();
  await checkWidth(page);

  await page.getByRole("link", { name: "Xem bối cảnh lịch sử" }).click();
  await expect(page).toHaveURL(/\/#boi-canh-lich-su$/);
  const history = page.getByRole("region", { name: "Bối cảnh lịch sử" });
  await expect(history).toBeInViewport();
  await expect(history.getByRole("heading", { name: "Đàn tranh trong đờn ca tài tử" })).toBeVisible();
  await expect(history.locator("img")).toHaveCount(2);
  await checkWidth(page);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const boxes = await history.getByRole("listitem").evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().toJSON()));
    assert.equal(boxes.length, 3);
    assert.ok(boxes.every((box) => box.left >= 0 && box.right <= width));
    for (const [index, box] of boxes.slice(1).entries()) {
      const previous = boxes[index];
      assert.ok(width > 780
        ? box.top === previous.top && box.left >= previous.right
        : box.left === previous.left && box.top >= previous.bottom);
    }
  }
  assert.deepEqual(errors, []);
});

test("scroll moves the camera from the foot to the strings with room for the notes", async ({ newContext }) => {
  function keepDrawingBuffer() {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return getContext.call(this, type, type === "webgl2" ? { ...options, preserveDrawingBuffer: true } : options);
    };
  }
  const canvasFrame = (page) => page.locator(".landing-instrument-stage canvas").evaluate((canvas) => canvas.toDataURL());

  const normal = await newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
  await normal.addInitScript(keepDrawingBuffer);
  const { page, errors } = await newPage(normal, "/#dan-tranh");
  const grid = page.locator(".landing-instrument-grid");
  await page.locator('[data-instrument="ready"]').waitFor();
  await grid.getByRole("img", { name: /Mô hình 3D đàn tranh 16 dây/ }).waitFor();
  assert.equal(await grid.locator(".landing-instrument-stage").evaluate((stage) => getComputedStyle(stage).backgroundImage), "none");
  assert.deepEqual(await page.locator("#dan-tranh h2, #dan-tranh h3").allTextContents(), [
    "Đàn tranh Việt Nam", "Đàn tranh trong đờn ca tài tử", "Cách chơi đàn tranh",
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
  assert.ok(await grid.locator(".landing-pluck-note").evaluateAll((notes) => notes.every((note) => !note.style.transform)));
  await Promise.all([
    page.waitForFunction(() => [...document.querySelectorAll(".landing-instrument-stage .landing-pluck-note")]
      .some((note) => Number(note.style.opacity) > 0.7)),
    scrollAt(page, anchor + travel - 10),
  ]);
  assert.notEqual(await canvasFrame(page), initial, "Scrolling down moves the camera into the strings");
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
  await expect(history.getByRole("heading", { level: 4 })).toHaveText(["Marseille", "Sài Gòn", "UNESCO ghi danh"]);
  await expect(history.locator('a[href^="https://commons.wikimedia.org/wiki/File:"]')).toHaveCount(2);
  await expect(history.locator('a[href^="https://ich.unesco.org/"][href$="-00733"]')).toHaveCount(1);
  assert.deepEqual(await history.locator("img").evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
    return images.map((image) => image.naturalWidth);
  }), [500, 1200]);
  const techniques = page.locator("#cach-choi");
  const right = techniques.locator(".landing-technique-stage").first();
  await right.scrollIntoViewIfNeeded();
  const leftCanvas = techniques.getByRole("img", { name: /3D tay trái/ });
  // Load both scenes before observing their one-shot animations.
  await Promise.all([right.getByRole("img").waitFor(), leftCanvas.waitFor()]);
  await scrollAt(page, anchor);
  const leftResting = await leftCanvas.evaluate((canvas) => canvas.toDataURL());
  const noteIsFlying = () => [...document.querySelectorAll("#cach-choi .landing-pluck-note")]
    .some((note) => Number(note.style.opacity) > 0.65);
  await Promise.all([
    page.waitForFunction(noteIsFlying),
    page.waitForFunction((restingFrame) => document.querySelector("#cach-choi figure:last-child canvas").toDataURL() !== restingFrame, leftResting),
    right.scrollIntoViewIfNeeded(),
  ]);
  assert.equal(await techniques.getByRole("button").count(), 0);
  await scrollAt(page, anchor);
  await page.waitForFunction(() => [...document.querySelectorAll("#cach-choi .landing-pluck-note")]
    .every((note) => note.style.opacity === "0"));
  await Promise.all([page.waitForFunction(noteIsFlying), right.scrollIntoViewIfNeeded()]);

  const compact = await newContext({ viewport: { width: 320, height: 720 }, reducedMotion: "reduce", isMobile: true });
  await compact.addInitScript(keepDrawingBuffer);
  const { page: still, errors: stillErrors } = await newPage(compact, "/#dan-tranh");
  await still.locator('[data-instrument="ready"]').waitFor();
  assert.equal(await still.locator(".landing-instrument-copy").evaluate((el) => getComputedStyle(el).opacity), "1");
  const stillAnchor = await still.evaluate(() => window.scrollY);
  const staticFrame = await canvasFrame(still);
  await scrollAt(still, stillAnchor + 48);
  assert.equal(await canvasFrame(still), staticFrame, "Reduced motion keeps the camera fixed");
  assert.ok(await still.locator(".landing-pluck-note").evaluateAll((notes) => notes.every((note) => !note.style.transform)));
  const stillTechnique = still.locator(".landing-technique-stage").first();
  await stillTechnique.scrollIntoViewIfNeeded();
  await stillTechnique.locator("canvas").waitFor();
  assert.equal(await stillTechnique.locator("canvas").evaluate((canvas) => getComputedStyle(canvas).animationName), "none");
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
  const fallbackTechnique = fallback.locator(".landing-technique-stage").first();
  await fallbackTechnique.scrollIntoViewIfNeeded();
  await fallback.locator('.landing-technique-stage[data-technique="fallback"]').first().waitFor();
  assert.ok(await fallbackTechnique.locator("img").evaluate(async (img) => { await img.decode(); return img.naturalWidth === 960; }));
  await checkWidth(fallback);
  assert.deepEqual([...errors, ...stillErrors, ...fallbackErrors], []);
});

test("the sphere follows a selected crane and releases after the five flights", async ({ newContext }) => {
  const context = await newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "no-preference" });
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

  const mobile = await newContext({ viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true });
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
  await compact.goto("/#viet-nam");
  await compact.locator('#viet-nam[data-scene="map"] .atlas-frame[data-status="ready"]').waitFor();
  assert.equal(await compact.locator(".atlas-sticky").evaluate((el) => getComputedStyle(el).position), "relative");
  await compact.getByRole("button", { name: "Xem năm châu" }).click();
  await compact.locator('#viet-nam[data-scene="world"]').waitFor();
  await compact.getByRole("button", { name: "Về Việt Nam" }).click();
  await compact.getByRole("group", { name: "Chọn vị trí trên bản đồ" }).getByRole("button", { name: "Phú Quốc" }).click();
  await compact.getByRole("img", { name: /^Bản đồ Phú Quốc/ }).waitFor();
  await checkWidth(compact);
  assert.deepEqual([...errors, ...compactErrors], []);
});

test("desktop catalog, accent-insensitive search, tempo, sample and instrument preview", async ({ newContext }) => {
  const context = await newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(installSyntheticMic);
  const { page, errors } = await newPage(context, "/thu-vien");
  await page.getByRole("heading", { name: "Bài tập đàn tranh" }).waitFor();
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
  assert.equal(await page.getByRole("button", { name: "Tập với micro" }).isDisabled(), true);
  await page.getByText("Hò · A3", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Nghe mẫu" }).click();
  await page.locator('.score-note[aria-current="step"]').waitFor();
  await page.getByRole("button", { name: "Dừng mẫu" }).click();
  assert.deepEqual(errors, []);
});

test("renamed storage preserves sessions and practice preferences", async ({ context }) => {
  await stubAuth(context, true, "dtlps.auth.session");
  await context.addInitScript(() => {
    localStorage.setItem("dtlps.attempt.v1.saved", "{}");
    localStorage.setItem("dtlps.guide.library.v1", "done");
    localStorage.setItem("dtlps.calibration.v1.saved", '{"offset":45}');
    localStorage.setItem("dtlps.audio-input.v1", '"old-mic"');
    localStorage.setItem("luyen-tranh.audio-input.v1", '"current-mic"');
  });

  const { page } = await newPage(context, "/thu-vien");
  await expect(page.getByRole("heading", { name: "Bài tập đàn tranh", exact: true })).toBeVisible();
  const stored = await page.evaluate(() => ({
    session: JSON.parse(localStorage.getItem("luyen-tranh.auth.session"))?.user.email,
    progress: localStorage.getItem("luyen-tranh.attempt.v1.saved"),
    guide: localStorage.getItem("luyen-tranh.guide.library.v1"),
    calibration: localStorage.getItem("luyen-tranh.calibration.v1.saved"),
    mic: localStorage.getItem("luyen-tranh.audio-input.v1"),
    legacy: Object.keys(localStorage).filter((key) => key.startsWith("dtlps.")),
  }));
  assert.deepEqual(stored, {
    session: "ban@example.com",
    progress: "{}",
    guide: "done",
    calibration: '{"offset":45}',
    mic: '"current-mic"',
    legacy: [],
  });
});

test("verified accounts can open the library and the requested lesson", async ({ newContext }) => {
  const context = await newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }, false, false);
  const lesson = "/luyen/goi-day-ho?doan=cau-1&tocdo=75";
  const library = "/thu-vien?nguon=link";
  const { page, errors } = await newPage(context, lesson);
  await expect(page).toHaveURL(/\/dang-nhap\?/);
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
  await checkWidth(page);
  const email = page.getByRole("textbox", { name: "Email" });
  await email.fill("email-sai");
  const signIn = page.getByRole("button", { name: "Đăng nhập", exact: true });
  await signIn.click();
  assert.equal(await email.evaluate((input) => input.validity.typeMismatch), true);
  await page.getByRole("link", { name: "Đăng ký", exact: true }).click();
  await expect(page).toHaveURL(/\/dang-ky\?/);
  await expect(email).toHaveValue("");
  await page.setViewportSize({ width: 1536, height: 704 });
  await expect(page.getByRole("link", { name: "Đăng nhập", exact: true })).toBeInViewport({ ratio: 1 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), 704);
  await page.setViewportSize({ width: 320, height: 720 });
  await checkWidth(page);
  await email.fill("ban@example.com");
  await page.getByRole("textbox", { name: "Tên người dùng" }).fill("Bạn tập đàn");
  const password = page.getByLabel("Mật khẩu", { exact: true });
  const confirm = page.getByLabel("Nhập lại mật khẩu", { exact: true });
  await password.fill("LuyenTranh-test-original");
  await page.getByRole("button", { name: "Hiện mật khẩu", exact: true }).click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(confirm).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Ẩn mật khẩu", exact: true }).click();
  await page.getByRole("button", { name: "Hiện mật khẩu nhập lại" }).click();
  await expect(confirm).toHaveAttribute("type", "text");
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Ẩn mật khẩu nhập lại" }).click();
  await confirm.fill("wrong password");
  await confirm.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Mật khẩu nhập lại chưa khớp.");
  await confirm.fill("LuyenTranh-test-original");
  await confirm.press("Enter");
  const code = page.getByRole("textbox", { name: "Mã xác nhận" });
  await code.fill("000000");
  await code.press("Enter");
  await expect(page.getByRole("alert")).toHaveText(/Không xác nhận được mã/);
  await expect(page.getByRole("button", { name: "Nghe mẫu" })).toHaveCount(0);
  await code.fill("123456");
  await code.press("Enter");
  await expect(page).toHaveURL(`${new URL(page.url()).origin}${lesson}`);
  await expect(page.getByRole("button", { name: "Nghe mẫu" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Nghe mẫu" })).toBeVisible();
  await page.getByRole("link", { name: "Tài khoản", exact: true }).click();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/dang-nhap\?/);
  await page.goto(library);
  await expect(page).toHaveURL(/\/dang-nhap\?/);
  assert.equal(new URL(page.url()).searchParams.get("ve"), library);
  await expect(page.getByRole("heading", { name: "Bài tập đàn tranh" })).toHaveCount(0);
  await email.fill("ban@example.com");
  await password.fill("wrong password");
  await signIn.click();
  await expect(page.getByRole("alert")).toHaveText(/Chưa đăng nhập được/);
  await page.getByRole("button", { name: "Đặt lại mật khẩu" }).click();
  await email.fill("ban@example.com");
  await page.getByRole("button", { name: "Gửi mã xác nhận" }).click();
  await code.fill("123456");
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("LuyenTranh-test-updated");
  await page.getByRole("button", { name: "Lưu mật khẩu" }).click();
  await expect(page.getByRole("status")).toHaveText(/Đã đặt mật khẩu/);
  await email.fill("ban@example.com");
  await password.fill("LuyenTranh-test-updated");
  await signIn.click();
  await expect(page).toHaveURL(`${new URL(page.url()).origin}${library}`);
  await expect(page.getByRole("heading", { name: "Bài tập đàn tranh" })).toBeVisible();
  assert.deepEqual(errors.filter((error) => !/40[03] \((Forbidden|Bad Request)\)/.test(error)), []);
});

test("account settings need login and let users edit their profile and password", async ({ newContext }) => {
  const context = await newContext({ viewport: { width: 320, height: 720 } }, false, false);
  const { page, errors } = await newPage(context, "/tai-khoan");
  await expect(page).toHaveURL(/\/dang-nhap\?/);
  assert.equal(new URL(page.url()).searchParams.get("ve"), "/tai-khoan");
  const email = page.getByLabel("Email", { exact: true });
  const loginPassword = page.getByLabel("Mật khẩu", { exact: true });
  const signIn = page.getByRole("button", { name: "Đăng nhập", exact: true });
  await email.fill("ban@example.com");
  await loginPassword.fill("LuyenTranh-test-original");
  await signIn.click();
  await expect(page).toHaveURL(/\/tai-khoan$/);
  await checkWidth(page);
  await expect(page.getByLabel("Email đăng nhập")).toHaveValue("ban@example.com");
  const name = page.getByLabel("Tên người dùng");
  const bio = page.getByLabel("Giới thiệu bản thân");
  await name.fill("Người tập đàn");
  await bio.fill("Đang tập dây Hò");
  await page.getByRole("button", { name: "Lưu trang cá nhân" }).click();
  await expect(page.getByRole("status")).toHaveText("Đã lưu trang cá nhân.");
  await page.reload();
  await expect(name).toHaveValue("Người tập đàn");
  await expect(bio).toHaveValue("Đang tập dây Hò");

  const currentPassword = page.getByLabel("Mật khẩu hiện tại", { exact: true });
  const newPassword = page.getByLabel("Mật khẩu mới", { exact: true });
  const confirmation = page.getByLabel("Nhập lại mật khẩu mới", { exact: true });
  const savePassword = page.getByRole("button", { name: "Lưu mật khẩu" });
  await currentPassword.fill("wrong password");
  await newPassword.fill("LuyenTranh-test-new");
  await confirmation.fill("another password");
  await savePassword.click();
  await expect(page.getByRole("alert")).toHaveText("Mật khẩu nhập lại chưa khớp.");
  await confirmation.fill("LuyenTranh-test-new");
  await savePassword.click();
  await expect(page.getByRole("alert")).toHaveText("Mật khẩu hiện tại chưa đúng.");
  await currentPassword.fill("LuyenTranh-test-original");
  await savePassword.click();
  await expect(page.getByRole("status")).toHaveText("Đã đổi mật khẩu.");
  await expect(newPassword).toHaveValue("");
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/dang-nhap\?/);
  await email.fill("ban@example.com");
  await loginPassword.fill("LuyenTranh-test-original");
  await signIn.click();
  await expect(page.getByRole("alert")).toHaveText(/Chưa đăng nhập được/);
  await loginPassword.fill("LuyenTranh-test-new");
  await signIn.click();
  await expect(page).toHaveURL(/\/tai-khoan$/);
  assert.deepEqual(errors.filter((error) => !error.includes("400 (Bad Request)")), []);
});

test("first visit spotlights the next control, traps focus and can be replayed", async ({ newContext }, testInfo) => {
  const context = await newContext({ viewport: { width: 320, height: 720 }, hasTouch: true, isMobile: true }, true);
  await context.addInitScript(installSyntheticMic);
  const { page, errors } = await newPage(context, "/thu-vien");
  let dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Mở bài tập đầu tiên" }).waitFor();
  const anchor = await page.locator("#guide-open-lesson").boundingBox();
  const hole = await dialog.locator(".guide-hole").boundingBox();
  assert.ok(anchor && hole && Math.abs(hole.y - anchor.y) <= 5 && hole.width >= anchor.width);
  await page.keyboard.press("Tab");
  assert.equal(await dialog.evaluate((node) => node.contains(document.activeElement)), true);
  await page.screenshot({ path: testInfo.outputPath("guide-library.png") });
  await dialog.getByRole("button", { name: "Mở bài này", exact: true }).click();
  await dialog.getByRole("heading", { name: "Chọn đoạn tập", exact: true }).waitFor();
  await dialog.locator(".guide-hole").click();
  await dialog.getByRole("heading", { name: "Nghe mẫu", exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.reload();
  assert.equal(await dialog.count(), 0);
  await page.getByRole("button", { name: "Hướng dẫn", exact: true }).click();
  await dialog.getByRole("heading", { name: "Chọn đoạn tập", exact: true }).waitFor();
  await dialog.getByRole("button", { name: "Bỏ qua" }).click();
  await page.getByRole("button", { name: "Tập với micro" }).click();
  await dialog.getByRole("heading", { name: "Kiểm tra tín hiệu trước" }).waitFor();
  await page.waitForFunction(() => {
    const card = document.querySelector(".guide-card")?.getBoundingClientRect();
    const target = document.querySelector("#guide-mic-check")?.getBoundingClientRect();
    const spotlight = document.querySelector(".guide-hole")?.getBoundingClientRect();
    return card && target && spotlight && card.top >= 0 && card.bottom <= innerHeight
      && target.top > 0 && target.bottom < innerHeight && Math.abs(target.top - spotlight.top) <= 5;
  });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await page.screenshot({ path: testInfo.outputPath("guide-microphone.png") });
  await dialog.getByRole("button", { name: "Bật và kiểm tra micro", exact: true }).click();
  await page.getByRole("button", { name: "Tắt micro", exact: true }).waitFor();
  await page.getByRole("button", { name: "Tắt micro", exact: true }).click();
  assert.deepEqual(errors, []);
});

test("microphone denial preserves navigation and allows retry", async ({ newContext }) => {
  const context = await newContext({ viewport: { width: 320, height: 720 } });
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

test("mobile practice keeps the chosen USB input through calibration and scoring", async ({ newContext }) => {
  const context = await newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await context.addInitScript(installSyntheticMic, true);
  const { page, errors } = await newPage(context, "/luyen/goi-day-ho?doan=cau-1&tocdo=75");
  await page.getByRole("button", { name: "Tập với micro" }).click();
  await page.getByRole("button", { name: "Bật và kiểm tra micro" }).click();
  await page.getByRole("combobox", { name: "Nguồn thu" }).selectOption({ label: "Card thu âm USB mô phỏng" });
  const calibrate = page.getByRole("button", { name: "Hiệu chỉnh 8 nhịp" });
  await calibrate.waitFor();
  await page.waitForFunction(() => window.testMic.ready());
  await page.getByRole("button", { name: "Nghe Xự D4" }).click();
  await expect(page.getByRole("button", { name: "Nghe Xự D4" })).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.testMic.pluck(293.664768));
  await expect(page.getByText(/Đúng cao độ Xự/)).toBeVisible();
  await page.getByRole("button", { name: "Nghe Hò C4" }).click();
  await page.evaluate(() => window.testMic.pluck(261.625565));
  await page.getByText("Đã nhận nốt", { exact: true }).waitFor();
  await page.evaluate(() => window.testMic.follow('.beat-dots [aria-current="step"]'));
  await calibrate.click();
  await page.getByText(/Đã hiệu chỉnh ·/).waitFor({ timeout: 14000 });
  assert.deepEqual(await page.evaluate(() => window.testMic.states()), ["ended", "ended"]);
  assert.deepEqual(await page.evaluate(() => window.testMic.inputs()), ["synthetic-luyen-tranh-test-mic", "synthetic-luyen-tranh-test-usb"]);
  await page.getByRole("link", { name: "Quay lại bài tập" }).click();
  assert.equal(await page.getByLabel("Đoạn tập").inputValue(), "cau-1");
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
  await page.getByText("Gảy theo nốt sáng", { exact: true }).waitFor();
  await context.setOffline(true);
  await page.locator(".score-note.needs-review").first().waitFor();
  await page.getByRole("heading", { name: "Kết quả lượt tập" }).waitFor({ timeout: 15000 });
  await checkWidth(page);
  await page.locator(".mistakes summary").click();
  assert.ok(await page.locator(".mistakes li").count() >= 2);
  assert.deepEqual(await page.evaluate(() => window.testMic.states()), ["ended", "ended", "ended"]);
  assert.equal(await page.evaluate(() => window.testMic.inputs().at(-1)), "synthetic-luyen-tranh-test-usb");

  const history = await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("luyen-tranh.attempt.v1.")).map((key) => JSON.parse(localStorage.getItem(key))));
  assert.equal(history.length, 1);
  assert.equal(history[0].total, exercise.targets.length);
  assert.equal(history[0].missed, 1);
  assert.equal(history[0].extras, 1);
  assert.equal(history[0].pitchCorrect, exercise.targets.length - 2);
  assert.equal(history[0].rhythmCorrect, exercise.targets.length - 1);
  await context.setOffline(false);
  await page.getByRole("link", { name: "Xem tiến độ" }).click();
  await expect(page.locator(".history-row")).toHaveCount(1);
  const plan = page.getByRole("region", { name: "Lộ trình luyện tập" });
  await expect(plan.getByText(/Ưu tiên cao độ/)).toBeVisible();
  await expect(plan.getByRole("link")).toHaveAttribute("href", /doan=cau-1.*tocdo=75/);
  await page.reload();
  await expect(page.locator(".history-row")).toHaveCount(1);
  await page.getByRole("link", { name: "Tập lại" }).click();
  assert.equal(await page.getByLabel("Đoạn tập").inputValue(), "cau-1");
  assert.equal(await page.getByLabel("Tốc độ").inputValue(), "75");
  await page.getByRole("button", { name: "Tập với micro" }).click();
  await page.getByText(/Đếm vào/).waitFor();
  await page.evaluate(() => {
    window.testMic.disconnect();
    window.testMic.setUsb(false);
  });
  await page.getByText(/Micro đã ngắt/).waitFor();
  const openings = await page.evaluate(() => window.testMic.inputs().length);
  await page.getByRole("button", { name: "Tập với micro" }).click();
  await page.getByText(/Không tìm thấy nguồn thu đã chọn/).waitFor();
  assert.equal(await page.evaluate(() => window.testMic.inputs().length), openings);
  await page.evaluate(() => window.testMic.setUsb(true));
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
  await expect(page.locator(".history-row")).toHaveCount(1);
  await checkWidth(page);
  assert.deepEqual(errors, []);
});
