import { useEffect, useState } from "react";
import { songs as bundled } from "./catalog";
import type { Degree, Note, Octave, Section, Song } from "./notation";

export const catalogApi = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, "");

type PublishedSong = {
  id: string; title: string; version: number; bpm: number; bars: number; beatsPerBar: 2 | 4; graded: boolean;
  sections: Section[];
  notes: { id: string; bar: number; beat: number; length: number; octave: Octave | null; symbol: string | null }[];
};

const degree = new Map<string, Degree>([["ho", 1], ["xu", 2], ["xang", 3], ["xe", 4], ["cong", 5]]);

function merge(published: PublishedSong[]): Song[] {
  const songs = new Map<string, Song>();
  for (const song of published) {
    if (song.bars < 1 || song.bars > 16 || !song.sections.length) continue;
    const preset = bundled.find((item) => item.id === song.id);
    const measures = Array.from({ length: song.bars }, () => [] as Note[]);
    for (const note of song.notes) {
      const value = note.symbol === null ? 0 : degree.get(note.symbol);
      if (value === undefined || !measures[note.bar - 1]) throw new Error("Invalid published note");
      measures[note.bar - 1].push({ ...note, degree: value, octave: note.octave ?? 0 });
    }
    songs.set(song.id, { ...song, measures, focus: preset?.focus ?? "Gảy đơn", description: preset?.description ?? "Nghe mẫu rồi gảy theo từng ô nhịp." });
  }
  return [...songs.values()];
}

export function useCatalog() {
  const [songs, setSongs] = useState<readonly Song[]>(bundled);
  const [loading, setLoading] = useState(Boolean(catalogApi));
  useEffect(() => {
    if (!catalogApi) return;
    const controller = new AbortController();
    void fetch(`${catalogApi}/api/catalog/songs`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(3500)]) })
      .then(async (response) => {
        if (!response.ok) return;
        const published = await response.json();
        if (!controller.signal.aborted) setSongs(merge(published));
      }).catch(() => { /* Dùng thư viện có sẵn khi API không truy cập được. */ })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  return { songs, loading };
}
