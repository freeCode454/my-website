"use client";

import { useEffect, useState } from "react";
import { copyText } from "@/lib/clipboard";
import styles from "./reading-controls.module.css";

const SIZES = [14, 15, 16, 17, 18, 19] as const;
const DEFAULT_INDEX = 2;
const BODY_ID = "article-body";

/**
 * 阅读控制：黑体/衬线切换、字号增减、复制链接。
 * 通过给正文元素设置自定义属性来生效，正文本身是服务端渲染的静态 HTML。
 */
export function ReadingControls() {
  const [sizeIndex, setSizeIndex] = useState(DEFAULT_INDEX);
  const [serif, setSerif] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const body = document.getElementById(BODY_ID);
    if (!body) return;
    body.style.setProperty("--reading-size", `${SIZES[sizeIndex]}px`);
    body.style.setProperty(
      "--body-font-family",
      serif ? "var(--font-serif)" : "var(--font-sans)",
    );
  }, [sizeIndex, serif]);

  const copyLink = async () => {
    const ok = await copyText(window.location.href);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className={styles.controls}>
      <div className={styles.seg} role="group" aria-label="字体">
        <button
          type="button"
          className={serif ? undefined : styles.segOn}
          aria-pressed={!serif}
          onClick={() => setSerif(false)}
        >
          黑体
        </button>
        <button
          type="button"
          className={serif ? styles.segOn : undefined}
          aria-pressed={serif}
          onClick={() => setSerif(true)}
        >
          衬线
        </button>
      </div>

      <div className={styles.fs} role="group" aria-label="字号">
        <button
          type="button"
          className={styles.fsBtn}
          onClick={() => setSizeIndex((index) => Math.max(0, index - 1))}
          disabled={sizeIndex === 0}
          aria-label="减小字号 A−"
        >
          A−
        </button>
        <output className={styles.fsValue} aria-live="polite">
          {SIZES[sizeIndex]}px
        </output>
        <button
          type="button"
          className={styles.fsBtn}
          onClick={() =>
            setSizeIndex((index) => Math.min(SIZES.length - 1, index + 1))
          }
          disabled={sizeIndex === SIZES.length - 1}
          aria-label="增大字号 A＋"
        >
          A＋
        </button>
      </div>

      <button
        type="button"
        className={styles.iconBtn}
        onClick={copyLink}
        aria-label={copied ? "链接已复制" : "复制本文链接"}
        title={copied ? "链接已复制" : "复制本文链接"}
      >
        {copied ? (
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
            <path
              d="M4 10.5l4 4 8-9"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
            <path
              d="M8.5 11.5a3.5 3.5 0 0 0 5 0l2.5-2.5a3.5 3.5 0 0 0-5-5l-1 1M11.5 8.5a3.5 3.5 0 0 0-5 0L4 11a3.5 3.5 0 0 0 5 5l1-1"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
