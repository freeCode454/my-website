import styles from "./page.module.css";

/** 里程碑 3 的占位页：只验证登录链路，内容列表在里程碑 4 接入 GitHub 后替换。 */
export default function AdminHomePage() {
  return (
    <div className={styles.placeholder}>
      <h1 className={styles.title}>内容管理</h1>
      <p className={styles.desc}>登录成功。内容列表正在接入中。</p>
    </div>
  );
}
