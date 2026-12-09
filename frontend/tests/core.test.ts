import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { songs } from "../src/features/songs/catalog.ts";
import { notePitch } from "../src/features/songs/notation.ts";
import { estimatePitch, PluckDetector, type DetectorReading } from "../src/features/practice/audio/dsp.ts";
import { calculateOffset, centsFrom, makeExercise, Score } from "../src/features/practice/scoring.ts";
import { atlasViews, continentDestinations, followCrane, globeCamera, projectPoint, vietnamOrigin, type AtlasData, type AtlasLocation } from "../src/features/landing/atlas/globe.ts";

test("globe pulls back from Vietnam and fits the full regional extents on desktop and mobile", () => {
  const atlas = JSON.parse(readFileSync(new URL("../src/features/landing/atlas/atlas-data.json", import.meta.url), "utf8")) as AtlasData;
  assert.ok(atlas.world.length > 2_000);
  assert.ok(atlas.features["hoang-sa"].length >= 50);
  assert.ok(atlas.features["truong-sa"].length >= 150);
  for (const [width, height] of [[923, 576], [352, 405], [282, 345]]) {
    const country = globeCamera(1, "vietnam", width, height);
    const pullback = globeCamera(0.58, "vietnam", width, height);
    const world = globeCamera(0, "vietnam", width, height);
    assert.ok(country.longitude > pullback.longitude && pullback.longitude > world.longitude);
    assert.ok(country.radius > pullback.radius && pullback.radius > world.radius && country.radius > world.radius * 5);
    assert.ok(projectPoint(world, vietnamOrigin.at).depth > 0);
    for (const [index, { at }] of continentDestinations.entries()) {
      const origin = followCrane(index, 0, width, height);
      const target = followCrane(index, 1, width, height);
      const point = projectPoint(target, at);
      assert.ok(Math.abs(origin.longitude - vietnamOrigin.at[0]) < 1e-6);
      assert.ok(Math.abs(origin.latitude - vietnamOrigin.at[1]) < 1e-6);
      assert.ok(point.depth > 0.99 && Math.hypot(point.x - width / 2, point.y - height / 2) < 1);
      assert.equal(origin.radius, target.radius);
    }
    for (const key of Object.keys(atlasViews) as AtlasLocation[]) {
      const [west, south, east, north] = atlasViews[key].bounds;
      const camera = globeCamera(1, key, width, height);
      for (const longitude of [west, east]) {
        for (const latitude of [south, north]) {
          const dot = projectPoint(camera, [longitude, latitude]);
          assert.ok(dot.depth > 0 && dot.x > 8 && dot.x < width - 8 && dot.y > 8 && dot.y < height - 8);
        }
      }
      if (key === "hoang-sa" || key === "truong-sa") {
        assert.ok(atlas.features[key].every(([lon, lat]) => lon >= west && lon <= east && lat >= south && lat <= north));
      }
    }
  }
});

test("all lessons fit their meter and keep pitch when played slowly", () => {
  assert.equal(songs.length, 5);
  assert.equal(new Set(songs.map(({ id }) => id)).size, 5);
  for (const song of songs) {
    for (const measure of song.measures) {
      assert.equal(measure.reduce((beats, note) => beats + note.length, 0), song.beatsPerBar);
      assert.ok(measure.every((note) => note.length >= 0.5));
    }
    for (const section of song.sections) {
      const normal = makeExercise(song, section, 1, "dan-tranh");
      const slow = makeExercise(song, section, 0.75, "dan-tranh");
      assert.ok(normal.targets.length > 0);
      assert.deepEqual(slow.targets.map(({ hz }) => hz), normal.targets.map(({ hz }) => hz));
      assert.ok(Math.abs(slow.duration * 0.75 - normal.duration) < 1e-9);
      assert.ok(normal.targets.every(({ start, window }, index, all) =>
        index === 0 || all[index - 1].start + all[index - 1].window < start - window));
    }
  }
});

