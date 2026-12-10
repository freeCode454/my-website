import type { Metadata } from "next";
import { SearchPanel } from "@/components/search/search-page";
import styles from "./search.module.css";

export const metadata: Metadata = {
  title: "搜索",
  description: "站内搜索：按关键词查找全站公开内容。",
  // 搜索页是空壳，不进搜索引擎索引；Pagefind 索引里也不含本页（无 data-pagefind-body）
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <div className={`wrap ${styles.page}`}>
      <header className={styles.head}>
        <h1>搜索</h1>
        <p>
          输入关键词即可检索全站公开内容；草稿不会出现在结果里。也可以在任意页面按{" "}
          <kbd>/</kbd> 打开搜索弹窗。
        </p>
      </header>

      <SearchPanel />
    </div>
  );
}
