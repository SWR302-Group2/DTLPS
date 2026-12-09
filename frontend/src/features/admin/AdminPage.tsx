import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { catalogApi } from "@/features/songs/useCatalog";
import { auth, useAccount } from "@/features/auth/account";
import "./admin.css";

async function administer(token: string, path: string, body?: object, method = body ? "POST" : "GET") {
  const response = await fetch(`${catalogApi}/api/catalog/${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && { "Content-Type": "application/json" }) },
    signal: AbortSignal.timeout(8000),
    ...(body && { body: JSON.stringify(body) }),
  });
  if (response.status === 401) throw new Error("Token đã hết hạn hoặc chưa đúng. Dán access token còn hiệu lực.");
  if (response.status === 403) throw new Error("Tài khoản này chưa được cấp quyền quản trị thư viện.");
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.detail ?? "Chưa lưu được. Kiểm tra thông tin bài và thử lại.");
  }
  return response;
}

type Account = { id: string; role: string };
type Statistics = { practiceAccounts: number; publishedSongs: number; completedSessions: number };
type Lesson = {
  id: string; title: string; version: number; bpm: number; beatsPerBar: number; bars: number; source?: string; status?: string;
  notes: { bar: number; length: number; symbol: string | null; octave: number | null }[];
  sections: { id: string; name: string; firstBar: number; lastBar: number }[];
};
const symbols: Record<string, string> = { ho: "Hò", xu: "Xự", xang: "Xang", xe: "Xê", cong: "Cống" };

export function AdminPage() {
  const { user } = useAccount();
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState<{ id: string; title: string } | null>(null);
  const [statistics, setStatistics] = useState<Statistics | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [offset, setOffset] = useState(0);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [editing, setEditing] = useState<Lesson | null>(null);

  async function refresh(candidate: string, page = 0) {
    const [stats, users, songs] = await Promise.all(["admin/statistics", `admin/accounts?offset=${page}`, "admin/songs"]
      .map(async (path) => (await administer(candidate, path)).json()));
    setStatistics(stats);
    setAccounts(users);
    setLessons(songs);
    setOffset(page);
  }

  async function perform(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Chưa hoàn thành thao tác."); }
    finally { setBusy(false); }
  }

  function connectAccount() {
    void perform(async () => {
      const session = (await auth?.getSession())?.data.session;
      if (!session || session.user.id !== user?.id) throw new Error("Hãy đăng nhập lại.");
      await administer(session.access_token, "admin");
      await refresh(session.access_token);
      setToken(session.access_token);
    });
  }

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate = String(new FormData(event.currentTarget).get("token")).trim();
    setBusy(true);
    setError("");
    try {
      await administer(candidate, "admin");
      setToken(candidate);
      await refresh(candidate);
    } catch (failure) {
      setError(failure instanceof TypeError ? "Chưa kết nối được API. Kiểm tra đường dẫn API rồi thử lại." : (failure as Error).message);
    } finally { setBusy(false); }
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setError("");
    setPublished(null);
    try {
      const response = await administer(token, "songs", {
        title: String(fields.get("title")).trim(), code: String(fields.get("code")).trim(),
        source: String(fields.get("source")).trim(), bpm: Number(fields.get("bpm")),
        beatsPerBar: Number(fields.get("beats")), chart: String(fields.get("chart")), currentVersion: editing?.version,
        sections: editing || fields.get("sections") ? String(fields.get("sections")) : undefined,
        restore: editing?.status === "retired",
      });
      setPublished(await response.json());
      form.reset();
      setEditing(null);
      await refresh(token, offset);
    } catch (failure) {
      setError(failure instanceof TypeError ? "Chưa kết nối được API. Giữ nội dung bài và thử lại." : (failure as Error).message);
    } finally { setBusy(false); }
  }

  return <div className="page-narrow admin-page">
    <header className="page-intro"><h1>Quản trị thư viện</h1></header>
    {!catalogApi ? <p className="notice">Cấu hình địa chỉ API để mở trang quản trị.</p> : !token ? (
      <form className="panel setup-panel admin-form" onSubmit={connect}>
        {user ? <button type="button" className="button primary" disabled={busy} onClick={connectAccount}>
          Quản trị bằng tài khoản đang đăng nhập
        </button> : <Link to="/dang-nhap" className="button primary">Đăng nhập</Link>}
        <label className="field">Access token quản trị
          <input type="password" name="token" required maxLength={8192} autoComplete="off" />
        </label>
        <button className="button primary" disabled={busy}>{busy ? "Đang kiểm tra…" : "Mở quyền quản trị"}</button>
      </form>
    ) : <>
      <div className="button-row"><button type="button" className="button secondary" disabled={busy}
        onClick={() => { setToken(""); setPublished(null); setError(""); }}>Thoát quản trị</button></div>
      {statistics && <section className="panel setup-panel">
        <h2>Thống kê hệ thống</h2>
        <p>{statistics.practiceAccounts} tài khoản ứng dụng · {statistics.publishedSongs} bài công khai · {statistics.completedSessions} lượt tập đã lưu trên máy chủ</p>
      </section>}
      <section className="panel setup-panel">
        <h2>Tài khoản ứng dụng</h2>
        <p>Hiển thị tài khoản đã được ghi nhận trên máy chủ ứng dụng.</p>
        {accounts.length === 0 && <p>Không có tài khoản ở trang này.</p>}
        <ul>{accounts.map((account) => <li key={account.id}>
          <code>{account.id}</code>{" "}
          {account.role === "admin" ? "Quản trị viên" : <select aria-label={`Vai trò của ${account.id}`}
            disabled={busy} value={account.role} onChange={(event) => {
              const role = event.target.value;
              void perform(async () => {
                await administer(token, `admin/accounts/${account.id}/${role}`, undefined, "PUT");
                await refresh(token, offset);
              });
            }}><option value="learner">Người học</option><option value="reviewer">Người duyệt</option></select>}
        </li>)}</ul>
        <div className="button-row">
          <button className="button secondary" disabled={busy || offset === 0} onClick={() => void perform(() => refresh(token, offset - 50))}>Trang trước</button>
          <button className="button secondary" disabled={busy || accounts.length < 50} onClick={() => void perform(() => refresh(token, offset + 50))}>Trang sau</button>
        </div>
      </section>
      <section className="panel setup-panel">
        <h2>Bài tập trong thư viện</h2>
        {lessons.length === 0 && <p>Chưa có bài tập.</p>}
        <ul>{lessons.map((lesson) => <li key={lesson.id}>{lesson.title}{" "}
          {lesson.status === "retired" && <span>Đã ẩn </span>}
          <button className="button secondary compact" disabled={busy} onClick={() => setEditing(lesson)}>
            {lesson.status === "retired" ? "Xuất bản lại" : "Sửa"}
          </button>{" "}
          {lesson.status !== "retired" && <button className="button secondary compact" disabled={busy} onClick={() => {
            if (!window.confirm(`Ẩn bài “${lesson.title}” khỏi thư viện?`)) return;
            void perform(async () => {
              await administer(token, `songs/${encodeURIComponent(lesson.id)}/retire`, undefined, "POST");
              if (editing?.id === lesson.id) setEditing(null);
              await refresh(token, offset);
            });
          }}>Ẩn</button>}
        </li>)}</ul>
      </section>
      <form key={editing?.id ?? "new"} className="panel setup-panel admin-form" onSubmit={publish}>
        <h2>{editing ? "Xuất bản phiên bản mới" : "Thêm bài tập"}</h2>
        {editing && <button type="button" className="button secondary" onClick={() => setEditing(null)}>Hủy chỉnh sửa</button>}
        <label className="field">Tên bài<input name="title" required maxLength={120} defaultValue={editing?.title} /></label>
        <label className="field">Mã bài<input name="code" required maxLength={80} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" aria-describedby="song-code-help" defaultValue={editing?.id} readOnly={!!editing} /></label>
        <small id="song-code-help">Dùng chữ thường không dấu, số và dấu gạch ngang. Ví dụ <code>goi-day-ho</code>.</small>
        <label className="field">Nguồn bài<input name="source" required maxLength={200} defaultValue={editing?.source} /></label>
        <div className="admin-score-settings">
          <label className="field">Tốc độ gốc (BPM)<input name="bpm" type="number" min={40} max={180} defaultValue={editing?.bpm ?? 72} required /></label>
          <label className="field">Nhịp<select name="beats" defaultValue={editing?.beatsPerBar ?? 2}><option value="2">2/4</option><option value="4">4/4</option></select></label>
        </div>
        <label className="field">Bản tập<textarea name="chart" rows={6} required maxLength={3000} aria-describedby="chart-help" placeholder={"Hò Xự\nXang Nghỉ"}
          defaultValue={editing ? Array.from({ length: editing.bars }, (_, index) => editing.notes
            .filter((note) => note.bar === index + 1)
            .map(({ symbol, octave, length }) => `${symbol ? symbols[symbol] : "Nghỉ"}${octave === 1 ? "+" : octave === -1 ? "-" : ""}/${length}`).join(" ")).join("\n") : undefined} /></label>
        <p className="small muted" id="chart-help">Mỗi dòng là một ô nhịp. Cách từng nốt Hò, Xự, Xang, Xê, Cống hoặc Nghỉ bằng dấu cách. Mặc định một phách. Dùng <code>Hò/0.5</code> cho nửa phách, <code>Hò+</code> hoặc <code>Hò-</code> để đổi quãng.</p>
        <label className="field">Đoạn tập
          <textarea name="sections" rows={3} maxLength={2000} aria-describedby="section-help"
            defaultValue={editing?.sections.filter(({ id }) => id !== "ca-bai")
              .map(({ id, name, firstBar, lastBar }) => `${id}|${name}|${firstBar}|${lastBar}`).join("\n")} />
        </label>
        <p className="small muted" id="section-help">Mỗi dòng gồm mã|tên|ô đầu|ô cuối. Ví dụ <code>cau-1|Câu 1|1|4</code>. Cả bài được tạo tự động.</p>
        <button className="button primary" disabled={busy}>{busy ? "Đang xuất bản…" : "Xuất bản bài tập"}</button>
      </form>
    </>}
    <div role="status">{published && <p className="notice success">Đã xuất bản <strong>{published.title}</strong>. <Link to={`/luyen/${published.id}`}>Mở bài tập</Link></p>}</div>
    {error && <p className="notice warning" role="alert">{error}</p>}
  </div>;
}
