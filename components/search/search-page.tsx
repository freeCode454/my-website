"use client";

import { useEffect, useState } from "react";
import { loadSearchUi } from "./load-ui";
import styles from "./search-page.module.css";

/**
 * /search 页面里的搜索面板：输入框 + 结果统计 + 结果列表。
 * 与顶栏弹窗共用同一份 Pagefind 索引，组件 UI 同样按需加载。
 */
export function SearchPanel() {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let alive = true;
    loadSearchUi().then(
      () => {
        if (alive) setState("ready");
      },
      () => {
        if (alive) setState("failed");
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className={styles.panel}>
      <pagefind-input placeholder="搜索文章" />
      <pagefind-summary />
      <pagefind-results />

      {state === "loading" ? (
        <p className={styles.hint} role="status">
          正在加载搜索组件…
        </p>
      ) : null}
      {state === "failed" ? (
        <p className={styles.error} role="alert">
          搜索组件加载失败。开发环境没有索引属于预期，请用{" "}
          <code>npm run build && npm start</code> 验证真实搜索。
        </p>
      ) : null}
    </div>
  );
}
