import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Play, Search } from "lucide-react";
import { songs } from "../catalog";
import { noteNames } from "../notation";
import hero from "@/features/landing/assets/3d/instrument-hero.webp";

function searchable(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d");
}

export function SongsPage() {
  const [query, setQuery] = useState("");
  const visible = songs.filter((song) => searchable(song.title).includes(searchable(query.trim())));

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <h1 id="hero-title">Thư viện bài tập</h1>
          <p>Chọn bài theo kỹ năng bạn muốn tập. Bạn có thể nghe mẫu cả bài hoặc từng câu.</p>
          <div className="button-row">
            <Link className="button hero-button" to={`/luyen/${songs[0].id}`}><Play size={16} aria-hidden="true" /> Tập bài {songs[0].title}</Link>
          </div>
        </div>
        <img className="hero-image" src={hero} alt="" width={1200} height={900} fetchPriority="high" />
      </section>

      <section className="library-section" aria-labelledby="library-title">
        <header className="section-header">
          <div>
            <h2 id="library-title">Bài tập gảy đơn</h2>
            <p role="status">{query.trim() ? `Tìm thấy ${visible.length} bài` : `${songs.length} bài để tập nhịp, đổi dây và đổi quãng.`}</p>
          </div>
          <label className="search-box">
            <Search size={18} aria-hidden="true" />
            <input type="search" aria-label="Tìm bài tập" placeholder="Tìm bài tập" value={query} onChange={(event) => setQuery(event.target.value)} />
          </label>
        </header>
        {visible.length === 0 ? <div className="panel empty"><Search size={25} aria-hidden="true" /><p>Không có bài tập nào khớp với “{query.trim()}”.</p><button className="button secondary" onClick={() => setQuery("")}>Xóa từ khóa</button></div> : (
          <div className="song-grid">
            {visible.map((song) => {
              const notes = song.measures.slice(0, 2).flat().filter((note) => note.degree !== 0).slice(0, 4);
              return (
                <Link className="song-card" to={`/luyen/${song.id}`} key={song.id} aria-label={`Mở bài ${song.title}`}>
                  <div className="song-body">
                    <h3>{song.title}</h3>
                    <p className="song-skill">{song.focus}</p>
                    <div className="song-meta"><span>{song.bpm} BPM</span><span>{song.beatsPerBar}/4</span><span>{song.measures.length} ô nhịp</span></div>
                    <ArrowUpRight className="card-arrow" size={21} aria-hidden="true" />
                  </div>
                  <div className="cover-notes" aria-hidden="true">
                    {notes.map((note) => <span key={note.id}>{noteNames[note.degree - 1]}</span>)}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
