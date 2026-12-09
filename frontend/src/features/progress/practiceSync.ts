import { auth } from "@/features/auth/account";
import { catalogApi } from "@/features/songs/useCatalog";
import type { Song } from "@/features/songs/notation";
import { attempts, saveAttempt, type Attempt } from "@/lib/practiceStorage";

async function request(ownerId: string, path = "", method = "GET", body?: object, signal?: AbortSignal) {
  const session = (await auth?.getSession())?.data.session;
  if (!catalogApi || !session || session.user.id !== ownerId) throw new Error("Cần phiên đăng nhập.");
  const deadline = AbortSignal.timeout(8000);
  return fetch(`${catalogApi}/api/practice-sessions${path}`, {
    method, signal: signal ? AbortSignal.any([deadline, signal]) : deadline,
    headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
    ...(body && { body: JSON.stringify(body) }),
  });
}

export async function startSync(ownerId: string, song: Song, sectionId: string, tempoPercent: number) {
  try {
    const response = await request(ownerId, "", "POST", {
      songVersion: `${song.id}:${song.version}`, instrumentConfigVersion: "dan-tranh:1",
      segment: sectionId, tempoPercent,
    });
    return response.ok ? (await response.json()).id as string : null;
  } catch { return null; }
}

export async function syncAttempt(attempt: Attempt, signal?: AbortSignal) {
  if (!attempt.ownerId || !attempt.remoteId || !attempt.pendingMeasures) return;
  try {
    const response = await request(attempt.ownerId, `/${encodeURIComponent(attempt.remoteId)}/result`, "PUT",
      { measures: attempt.pendingMeasures }, signal);
    if (response.ok) saveAttempt({ ...attempt, pendingMeasures: undefined });
  } catch { /* Retry with the same server-issued ID when progress opens or the connection returns. */ }
}

type RemoteAttempt = {
  id: string; songVersion: string; instrumentConfigVersion: string; segment: string; tempoPercent: number;
  completedAt: string; startedAt: string; targetNoteCount: number; onTimeNoteCount: number;
  inPitchNoteCount: number; missedNoteCount: number; unclearPitchNoteCount: number; extraNoteCount: number;
};

export async function loadProgress(ownerId: string, songs: readonly Song[], signal: AbortSignal) {
  await Promise.all(attempts().filter((attempt) => attempt.ownerId === ownerId && attempt.pendingMeasures)
    .map((attempt) => syncAttempt(attempt, signal)));
  const remote: Attempt[] = [];
  for (let offset = 0; ; offset += 100) {
    const response = await request(ownerId, `?offset=${offset}&limit=100`, "GET", undefined, signal);
    if (!response.ok) throw new Error("Chưa tải được lịch sử từ máy chủ.");
    const page: RemoteAttempt[] = await response.json();
    for (const row of page) {
      const [songId, version] = row.songVersion.split(":");
      const song = songs.find((item) => item.id === songId);
      remote.push({
        id: row.id, remoteId: row.id, ownerId, songId, version: Number(version), songTitle: song?.title ?? songId,
        sectionId: row.segment, sectionName: song?.sections.find((item) => item.id === row.segment)?.name ?? row.segment,
        instrument: row.instrumentConfigVersion.startsWith("co-tranh:") ? "co-tranh" : "dan-tranh",
        speed: row.tempoPercent === 75 ? 0.75 : 1, finishedAt: Date.parse(row.startedAt),
        total: row.targetNoteCount, rhythmCorrect: row.onTimeNoteCount, pitchCorrect: row.inPitchNoteCount,
        missed: row.missedNoteCount, unclear: row.unclearPitchNoteCount, extras: row.extraNoteCount,
      });
    }
    if (page.length < 100) return remote;
  }
}
