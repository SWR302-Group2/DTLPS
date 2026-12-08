import { useState } from "react";
import { Link } from "react-router-dom";
import { auth, useAccount } from "./account";

export function AccountLink({ className }: { className: string }) {
  const { user } = useAccount();
  const [issue, setIssue] = useState("");
  if (!user || !auth) return <Link to="/dang-nhap" className={className}>Đăng nhập</Link>;
  const client = auth;
  return <button type="button" className={className} title={issue || undefined} onClick={async () => {
    const { error } = await client.signOut({ scope: "local" });
    setIssue(error ? "Chưa đăng xuất được. Bấm để thử lại." : "");
  }}>{issue ? "Thử đăng xuất" : "Đăng xuất"}</button>;
}