test("rhythm and pitch are graded independently, with duplicate and missed notes", () => {
  const song = songs[0];
  const exercise = makeExercise(song, song.sections[1], 1, "dan-tranh");
  const score = new Score(exercise);
  const [first, second, third, fourth] = exercise.targets;
  assert.equal(score.add(first.start - 0.13, first.hz * 2 ** (90 / 1200)), "Sớm · Cao");
  assert.equal(score.add(first.start + 0.05, first.hz), "Nốt thừa");
  assert.equal(score.add(first.start - 0.3, first.hz), null);
  score.advance(second.start + second.window + 0.01);
  assert.equal(score.feedback[second.note.id].rhythm, "missed");
  assert.equal(score.add(third.start + 0.13, null), "Trễ · Chưa rõ");
  assert.equal(score.add(fourth.start + 0.08, fourth.hz * 2 ** (-30 / 1200)), "Đúng nhịp · Đúng nốt");
  score.advance(exercise.duration + 1);
  assert.deepEqual(score.summarize(), {
    total: exercise.targets.length, rhythmCorrect: 1, pitchCorrect: 1,
    missed: exercise.targets.length - 3, unclear: 1, extras: 1,
  });
  const measures = score.measureScores();
  assert.equal(measures[0].measure, first.note.bar);
  assert.equal(measures[0].extraNoteCount, 1);
  assert.equal(measures.reduce((total, measure) => total + measure.targetNoteCount, 0), exercise.targets.length);
  for (const measure of measures) {
    assert.equal(measure.onTimeNoteCount + measure.earlyNoteCount + measure.lateNoteCount + measure.missedNoteCount,
      measure.targetNoteCount);
    assert.equal(measure.inPitchNoteCount + measure.highNoteCount + measure.lowNoteCount
      + measure.unclearPitchNoteCount + measure.missedNoteCount, measure.targetNoteCount);
  }
});

test("calibration drops count-in samples and rejects sparse, drifting or very late plucks", () => {
  const first = 4;
  const onsets = [first + 0.21, first + 1.26, ...Array.from({ length: 6 }, (_, index) =>
    first + index + 2 + (index % 2 === 0 ? 0.054 : 0.066))];
  assert.equal(calculateOffset(onsets, first), 60);
  assert.equal(calculateOffset(onsets.slice(0, 6), first), null);
  assert.equal(calculateOffset(Array.from({ length: 8 }, (_, index) => first + index + 0.27), first), null);
  assert.equal(calculateOffset(Array.from({ length: 8 }, (_, index) => first + index + (index % 2 ? 0.12 : -0.12)), first), null);
});

test("onsets and YIN distinguish repeated plucks, sustained tails and pitch at common sample rates", () => {
  for (const rate of [44_100, 48_000]) {
    const detector = new PluckDetector(rate);
    const low = notePitch(1, -1, "dan-tranh").hz;
    const high = notePitch(5, 1, "co-tranh").hz;
    const plucks = [{ time: 0.35, hz: low }, { time: 0.70, hz: low }, { time: 1.15, hz: high }];
    const samples = new Float32Array(Math.round(rate * 1.8));
    for (const { time, hz } of plucks) {
      const start = Math.round(time * rate);
      for (let index = start; index < Math.min(samples.length, start + rate * 0.55); index += 1) {
        const t = (index - start) / rate;
        const angle = 2 * Math.PI * hz * t;
        const volume = Math.min(t / 0.004, 1) * Math.exp(-t * 14) * 0.24;
        samples[index] += volume * (Math.sin(angle) + 0.29 * Math.sin(angle * 2) + 0.10 * Math.sin(angle * 3));
      }
    }
    const readings: DetectorReading[] = [];
    for (let start = 0; start < samples.length; start += 128) {
      detector.read(samples.subarray(start, start + 128), start, (reading) => readings.push(reading));
    }
    const hits = readings.filter((reading) => reading.kind === "pluck");
    assert.equal(hits.length, plucks.length);
    for (const [index, hit] of hits.entries()) {
      assert.ok(Math.abs(hit.at - plucks[index].time) < 0.025);
      const hz = estimatePitch(hit.samples, hit.rate);
      assert.notEqual(hz, null);
      assert.ok(Math.abs(centsFrom(hz!, plucks[index].hz)) <= 20);
    }
  }
  assert.equal(estimatePitch(new Float32Array(760), 12000), null);
});
