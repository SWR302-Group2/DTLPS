import { useEffect } from "react";
import { ArrowLeft, ArrowRight, AudioLines, ChartNoAxesColumnIncreasing, Headphones } from "lucide-react";
import { Link } from "react-router-dom";
import playingPhoto from "../assets/dien-tau-dan-tranh.webp";
import bridgePhoto from "../assets/hoa-van-mat-dan.webp";
import "./project.css";

const benefits = [
  {
    Icon: Headphones,
    title: "Tập từng đoạn",
    description: "Nghe mẫu, chọn một đoạn ngắn và giảm tốc độ khi cần. Luyện lại đoạn đó trước khi ghép cả bài.",
  },
  {
    Icon: AudioLines,
    title: "Biết nốt nào cần sửa",
    description: "Gảy trên đàn thật và dùng micro để xem nốt nào vào sớm, vào trễ hoặc lệch cao độ.",
  },
  {
    Icon: ChartNoAxesColumnIncreasing,
    title: "Theo dõi tiến độ",
    description: "Xem lại kết quả theo bài và đoạn. Dựa vào những ô nhịp hay sai để chọn phần cần tập tiếp.",
  },
];

export function ProjectPage() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    const previousTitle = document.title;
    document.title = "Giới thiệu dự án | Tiếng Tranh";
    return () => { document.title = previousTitle; };
  }, []);

  return (
    <div className="landing project-page">
      <a className="skip-link" href="#project-content">Đến nội dung</a>
      <header className="landing-header">
        <div className="landing-wrap project-header-inner">
          <Link className="project-back" to="/"><ArrowLeft size={18} aria-hidden="true" /> Trang chủ</Link>
          <span className="project-wordmark">Tiếng Tranh</span>
        </div>
      </header>

      <main id="project-content" className="landing-wrap project-content" tabIndex={-1}>
        <section className="project-hero" aria-labelledby="project-heading">
          <div className="project-hero-copy">
            <p className="project-label">Giới thiệu dự án</p>
            <h1 id="project-heading">Một chỗ để tự luyện đàn tranh</h1>
            <p>Tiếng Tranh giúp người mới tự tập trên đàn thật tại nhà. Sau một lượt gảy, bạn có thể biết mình vấp ở nhịp nào, lệch nốt nào và nên luyện lại từ đâu.</p>
            <Link className="button primary" to="/thu-vien">Chọn bài tập <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <img className="project-hero-photo" src={playingPhoto} alt="Tay người nghệ sĩ đang gảy dây đàn tranh" width={1024} height={646} fetchPriority="high" />
        </section>

        <section className="project-benefits" aria-labelledby="project-benefits-heading">
          <h2 id="project-benefits-heading">Tiếng Tranh giúp bạn luyện thế nào?</h2>
          <ul role="list">
            {benefits.map(({ Icon, title, description }) => (
              <li key={title}>
                <Icon size={23} strokeWidth={1.6} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="project-culture" aria-labelledby="project-culture-heading">
          <img src={bridgePhoto} alt="Hàng ngựa đàn và hoa văn trên thân đàn tranh" width={820} height={366} loading="lazy" decoding="async" />
          <div className="project-culture-copy">
            <h2 id="project-culture-heading">Hiểu thêm về cây đàn mình đang chơi</h2>
            <p>Từ cấu tạo, cách gảy đến những tư liệu về đờn ca tài tử, Tiếng Tranh đặt việc tự luyện trong bối cảnh âm nhạc đã nuôi dưỡng tiếng đàn.</p>
            <Link className="inline-link" to="/#boi-canh-lich-su">Xem bối cảnh lịch sử <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>
    </div>
  );
}
