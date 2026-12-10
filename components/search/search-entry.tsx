"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadSearchUi } from "./load-ui";
import styles from "./search-entry.module.css";

type ModalElement = HTMLElement & { open?: () => void };

/**
 * 顶栏搜索入口 + Pagefind 弹窗。
 *
 * - 触发按钮由 React 渲染（首屏即存在，不产生布局抖动）；
 *   组件 UI 只在浏览器端按需加载，弹窗本体是 <pagefind-modal>。
 * - `/` 在非输入态打开弹窗并聚焦输入框（F-11）。
 */
export function SearchEntry() {
  const modalRef = useRef<HTMLElement | null>(null);
  const [expanded, setExpanded] = useState(false);

  const open = useCallback(async () => {
    try {
      await loadSearchUi();
    } catch {
      // 组件加载失败时不阻断页面；按钮保持可点，用户可重试
      return;
    }

    const modal = modalRef.current as ModalElement | null;
    if (!modal || typeof modal.open !== "function") return;

    modal.open();
    setExpanded(true);

    // 弹窗关闭（Esc / 点遮罩 / 点结果）后把状态同步回按钮
    const dialog = modal.querySelector("dialog");
    dialog?.addEventListener("close", () => setExpanded(false), { once: true });
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "/") return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const active = document.activeElement;
      const isTyping =
        active instanceof HTMLElement &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.isContentEditable);
      if (isTyping) return;

      event.preventDefault();
      void open();
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={styles.trigger}
        aria-label="搜索文章"
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-keyshortcuts="/"
        onClick={() => void open()}
      >
        <svg
          className={styles.icon}
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="8.5" cy="8.5" r="5.2" />
          <path d="M12.6 12.6 17 17" />
        </svg>
        <span className={styles.text}>搜索</span>
        <kbd className={styles.kbd} aria-hidden="true">
          /
        </kbd>
      </button>

      <pagefind-modal ref={modalRef} />
    </>
  );
}
