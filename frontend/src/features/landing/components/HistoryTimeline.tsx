import marseillePhoto from "../assets/tai-tu-marseille-1906.webp";
import saigonPhoto from "../assets/tai-tu-sai-gon-1911.webp";

const events = [
  {
    year: "1906",
    title: "Marseille",
    photo: { src: marseillePhoto, width: 500, height: 317, alt: "Ban tài tử Nguyễn Tống Triều tại hội chợ Marseille" },
    description: "Ban tài tử Nguyễn Tống Triều sang Pháp dự hội chợ. Bức ảnh ghi lại một lần nhạc tài tử Nam Bộ đến với công chúng ở châu Âu.",
    source: "https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD.jpeg",
  },
  {
    year: "1911",
    title: "Sài Gòn",
    photo: { src: saigonPhoto, width: 1200, height: 835, alt: "Các thành viên một ban tài tử Sài Gòn bên những nhạc cụ của họ" },
    description: "Các nhạc công chụp ảnh cùng dàn nhạc cụ. Trong lối hòa đờn tài tử, người chơi dựa vào giai điệu chính để thêm nhấn, rung và đối đáp với giọng ca.",
    source: "https://commons.wikimedia.org/wiki/File:Ban_nh%E1%BA%A1c_%C4%91%E1%BB%9Dn_ca_t%C3%A0i_t%E1%BB%AD_S%C3%A0i_G%C3%B2n_(1911).jpeg",
  },
  {
    year: "2013",
    title: "UNESCO ghi danh",
    description: "Nghệ thuật đờn ca tài tử Nam Bộ được ghi danh vào Danh sách Di sản văn hóa phi vật thể đại diện của nhân loại. Đàn tranh là một nhạc cụ của loại hình này.",
    source: "https://ich.unesco.org/en/RL/art-of-don-ca-tai-tu-music-and-song-in-southern-viet-nam-00733",
  },
];

export function HistoryTimeline() {
  return (
    <section id="boi-canh-lich-su" className="landing-history" aria-labelledby="history-label">
      <header className="landing-history-mast">
        <span>Tiếng Tranh</span>
        <span id="history-label">Bối cảnh lịch sử</span>
      </header>
      <div className="landing-history-intro">
        <h3>Đàn tranh trong <span>đờn ca tài tử</span></h3>
        <p>Hai bức ảnh đầu thế kỷ XX ghi lại những ban tài tử ở Marseille và Sài Gòn. Hơn một thế kỷ sau, hồ sơ UNESCO nhắc đến đàn tranh 16 dây trong dàn nhạc tài tử Nam Bộ.</p>
      </div>
      <ol role="list" aria-label="Ba mốc lịch sử từ 1906 đến 2013" aria-description="Hai mốc đầu cách nhau 5 năm. Dấu ngắt giữa 1911 và 2013 biểu thị khoảng cách 102 năm.">
        {events.map(({ year, title, photo, description, source }) => (
          <li key={year}>
            <time dateTime={year}>{year}</time>
            {photo ? (
              <div className="landing-history-media">
                <img {...photo} loading="lazy" decoding="async" />
              </div>
            ) : (
              <div className="landing-history-media landing-history-archive">
                <span>HỒ SƠ UNESCO · 00733</span>
                <strong>Đờn ca tài tử Nam Bộ</strong>
                <svg viewBox="0 0 360 220" preserveAspectRatio="none" fill="none" stroke="#e3c891" strokeOpacity=".38" strokeWidth=".85" aria-hidden="true">
                  {Array.from({ length: 16 }, (_, i) => (
                    <path key={i} d={`M${122 + 8 * i} 224 Q294 ${147 - 4 * i} 367 ${99 - 7 * i}`} />
                  ))}
                </svg>
              </div>
            )}
            <h4>{title}</h4>
            <p>{description}</p>
            <a href={source} target="_blank" rel="noreferrer" aria-label={photo ? `Ảnh gốc trên Wikimedia Commons – ${title}, ${year}` : undefined}>
              {photo ? "Ảnh gốc trên Wikimedia Commons" : "Đọc hồ sơ di sản"} <span aria-hidden="true">↗</span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
