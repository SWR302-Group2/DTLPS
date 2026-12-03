import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen } from "lucide-react";

export function NotFound() {
  return (
    <section className="panel empty not-found">
      <span className="empty-icon"><BookOpen size={26} /></span>
      <h1>Không tìm thấy trang</h1>
      <p>Về thư viện để chọn bài và tiếp tục luyện.</p>
      <Link to="/thu-vien" className="button primary"><ArrowLeft size={17} /> Về thư viện</Link>
    </section>
  );
}
