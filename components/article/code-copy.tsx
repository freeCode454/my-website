"use client";

import { useEffect } from "react";
import { copyText } from "@/lib/clipboard";

/**
 * 提示词库代码块的复制按钮。
 * 正文是服务端注入的静态 HTML，这里用事件委托处理点击。
 */
export function CodeCopy() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest<HTMLButtonElement>("[data-copy-code]");
      if (!button) return;

      const figure = button.closest("figure");
      const pre = figure?.querySelector("pre");
      const text = pre?.textContent ?? "";
      if (!text) return;

      const flash = (label: string) => {
        button.textContent = label;
        window.setTimeout(() => {
          button.textContent = "复制";
        }, 1500);
      };

      copyText(text).then((ok) => flash(ok ? "已复制" : "复制失败"));
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
