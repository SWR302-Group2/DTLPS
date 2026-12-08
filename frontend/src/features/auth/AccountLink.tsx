import { Link } from "react-router-dom";
import { useAccount } from "./account";

export function AccountLink({ className }: { className: string }) {
  const { user } = useAccount();
  return <Link to={user ? "/tai-khoan" : "/dang-nhap"} className={className}>
    {user ? "Tài khoản" : "Đăng nhập"}
  </Link>;
}
