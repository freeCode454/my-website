#!/usr/bin/env bash
# my-website 部署 / 更新 / 回滚脚本（以 root 运行；安装到 /usr/local/sbin/my-website-deploy）
#
# 用法：
#   sudo /usr/local/sbin/my-website-deploy                 # 拉取 origin/master 并构建、重启（无新提交则直接退出）
#   sudo /usr/local/sbin/my-website-deploy --rebuild       # 不拉代码，按当前环境变量重建并重启（改完 /etc/my-website.env 后用）
#   sudo /usr/local/sbin/my-website-deploy --ref=<commit>  # 临时切到指定提交构建（回滚/排查）；再执行无参数命令即回到 master 最新
#
# 设计要点：
#   - 只做 fast-forward（git merge --ff-only）拉更新，不执行 force / reset，不覆盖服务器上的本地改动（有冲突会中止）
#   - flock 防并发：webhook 连续触发、定时器与手动执行同时发生时只有一个真正构建
#   - 以普通用户（默认 mywebsite）执行 git / npm，systemd 由 root 重启服务
#   - 环境变量从 /etc/my-website.env 读取（root 600），构建期（SITE_URL 进 sitemap/canonical）与运行期共用同一份
#   - 只输出变量名校验结果，绝不打印变量值
#
# 可用环境变量覆盖默认路径：APP_DIR APP_USER APP_HOME ENV_FILE SERVICE_NAME BRANCH LOG_FILE HEALTH_URL

set -euo pipefail

APP_DIR="${APP_DIR:-/opt/my-website}"
APP_USER="${APP_USER:-mywebsite}"
APP_HOME="${APP_HOME:-/var/lib/mywebsite}"
ENV_FILE="${ENV_FILE:-/etc/my-website.env}"
SERVICE_NAME="${SERVICE_NAME:-my-website}"
BRANCH="${BRANCH:-master}"
LOCK_FILE="${LOCK_FILE:-/run/my-website-deploy.lock}"
LOG_FILE="${LOG_FILE:-/var/log/my-website-deploy.log}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:3000/}"
NPM_BIN="${NPM_BIN:-/usr/bin/npm}"
GIT_BIN="${GIT_BIN:-/usr/bin/git}"
RUNUSER_BIN="${RUNUSER_BIN:-/usr/sbin/runuser}"
CURL_BIN="${CURL_BIN:-/usr/bin/curl}"
SYSTEMCTL_BIN="${SYSTEMCTL_BIN:-/usr/bin/systemctl}"

MODE="deploy"
REF=""

usage() {
  cat <<'EOF'
用法：
  my-website-deploy                 拉取 origin/master 最新提交并构建、重启（无新提交则跳过）
  my-website-deploy --rebuild       不拉代码，按当前环境变量重新构建并重启（改完 /etc/my-website.env 后用）
  my-website-deploy --ref=<commit>  临时切到指定提交并构建（回滚/排查）；再执行无参数命令可回到 master 最新
  my-website-deploy --help          显示本帮助
EOF
}

for arg in "$@"; do
  case "$arg" in
    --rebuild) MODE="rebuild" ;;
    --ref=*)
      MODE="ref"
      REF="${arg#--ref=}"
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "未知参数：$arg" >&2
      usage
      exit 2
      ;;
  esac
done

if [ "$(id -u)" -ne 0 ]; then
  echo "请以 root 运行（例如：sudo $0）" >&2
  exit 1
fi

# 日志同时输出到终端并追加到日志文件
if [ -d "$(dirname "$LOG_FILE")" ]; then
  exec > >(tee -a "$LOG_FILE") 2>&1
fi

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }
die() {
  log "✗ $*"
  exit 1
}

# 防并发：同一时间只允许一个部署在跑
exec 9>"$LOCK_FILE"
if ! flock -n 9; then
  log "已有部署在进行中，本次跳过"
  exit 0
fi

id "$APP_USER" >/dev/null 2>&1 || die "系统用户 $APP_USER 不存在（见 docs/deploy-guide-cloud.md 首次部署步骤）"
[ -d "$APP_DIR/.git" ] || die "$APP_DIR 不是 git 仓库"
[ -f "$ENV_FILE" ] || die "缺少环境变量文件 $ENV_FILE（模板见 deploy/env.example）"
[ -x "$NPM_BIN" ] || die "找不到 npm：$NPM_BIN（Node.js 22 是否已安装？）"
[ -x "$RUNUSER_BIN" ] || die "找不到 runuser：$RUNUSER_BIN"

log "===== 开始部署（模式：$MODE，分支：$BRANCH）====="

