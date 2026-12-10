/** 展示层格式化工具。日期一律按 UTC 处理，避免时区把 YYYY-MM-DD 挪走一天。 */

const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

const numberFormatter = new Intl.NumberFormat("zh-CN");

export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** 时间线用的「月.日」写法，如 12.09 */
export function formatMonthDay(date: Date): string {
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${month}.${day}`;
}

export function formatYear(date: Date): string {
  return String(date.getUTCFullYear());
}

export function weekdayLabel(date: Date): string {
  return WEEKDAYS[date.getUTCDay()];
}

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** 统计卡片用：一万以上折成「x.x 万」 */
export function formatCount(value: number): { num: string; unit: string } {
  if (value >= 10000) {
    return { num: (value / 10000).toFixed(1), unit: "万" };
  }
  return { num: formatNumber(value), unit: "" };
}

/** 去掉空白后的字符数，作为「字数」口径 */
export function countChars(text: string): number {
  return text.replace(/\s+/g, "").length;
}

/** 中文阅读速度按每分钟约 400 字估算 */
export function readingMinutes(chars: number): number {
  return Math.max(1, Math.round(chars / 400));
}
