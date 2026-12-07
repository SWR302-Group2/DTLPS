import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { catalogApi } from "@/features/songs/useCatalog";
import "./admin.css";

async function administer(token: string, path: string, body?: object) {
  const response = await fetch(`${catalogApi}/api/catalog/${path}`, {
    method: body ? "POST" : "GET",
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

export function AdminPage() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState<{ id: string; title: string } | null>(null);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const candidate = String(new FormData(event.currentTarget).get("token")).trim();
    setBusy(true);
    setError("");
    try {
      await administer(candidate, "admin");
      setToken(candidate);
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
        beatsPerBar: Number(fields.get("beats")), chart: String(fields.get("chart")),
      });
      setPublished(await response.json());
      form.reset();
    } catch (failure) {
      setError(failure instanceof TypeError ? "Chưa kết nối được API. Giữ nội dung bài và thử lại." : (failure as Error).message);
    } finally { setBusy(false); }
  }

  return <div className="page-narrow admin-page">
    <header className="page-intro"><h1>Quản trị thư viện</h1></header>
    {!catalogApi ? <p className="notice">Cấu hình địa chỉ API để mở trang quản trị.</p> : !token ? (
      <form className="panel setup-panel admin-form" onSubmit={connect}>
        <label className="field">Access token quản trị
          <input type="password" name="token" required maxLength={8192} autoComplete="off" />
        </label>
        <button className="button primary" disabled={busy}>{busy ? "Đang kiểm tra…" : "Mở quyền quản trị"}</button>
      </form>
    ) : <>
      <div className="button-row"><button type="button" className="button secondary" disabled={busy}
        onClick={() => { setToken(""); setPublished(null); setError(""); }}>Thoát quản trị</button></div>
      <form className="panel setup-panel admin-form" onSubmit={publish}>
        <h2>Thêm bài tập</h2>
        <label className="field">Tên bài<input name="title" required maxLength={120} /></label>
        <label className="field">Mã bài<input name="code" required maxLength={80} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" aria-describedby="song-code-help" /></label>
        <small id="song-code-help">Dùng chữ thường không dấu, số và dấu gạch ngang. Ví dụ <code>goi-day-ho</code>.</small>
        <label className="field">Nguồn bài<input name="source" required maxLength={200} /></label>
        <div className="admin-score-settings">
          <label className="field">Tốc độ gốc (BPM)<input name="bpm" type="number" min={40} max={180} defaultValue={72} required /></label>
          <label className="field">Nhịp<select name="beats" defaultValue="2"><option value="2">2/4</option><option value="4">4/4</option></select></label>
        </div>
        <label className="field">Bản tập<textarea name="chart" rows={6} required maxLength={3000} aria-describedby="chart-help" placeholder={"Hò Xự\nXang Nghỉ"} /></label>
        <p className="small muted" id="chart-help">Mỗi dòng là một ô nhịp. Cách từng nốt Hò, Xự, Xang, Xê, Cống hoặc Nghỉ bằng dấu cách. Mặc định một phách. Dùng <code>Hò/0.5</code> cho nửa phách, <code>Hò+</code> hoặc <code>Hò-</code> để đổi quãng.</p>
        <button className="button primary" disabled={busy}>{busy ? "Đang xuất bản…" : "Xuất bản bài tập"}</button>
      </form>
    </>}
    <div role="status">{published && <p className="notice success">Đã xuất bản <strong>{published.title}</strong>. <Link to={`/luyen/${published.id}`}>Mở bài tập</Link></p>}</div>
    {error && <p className="notice warning" role="alert">{error}</p>}
  </div>;
}