# 读取环境变量并校验必填项（只输出变量名，不输出值）
set +u
# shellcheck disable=SC1090
source "$ENV_FILE"
set -u
missing=()
for name in SITE_URL AUTH_SECRET ADMIN_PASSWORD GITHUB_TOKEN GITHUB_OWNER GITHUB_REPO GITHUB_BRANCH; do
  if [ -z "${!name:-}" ]; then
    missing+=("$name")
  fi
done
if [ "${#missing[@]}" -gt 0 ]; then
  die "环境变量缺失：${missing[*]}（请检查 $ENV_FILE，模板见 deploy/env.example）"
fi
export SITE_URL AUTH_SECRET ADMIN_PASSWORD GITHUB_TOKEN GITHUB_OWNER GITHUB_REPO GITHUB_BRANCH

run_as_app() {
  "$RUNUSER_BIN" -u "$APP_USER" -- env \
    HOME="$APP_HOME" \
    PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" \
    "$@"
}

git_app() {
  run_as_app "$GIT_BIN" -C "$APP_DIR" -c safe.directory="$APP_DIR" "$@"
}

OLD_HEAD="$(git_app rev-parse HEAD 2>/dev/null || echo "")"
NEED_INSTALL=0
[ -d "$APP_DIR/node_modules" ] || NEED_INSTALL=1

case "$MODE" in
  deploy)
    log "拉取 origin/$BRANCH …"
    git_app fetch --prune origin "$BRANCH"
    TARGET="$(git_app rev-parse "origin/$BRANCH")"
    if [ -n "$OLD_HEAD" ] && [ "$OLD_HEAD" = "$TARGET" ]; then
      log "已是 origin/$BRANCH 最新提交（${TARGET:0:7}），无需重建"
      exit 0
    fi
    # 正常位于 $BRANCH 分支；若之前用 --ref 回滚过会处于 detached HEAD，这里切回分支
    git_app checkout "$BRANCH"
    git_app merge --ff-only "origin/$BRANCH"
    NEW_HEAD="$(git_app rev-parse HEAD)"
    log "代码更新：${OLD_HEAD:0:7} → ${NEW_HEAD:0:7}"
    if [ -n "$OLD_HEAD" ] && git_app diff --name-only "$OLD_HEAD" "$NEW_HEAD" | grep -qE '^(package-lock\.json|package\.json)$'; then
      NEED_INSTALL=1
    fi
    ;;
  ref)
    [ -n "$REF" ] || die "--ref 需要提交号或标签"
    log "切换到指定提交 $REF …"
    git_app fetch --prune origin --tags
    git_app rev-parse --verify "${REF}^{commit}" >/dev/null 2>&1 || die "找不到提交 $REF（可先 git fetch 或确认提交号）"
    git_app checkout --detach "$REF"
    NEW_HEAD="$(git_app rev-parse HEAD)"
    log "当前检出：${NEW_HEAD:0:7}（回滚/排查模式）"
    if [ -n "$OLD_HEAD" ] && git_app diff --name-only "$OLD_HEAD" "$NEW_HEAD" | grep -qE '^(package-lock\.json|package\.json)$'; then
      NEED_INSTALL=1
    fi
    ;;
  rebuild)
    NEW_HEAD="$OLD_HEAD"
    log "跳过代码更新，仅按当前环境变量重建"
    ;;
esac

if [ "$NEED_INSTALL" = "1" ]; then
  log "安装依赖（npm ci）…"
  (cd "$APP_DIR" && run_as_app "$NPM_BIN" ci --no-audit --no-fund)
fi

log "构建（npm run build，含内容校验与 Pagefind 索引）…"
BUILD_START=$(date +%s)
(cd "$APP_DIR" && run_as_app "$NPM_BIN" run build)
log "构建完成，用时 $(( $(date +%s) - BUILD_START )) 秒"

log "重启服务 $SERVICE_NAME …"
"$SYSTEMCTL_BIN" restart "$SERVICE_NAME"

# 健康检查：首页返回 200 才算成功
ok=0
for _ in $(seq 1 15); do
  if "$CURL_BIN" -fsS -o /dev/null --max-time 3 "$HEALTH_URL"; then
    ok=1
    break
  fi
  sleep 1
done

if [ "$ok" != "1" ]; then
  log "✗ 健康检查失败：$HEALTH_URL 无响应。最近服务日志："
  journalctl -u "$SERVICE_NAME" -n 40 --no-pager || true
  exit 1
fi

log "✓ 部署完成：线上提交 ${NEW_HEAD:0:7}，首页健康检查通过（$HEALTH_URL）"
