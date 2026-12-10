"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "./logout-button.module.css";

/** 退出登录：清 Cookie 后回到登录页 */
export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    try {
      await fetch("/api/auth/admin/logout", { method: "POST" });
    } finally {
      setPending(false);
      router.replace("/admin/login");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      className={styles.button}
      onClick={logout}
      disabled={pending}
    >
      {pending ? "退出中…" : "退出登录"}
    </button>
  );
}
