import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AudioLines, ChevronRight, Mic, Play, Search } from "lucide-react";
import { Guide } from "@/shared/components/Guide";
import { useCatalog } from "../useCatalog";
import { noteNames } from "../notation";
import hero from "@/features/landing/assets/dien-tau-dan-tranh.webp";

function searchable(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d");
}

export function SongsPage() {
  const { songs } = useCatalog();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const visible = songs.filter((song) => searchable(song.title).includes(searchable(query.trim())));

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <img className="hero-image" src={hero} alt="" width={1024} height={646} fetchPriority="high" />
        <div className="hero-copy">
          <h1 id="hero-title">Bài tập đàn tranh</h1>
          <p>Mở một bài để chọn đoạn, chỉnh tốc độ và nghe mẫu trước khi gảy.</p>
          <div className="button-row">
            <Link id="guide-open-lesson" className="button hero-button" to={`/luyen/${songs[0].id}`}><Play size={16} /> Bắt đầu luyện</Link>
            <Link className="hero-link" to="/hieu-chinh"><Mic size={15} /> Hiệu chỉnh micro</Link>
          </div>
        </div>
      </section>

      <section className="library-section" aria-labelledby="library-title">
        <header className="section-header">
          <div>
            <h2 id="library-title">Bài tập gảy đơn</h2>
            <p>{songs.length} bài để tập nhịp, đổi dây và đổi quãng.</p>
          </div>
          <div className="button-row">
            <Guide name="library" steps={[{ target: "guide-open-lesson", title: "Mở bài tập đầu tiên", detail: "Bấm Bắt đầu luyện để mở bài đầu, hoặc chọn một bài trong thư viện bên dưới." }]}
              finishLabel="Mở bài này" onFinish={() => void navigate(`/luyen/${songs[0].id}`)} />
            <label className="search-box">
              <Search size={18} aria-hidden="true" />
              <input type="search" aria-label="Tìm bài tập" placeholder="Tìm bài tập…" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
          </div>
        </header>
        {visible.length === 0 ? <div className="panel empty"><Search size={25} /><p>Chưa tìm thấy bài tập phù hợp.</p><button className="button secondary" onClick={() => setQuery("")}>Xóa tìm kiếm</button></div> : (
          <div className="song-grid">
            {visible.map((song) => {
              const index = songs.indexOf(song);
              const notes = song.measures.slice(0, 2).flat().filter((note) => note.degree !== 0).slice(0, 4);
              return (
                <Link className="song-card" to={`/luyen/${song.id}`} key={song.id} aria-label={`Mở bài ${song.title}`}>
                  <div className={`song-cover cover-${index}`} aria-hidden="true">
                    <AudioLines className="cover-mark" size={21} />
                    <div className="cover-notes">
                      {notes.map((note) => <span key={note.id}>{noteNames[note.degree - 1]}</span>)}
                    </div>
                  </div>
                  <div className="song-body">
                    <span className="song-skill">{song.focus}</span>
                    <h3>{song.title}</h3>
                    <div className="song-meta"><span>{song.bpm} BPM</span><span>{song.beatsPerBar}/4</span><span>{song.measures.length} ô nhịp</span></div>
                    <span className="card-arrow"><ChevronRight size={20} /></span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
      <footer className="credits">
        Ảnh đàn tranh của <a href="https://commons.wikimedia.org/wiki/File:Cach-choi-dan-tranh-150714.jpg" target="_blank" rel="noreferrer">Duongdangninh</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>
      </footer>
    </>
  );
}
