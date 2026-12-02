import type { Degree, Note, Octave, Song } from "./notation.ts";

type Bar = readonly (readonly [degree: Degree | 0, beats: number, octave?: Octave])[];

function chart(song: Omit<Song, "version" | "measures" | "sections">, bars: readonly Bar[]): Song {
  const measures = bars.map((bar, index) => {
    let beat = 0;
    return bar.map(([degree, length, octave = 0], position): Note => {
      const note = { id: `${index + 1}.${position + 1}`, bar: index + 1, beat, length, degree, octave };
      beat += length;
      return note;
    });
  });
  return {
    ...song, version: 1, measures,
    sections: [
      { id: "ca-bai", name: "Cả bài", firstBar: 1, lastBar: bars.length },
      { id: "cau-1", name: "Câu 1", firstBar: 1, lastBar: 4 },
      { id: "cau-2", name: "Câu 2", firstBar: 5, lastBar: bars.length },
    ],
  };
}

export const songs: readonly Song[] = [
  chart({
    id: "goi-day-ho", title: "Gọi dây Hò", focus: "Gảy đều phách",
    description: "Gảy mỗi phách một tiếng. Giữ tay thả lỏng khi đổi từ Hò sang Xang.",
    bpm: 72, beatsPerBar: 2,
  }, [
    [[1, 1], [1, 1]], [[2, 1], [3, 1]], [[2, 1], [1, 1]], [[1, 1], [0, 1]],
    [[1, 1], [2, 1]], [[3, 1], [4, 1]], [[3, 1], [2, 1]], [[1, 2]],
  ]),
  chart({
    id: "qua-nhip-cau", title: "Qua nhịp cầu", focus: "Đổi dây",
    description: "Đổi dây giữa Hò, Xang và Xê. Nghe mẫu một lần để nhớ đường gảy.",
    bpm: 78, beatsPerBar: 2,
  }, [
    [[1, 1], [3, 1]], [[4, 1], [3, 1]], [[2, 1], [4, 1]], [[3, 2]],
    [[3, 1], [5, 1]], [[4, 1], [2, 1]], [[3, 1], [2, 1]], [[1, 2]],
  ]),
  chart({
    id: "cau-hat-dong-que", title: "Câu hát đồng quê", focus: "Nốt lặp",
    description: "Tập nhận phách khi gảy lại cùng một dây. Dây cũ có thể ngân tự nhiên.",
    bpm: 74, beatsPerBar: 2,
  }, [
    [[3, 0.5], [3, 0.5], [4, 1]], [[5, 1], [4, 1]], [[3, 0.5], [2, 0.5], [1, 1]], [[2, 1], [0, 1]],
    [[3, 0.5], [3, 0.5], [5, 1]], [[4, 0.5], [4, 0.5], [3, 1]], [[2, 1], [3, 1]], [[1, 2]],
  ]),
  chart({
    id: "nhip-mai-cheo", title: "Nhịp mái chèo", focus: "Phách nghỉ",
    description: "Giữ nhịp qua các phách nghỉ. Thử ở tốc độ chậm trước khi tăng tempo.",
    bpm: 82, beatsPerBar: 2,
  }, [
    [[1, 1], [0, 0.5], [2, 0.5]], [[3, 1], [4, 1]], [[0, 1], [3, 1]], [[2, 1], [1, 1]],
    [[4, 0.5], [5, 0.5], [0, 1]], [[4, 1], [3, 1]], [[0, 0.5], [2, 0.5], [3, 1]], [[1, 2]],
  ]),
  chart({
    id: "tieng-trong-lang", title: "Tiếng trống làng", focus: "Đổi quãng",
    description: "Tập phân biệt ký hiệu giống nhau ở quãng thấp, quãng giữa và quãng cao.",
    bpm: 88, beatsPerBar: 2,
  }, [
    [[1, 1, -1], [1, 1]], [[3, 0.5], [4, 0.5], [5, 1]], [[1, 1, 1], [5, 1]], [[4, 1], [3, 1]],
    [[2, 0.5], [3, 0.5], [4, 1]], [[1, 1, 1], [5, 1]], [[4, 0.5], [3, 0.5], [2, 1]], [[1, 2]],
  ]),
];
