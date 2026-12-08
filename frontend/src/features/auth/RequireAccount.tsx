import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAccount } from "./account";

export function RequireAccount() {
  const { pathname, search } = useLocation();
  const { loading, user } = useAccount();
  if (loading) return <p role="status">Đang kiểm tra đăng nhập…</p>;
  if (user) return <Outlet />;
  return <Navigate replace to={`/dang-nhap?${new URLSearchParams({ ve: pathname + search })}`} />;
}
