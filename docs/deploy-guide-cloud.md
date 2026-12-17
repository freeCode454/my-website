# 云服务器部署操作清单（阿里云自建 · 当前主方案）

- 适用版本：`master` 分支当前代码（Next.js 16 + Pagefind + `/admin` 在线编辑）
- 方案：**阿里云服务器（Ubuntu LTS）+ 自购域名 + Caddy 自动 HTTPS + systemd 常驻 + GitHub webhook 自动重建上线**
- 配套文件：全部在仓库 [`deploy/`](../deploy/) 目录（Caddyfile、systemd unit、部署脚本、webhook 监听器、env 模板）
- 预计耗时：首次 1–2 小时；之后每次更新全自动
- 安全提醒：本文不含任何真实密钥。所有密钥由你在本机/服务器生成并只填进服务器上的 `/etc/my-website.env` 等文件，**不要发到聊天、不要提交进仓库、不要加 `NEXT_PUBLIC_` 前缀**
- 与旧文档的关系：原 Vercel 指南 [`deploy-guide.md`](deploy-guide.md) 保留为**备选方案**，生产以本文为准

---

## 0. 方案总览

```text
读者访问  https://你的域名 ──► Caddy（80→443，自动证书）──► 127.0.0.1:3000（next start，systemd 常驻）

内容更新  /admin 保存 ─► GitHub Contents API 提交 commit（master）
          GitHub webhook ─► 服务器 127.0.0.1:9000 监听器（校验 HMAC）
          ─► /usr/local/sbin/my-website-deploy
               git fetch + merge --ff-only → npm ci（锁文件变化时）→ npm run build（含 Pagefind）
               → systemctl restart my-website → 首页健康检查
          ≈ 1–3 分钟上线（与 Vercel 体验一致）

备选触发  方案 B：systemd timer 每 3 分钟检查 origin/master，有新提交才构建重启（无需公网 webhook 入口）
手动      随时执行 sudo /usr/local/sbin/my-website-deploy
```

**推荐方案 A（GitHub webhook）**：`/admin` 保存后秒级触发、约 1–3 分钟上线；需要暴露一个 HTTPS 路径 `/hooks/deploy` 并用 webhook secret 做 HMAC 校验。
**备选方案 B（定时轮询）**：不暴露任何额外入口，最多延迟 3 分钟 + 构建时间；适合不想开 webhook 的情况。两者可同时启用（脚本 `flock` 防并发），一般二选一即可。

仓库侧已就绪（无需改动）：`package.json` 声明 `engines.node = 22.x`；`npm run build` 自动触发 `postbuild`（Pagefind 索引生成 + 页数/zh-cn 校验）；不需要 `vercel.json`。

---

## 1. 购买建议

### 1.1 云服务器（阿里云）

| 项目 | 建议 | 说明 |
| --- | --- | --- |
| 产品 | 轻量应用服务器（上手简单）或 ECS 经济型 e 实例均可 | 个人站不需要 SLB/RDS/OSS |
| 规格 | **2 vCPU / 2 GiB 起** | 构建期（Next.js + Shiki + Pagefind）内存峰值约 1–1.5 GiB，运行期很轻；1 GiB 需自建 swap，构建慢且易失败，不推荐 |
| 磁盘 | 20–40 GB（系统盘即可） | 代码+依赖 `.next`+`node_modules` 约 750 MB，足够放多个历史构建 |
| 带宽 | 1–3 Mbps 足够 | 页面以静态文本为主（单页压缩后约 10–150 KB），搜索索引 623 KB；后续图片多再按量升带宽 |
| 镜像 | **Ubuntu 22.04 LTS 或 24.04 LTS（64 位）** | 本指南以 Ubuntu 为准 |
| 登录方式 | 优先 SSH 密钥；至少设置强密码 | 阿里云控制台可绑定密钥对 |
| 安全组 / 防火墙 | 入方向**只放行 22、80、443**（22 建议限制为自己常用 IP）；出方向默认全开 | 应用监听 3000、webhook 监听 9000 都只绑定 `127.0.0.1`，不需要对外放行 |
| 地域 | 面向中国大陆读者：**中国大陆地域**（华东/华北/华南等），但域名需 **ICP 备案**；不想备案：**香港 / 新加坡** 等中国香港及海外地域，免备案 | 大陆地域 + 已备案域名通常访问最快；备案周期一般 1–2 周（以阿里云备案系统为准），备案完成前域名 80/443 访问会受限 |

> 若只有 1 GiB 内存：先创建 2 GB swap 再继续（`fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile`，并写入 `/etc/fstab`），但不作为推荐配置。

### 1.2 域名

- 在阿里云（或其他注册商）购买域名，完成**实名认证**；
- 在域名解析（DNS）里添加 **A 记录**：主机记录 `@` → 服务器公网 IP；需要 `www` 再加一条 `www` → 同一 IP；
- **中国大陆地域的服务器**：域名必须先在阿里云完成 **ICP 备案** 并接入，否则 80/443 不能用域名正常访问；
- HTTPS 证书不用买：Caddy 会自动向 Let's Encrypt / ZeroSSL 申请并续期；
- 解析生效验证：`ping 你的域名` 或 `nslookup 你的域名` 返回服务器公网 IP。

---

## 2. 首次部署步骤（复制即用）

> 以 Ubuntu 22.04/24.04 为例，用 `root` 或有 `sudo` 权限的账号 SSH 登录服务器执行。把示例中的 `your-domain.example.com` 换成你的真实域名。

### 2.1 基础环境：Node.js 22、Git、Caddy

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y git curl ca-certificates debian-keyring debian-archive-keyring apt-transport-https gnupg

# Node.js 22 LTS（NodeSource 官方源）
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
node -v    # 期望 v22.x

# Caddy（官方源，自动 HTTPS）
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
  | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
  | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

### 2.2 专用系统用户、代码目录、拉取代码

站点以无登录 shell 的系统用户 `mywebsite` 运行；其 home 目录 `/var/lib/mywebsite` 用来保存只读 deploy key，代码放在 `/opt/my-website`。

```bash
# 1) 专用用户与代码目录
sudo useradd --system --create-home --home-dir /var/lib/mywebsite --shell /usr/sbin/nologin mywebsite
sudo mkdir -p /opt/my-website
sudo chown mywebsite:mywebsite /opt/my-website

# 2) 仓库是 Private 时：生成只读 deploy key
sudo -u mywebsite -H mkdir -p /var/lib/mywebsite/.ssh
sudo chmod 700 /var/lib/mywebsite/.ssh
sudo -u mywebsite -H ssh-keygen -t ed25519 -N "" -C "my-website-deploy" -f /var/lib/mywebsite/.ssh/id_ed25519
sudo -u mywebsite -H cat /var/lib/mywebsite/.ssh/id_ed25519.pub
```

把上面输出的**公钥**添加到 GitHub：仓库 → Settings → **Deploy keys** → Add deploy key（标题随意，**不要勾选 Allow write access**，只读即可）。然后写入 GitHub 主机指纹并克隆：

```bash
sudo ssh-keyscan -t ed25519 github.com 2>/dev/null | sudo tee /var/lib/mywebsite/.ssh/known_hosts >/dev/null
sudo chown mywebsite:mywebsite /var/lib/mywebsite/.ssh/known_hosts
sudo chmod 600 /var/lib/mywebsite/.ssh/known_hosts

# 私有仓库用 SSH 地址：
sudo -u mywebsite -H git clone git@github.com:freeCode454/my-website.git /opt/my-website
# 如果仓库是 Public：可跳过 deploy key，直接
# sudo -u mywebsite -H git clone https://github.com/freeCode454/my-website.git /opt/my-website
```

### 2.3 写环境变量 `/etc/my-website.env`（7 个）

```bash
sudo cp /opt/my-website/deploy/env.example /etc/my-website.env
sudo chmod 600 /etc/my-website.env
sudo nano /etc/my-website.env
```

逐项填写（只存在于服务器，root 600）：

| 名称 | 用途 | 生成 / 取值 |
| --- | --- | --- |
| `SITE_URL` | canonical / sitemap / robots 的站点根地址（**构建期**写入产物） | `https://你的域名`，无尾斜杠 |
| `AUTH_SECRET` | 管理员会话 Cookie `kb_admin` 的 AES-256-GCM 密钥（≥ 32 字节） | `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `ADMIN_PASSWORD` | 管理员登录密码（仅作者，≥ 20 位随机） | `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"` |
| `GITHUB_TOKEN` | `/admin` 读写仓库（Contents API） | GitHub fine-grained PAT，仅选 `freeCode454/my-website`，权限 **Contents: Read and write**，设有效期并记轮换；步骤见 §2.3.1 |
| `GITHUB_OWNER` | 仓库所有者 | `freeCode454` |
| `GITHUB_REPO` | 仓库名 | `my-website` |
| `GITHUB_BRANCH` | 内容分支（与仓库生产分支一致） | `master` |

注意事项：

- 文件格式 `KEY=值`，**不要加引号**、不要在值里留空格或行尾注释；
- 全部是服务端变量，**不要加 `NEXT_PUBLIC_` 前缀**；
- 不需要配置 `GITHUB_API_BASE`（那是本地 mock 联调用的）；
- 修改任何变量后执行 `sudo /usr/local/sbin/my-website-deploy --rebuild` 重新构建才生效（`SITE_URL` 在构建期进 sitemap/canonical）。

#### 2.3.1 GITHUB_TOKEN 生成步骤（fine-grained PAT）

1. GitHub 头像 → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token；
2. Resource owner 选 `freeCode454`；Repository access 选 **Only select repositories** → 只勾 `my-website`；
3. Repository permissions 只给 **Contents: Read and write**（Metadata 自动只读）；不要给 Actions/Administration/Secrets/Webhooks；
4. Expiration 建议 90 天–1 年，记好到期提醒；生成后立即粘贴到 `/etc/my-website.env` 的 `GITHUB_TOKEN`（只显示一次）。

### 2.4 安装 systemd 单元与部署脚本

```bash
cd /opt/my-website
sudo cp deploy/my-website.service deploy/my-website-deploy.service deploy/my-website-deploy.timer deploy/my-website-webhook.service /etc/systemd/system/
# 部署脚本与 webhook 监听器安装到 root 所有目录：应用用户（mywebsite）无法修改它们，避免提权风险
sudo install -m 755 deploy/deploy.sh /usr/local/sbin/my-website-deploy
sudo install -m 755 deploy/webhook-server.mjs /usr/local/sbin/my-website-webhook.mjs
sudo systemctl daemon-reload
sudo systemctl enable my-website.service
```

> 以后拉取到新版 `deploy/` 文件时，需要重新执行上面两条 `install`（重启 webhook 服务）以更新 root 副本；`sudo /usr/local/sbin/my-website-deploy` 只负责站点本身。

### 2.5 首次构建并启动站点

```bash
sudo /usr/local/sbin/my-website-deploy --rebuild
```

它会：读取 `/etc/my-website.env` → 首次 `npm ci` → `npm run build`（内容校验 + Pagefind 生成/校验）→ 启动 `my-website.service` → 健康检查 `http://127.0.0.1:3000/`。看到 `✓ 部署完成` 即成功；再确认：

```bash
sudo systemctl status my-website --no-pager
curl -I http://127.0.0.1:3000/
```

构建日志会追加到 `/var/log/my-website-deploy.log`。

### 2.6 配置 Caddy 反向代理与 HTTPS

```bash
sudo cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.bak 2>/dev/null || true
sudo nano /etc/caddy/Caddyfile      # 按 deploy/Caddyfile.example 写，替换域名为你的真实域名
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

`deploy/Caddyfile.example` 要点：`你的域名 { encode zstd gzip ... reverse_proxy 127.0.0.1:3000 }`。确保 DNS A 记录已生效、安全组放行 80/443，Caddy 会自动申请证书并把 http 跳转到 https。验证：

```bash
curl -I https://your-domain.example.com/
sudo journalctl -u caddy -n 30 --no-pager
```

> 使用 webhook 方案时，记得取消 Caddyfile 中 `handle /hooks/deploy { reverse_proxy 127.0.0.1:9000 }` 的注释并再次 `reload`（见 §3）。

### 2.7 安全组与首次自检

- 阿里云控制台 → 服务器 → 安全组/防火墙：入方向只保留 **22（建议限制来源 IP）、80、443**；
- 浏览器打开 `https://你的域名` 正常；`/sitemap.xml` 中域名是 `SITE_URL`；`/admin` 能登录并看到内容列表。

---

## 3. 自动更新：/admin 保存后云服务器如何上线（重点）

`/admin` 保存只会向 GitHub 的 `master` 提交一次 commit（服务器用的是 GitHub 最新内容，见架构 5.3）。云服务器没有 Vercel 的 Git 集成，必须自己把新提交拉下来重建。**推荐方案 A**，备选方案 B，二者都靠同一个部署脚本 `/usr/local/sbin/my-website-deploy`。

### 方案 A（推荐）：GitHub webhook + secret 校验 → 秒级触发

**原理**：仓库新增/更新 GitHub Webhook → 每次 push（含 `/admin` 保存产生的提交）GitHub 向 `https://你的域名/hooks/deploy` POST 事件 → Caddy 反代到本机 `127.0.0.1:9000` 的监听器 → 校验 `X-Hub-Signature-256`（HMAC-SHA256）→ 确认是 `master` 分支且仓库正确 → 异步执行 `/usr/local/sbin/my-website-deploy`。

**服务器配置：**

```bash
# 1) 生成 webhook secret（32 字节随机十六进制；本地或服务器上执行均可）
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 2) 写监听器环境变量
sudo cp /opt/my-website/deploy/webhook.env.example /etc/my-website-webhook.env
sudo chmod 600 /etc/my-website-webhook.env
sudo nano /etc/my-website-webhook.env
#   DEPLOY_WEBHOOK_SECRET=<上面生成的随机串>
#   DEPLOY_REPO=freeCode454/my-website      （取消注释：只接受本仓库）
#   DEPLOY_BRANCH=master                    （默认即 master）

# 3) 让 Caddy 暴露 /hooks/deploy（取消 Caddyfile 中对应注释后）
sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy

# 4) 启动监听器（只绑定 127.0.0.1:9000）
sudo systemctl enable --now my-website-webhook.service
sudo systemctl status my-website-webhook --no-pager
ss -ltnp | grep 9000     # 期望只有 127.0.0.1:9000
```

**GitHub 仓库配置：**

1. 仓库 → Settings → **Webhooks** → Add webhook；
2. **Payload URL**：`https://你的域名/hooks/deploy`；
3. **Content type**：`application/json`；
4. **Secret**：与 `/etc/my-website-webhook.env` 里的 `DEPLOY_WEBHOOK_SECRET` 完全一致；
5. SSL verification：Enable；Events：选 **Just the push event**；Active 勾选 → Add webhook；
6. 保存后 GitHub 会立即发一次 `ping`：在 Recent Deliveries 里应看到 **200**（`{"ok":true,"pong":true}`）。之后 push 或 `/admin` 保存时，投递结果应为 **202**（`{"accepted":true}`）。

**验证链路**：`/admin` 登录 → 打开一篇文章，改一个字保存（提示「已提交到 GitHub，Vercel 将在约 1–3 分钟内自动部署」——该文案沿用架构口径，云服务器上同样约 1–3 分钟）→ 看日志：

```bash
sudo journalctl -u my-website-webhook -f      # 触发记录
sudo tail -f /var/log/my-website-deploy.log   # 拉取/构建/重启/健康检查
```

**安全要点：**

- secret 至少 32 位随机，仅存在 `/etc/my-website-webhook.env`（600）与 GitHub webhook 设置里，不进仓库、不进聊天、不打印日志；
- 监听器**先验 HMAC（常数时间比较）再解析内容**，签名不符直接 401；限制请求体 5 MB；
- 只接受 `push` 事件且 `ref === refs/heads/master`、仓库为 `freeCode454/my-website`，其余事件一律忽略（不执行任何 payload 内容）；
- 监听器只绑定 `127.0.0.1:9000`，公网只经 Caddy 的 HTTPS 路径访问；想更严可在 Caddy 里只放行 GitHub hook 的源 IP（[GitHub meta API](https://api.github.com/meta) 的 `hooks` 段），或干脆改用方案 B；
- 监听器以 root 运行只为重启 systemd 服务；它只做「验签 + 触发固定脚本」两件事，执行目标是 root 所有的 `/usr/local/sbin/my-website-deploy`（应用用户不可改）；
- GitHub 签名不含时间戳、不能防重放；但部署是幂等的（脚本发现 `HEAD == origin/master` 会直接跳过），重放不会产生额外操作。

### 方案 B（备选）：systemd timer 定时轮询 + 手动一键脚本

不暴露任何公网入口，适合不想开放 webhook 路径的情况：

```bash
sudo systemctl enable --now my-website-deploy.timer
systemctl list-timers my-website-deploy.timer
sudo journalctl -u my-website-deploy -n 20 --no-pager
```

- 每 3 分钟执行一次 `my-website-deploy`：`git fetch` 发现 `origin/master` 有新提交才安装依赖/构建/重启，否则 1 秒内退出；
- 延迟 = 最多约 3 分钟 + 构建时间；
- 随时可手动立即触发：`sudo /usr/local/sbin/my-website-deploy`。

> A 与 B 可同时用（`flock` 保证不会并发构建）；日常只选一个即可。

### 手动一键脚本（所有模式）

| 命令 | 作用 |
| --- | --- |
| `sudo /usr/local/sbin/my-website-deploy` | 拉取 `origin/master`（fast-forward only）→ 需要时 `npm ci` → 构建 → 重启 → 健康检查；无新提交直接退出 |
| `sudo /usr/local/sbin/my-website-deploy --rebuild` | 不拉代码，仅按当前 `/etc/my-website.env` 重新构建并重启（改环境变量后用） |
| `sudo /usr/local/sbin/my-website-deploy --ref=<commit>` | 临时切到指定提交构建（紧急回滚/排查）；再执行无参数命令回到 `master` 最新 |
| `sudo systemctl start my-website-deploy.service` | 通过 systemd 触发一次（日志进 journald） |

脚本行为说明：只做 `git merge --ff-only`，不做 force / reset；服务器上有本地改动或分叉会中止并报错；同一时间只允许一个部署（`flock`）；只输出变量名校验，不打印变量值；每次部署都追加日志到 `/var/log/my-website-deploy.log`。

---

## 4. 日志

```bash
sudo journalctl -u my-website -f            # Next.js 服务（next start）
sudo journalctl -u my-website-webhook -f    # webhook 监听器（触发/忽略/验签失败）
sudo journalctl -u my-website-deploy -f     # timer 触发的部署（方案 B）
sudo journalctl -u caddy -f                 # Caddy 访问/证书日志
sudo tail -n 100 /var/log/my-website-deploy.log   # 部署脚本完整日志（构建输出也在这里）
```

- 日志里不应出现任何密钥；如发现，立即轮换对应密钥；
- 查看磁盘：`df -h`；日志轮转由 systemd journald 自动管理，`/var/log/my-website-deploy.log` 变大时可手动清理或配置 logrotate。

---

## 5. 更新、回滚与恢复

### 5.1 日常更新

- **内容更新**：`/admin` 保存或本地 `git push` 到 `master` → 方案 A（webhook）秒级触发或方案 B（timer）数分钟内触发 → 约 1–3 分钟上线；
- **只改了环境变量**（如换 token、换密码、改 SITE_URL）：编辑 `/etc/my-website.env` → `sudo /usr/local/sbin/my-website-deploy --rebuild`；
- **拉取到新版 `deploy/` 文件后**（部署脚本/unit/Caddy 示例有变化）：
  ```bash
  cd /opt/my-website
  sudo install -m 755 deploy/deploy.sh /usr/local/sbin/my-website-deploy
  sudo install -m 755 deploy/webhook-server.mjs /usr/local/sbin/my-website-webhook.mjs
  sudo systemctl restart my-website-webhook   # 仅当 webhook-server.mjs 有更新
  ```
  unit 文件有更新时重新 `cp` 到 `/etc/systemd/system/` 并 `systemctl daemon-reload`。

### 5.2 回滚

- **内容写错**（推荐，保持 Git 为唯一事实源）：本地 `git revert <bad-commit>` → `git push` → 等自动部署；
- **紧急回滚到某个历史提交**（不改 Git 历史）：
  ```bash
  git -C /opt/my-website log --oneline -10            # 找到上一个正常提交
  sudo /usr/local/sbin/my-website-deploy --ref=<commit>
  ```
  之后恢复正常：`sudo /usr/local/sbin/my-website-deploy`（会切回 `master` 并 fast-forward 到最新）；
- **构建失败**：脚本会退出且不会重启服务，线上仍是上一次成功版本（`--ref` 前的旧进程）；看 `/var/log/my-website-deploy.log` 修复后重跑。若构建已覆盖 `.next` 但重启失败，健康检查会报错并输出 `journalctl -u my-website`，修复后重新执行部署即可恢复。

### 5.3 备份

| 对象 | 方式 |
| --- | --- |
| 内容与代码 | 已在 GitHub 仓库（天然备份）；本地保留一份 clone |
| 服务器配置（**必做**） | 自行备份：`/etc/my-website.env`、`/etc/my-website-webhook.env`、`/etc/caddy/Caddyfile`、`/etc/systemd/system/my-website*.service|timer`、`/usr/local/sbin/my-website-deploy`、`/usr/local/sbin/my-website-webhook.mjs`、`/var/lib/mywebsite/.ssh/`（deploy key） |
| 服务器整体 | 阿里云快照/镜像（可选，回滚整机最省事） |

注意：备份文件里有密钥，存到密码管理器或加密位置，不要放公共网盘或仓库。

---

## 6. 安全基线（建议逐条做）

- 安全组只开 22/80/443；SSH 22 尽量限制为常用 IP；优先密钥登录；
- `chmod 600 /etc/my-website.env /etc/my-website-webhook.env`（root 所有）；
- 定期 `sudo apt update && sudo apt upgrade`；Node 22 用 `apt upgrade` 跟随安全更新；
- `/admin` 本身有密码 + 12 小时会话 + 进程内登录限流（每分钟 5 次/IP）；云上可再加 fail2ban（监控 journald 或 Caddy 日志）对登录接口限流封禁；
- 管理员 Cookie 在生产为 `HttpOnly; Secure; SameSite=Lax`（HTTPS 下自动生效）；
- 不要把 webhook 监听器端口 9000 加到安全组；不要给 Preview/测试环境配置可写 token；
- 泄露应急：改 `ADMIN_PASSWORD` + `AUTH_SECRET`（让全部会话失效）→ `--rebuild`；`GITHUB_TOKEN` 泄露到 GitHub 吊销后更新 `/etc/my-website.env` → `--rebuild`；webhook secret 泄露重新生成并同步改 GitHub。

---

## 7. 与 Vercel 方案的差异 & 验收口径映射

| 项目 | Vercel（旧方案/备选） | 云服务器（当前方案） |
| --- | --- | --- |
| 自动部署 | Git 集成自动 | GitHub webhook（方案 A）或 timer 轮询（方案 B）+ 手动脚本 |
| 构建 | Vercel 构建机 | 本机 `npm run build`（2C2G 约 1–3 分钟），同一时间只跑一个（flock） |
| 统计 | `@vercel/analytics` 仅 Production 渲染 | **不生效**：`VERCEL_ENV` 不存在，`<Analytics>` 不渲染。需要统计时另接 Umami/Plausible/GA（改 `app/layout.tsx` 一处），首版可不用 |
| HTTPS | 自动 | Caddy 自动签发/续期 |
| 回滚 | Instant Rollback + git revert | `--ref=<commit>` 快速回滚，或 `git revert` 后 push |
| 额度 | Hobby 限额（部署 100 次/天等） | 受服务器规格与带宽限制；无部署次数限制 |

验收清单（`docs/acceptance-checklist-v0.1.md`）已按云服务器部署口径修订（2026-12-17，commit `6dbd61a`：L 组 14→19、总条目 90，新增 L-15～L-19），本指南与 `deploy/` 即其对应实现，验收直接以新版清单为准，无需再按旧 Vercel 条目换算。对应关系：

- **L-01 HTTPS**：Caddy 自动签发并自动续期证书（记录到期时间、`journalctl -u caddy` 无报错）、http→https 跳转、Cookie 带 `Secure`；
- **L-05 统计**：首版不启用访问统计（清单 0.3-6），生产页面无 `_vercel/insights` 引用与 analytics 请求，按清单记 N/A 并写明原因；
- **L-06 环境变量**：同一套 7 个变量在 `/etc/my-website.env`（root 600）逐项核对；webhook 专用变量单独放 `/etc/my-website-webhook.env`，不混入应用 env；
- **L-09 域名与 canonical**：域名实名、DNS 解析、大陆地域备案状态，`SITE_URL` 与 canonical/sitemap/robots 一致；改域名或 `SITE_URL` 后 `--rebuild` 复核；
- **L-10 云服务器运行环境与构建口径**：Ubuntu LTS、Node 22.x、2C2G 起、专用用户 `mywebsite`、root 所有脚本副本、`npm run build`（日志确认 Pagefind）、生产分支 `master`、脚本仅 `merge --ff-only`；
- **L-15～L-19（新增）**：自动更新链路（webhook 方案 A / timer 方案 B，L-15）、反向代理与安全响应头（L-16）、进程守护/健康检查/日志（L-17）、安全组与主机安全（L-18）、备份与恢复（L-19），分别对应本指南 §3、§2.6、§2.4/§2.5/§4、§6、§5.3；
- **F-22 保存 ≠ 上线**：提示文案沿用架构口径仍写「Vercel 将在约 1–3 分钟内自动部署」（语义为「已提交，部署中」），云服务器实际由 webhook/timer 触发重建，部署完成后线上才更新（清单 F-22 同口径）。

---

## 8. 常见问题排查

| 现象 | 原因与处理 |
| --- | --- |
| 浏览器打开域名 502 | `my-website` 没起来：`sudo systemctl status my-website`、`sudo journalctl -u my-website -n 50`；确认已跑过 `--rebuild` 且 3000 端口在监听 |
| Caddy 申请证书失败 | DNS A 记录未生效、安全组未放行 80/443、或大陆服务器域名未备案；修正后 `sudo systemctl reload caddy`，看 `journalctl -u caddy` |
| webhook 投递 401 | secret 不一致：核对 GitHub webhook 的 Secret 与 `/etc/my-website-webhook.env` 的 `DEPLOY_WEBHOOK_SECRET`，改完 `sudo systemctl restart my-website-webhook` |
| webhook 投递 404/502 | Caddyfile 未取消 `/hooks/deploy` 注释或未 reload；或 `my-website-webhook.service` 未启动 |
| webhook 投递 200/202 但站点没更新 | `sudo tail -n 100 /var/log/my-website-deploy.log` 看是否构建失败；`sudo systemctl status my-website`；手动 `sudo /usr/local/sbin/my-website-deploy` 定位 |
| 保存后 3–5 分钟仍未上线 | 正常需 1–3 分钟（取决于服务器性能）；检查 webhook 是否触发、timer 是否启用、构建日志 |
| 构建失败提示内容校验 / Pagefind 页数不一致 | 看日志定位到具体文件；本地先 `npm ci && npm run build` 复现；draft 不会进索引，页数必须等于非 draft 内容数 |
| `/admin` 提示「无法读取内容仓库」 | `GITHUB_TOKEN` 缺失/过期/权限不足，或 `GITHUB_OWNER/REPO/BRANCH` 有误；改完 `/etc/my-website.env` 后 `--rebuild` |
| 登录报 `ADMIN_PASSWORD` 未配置 / 500 | `/etc/my-website.env` 缺少 `ADMIN_PASSWORD` 或 `AUTH_SECRET` 不足 32 字符；补齐后 `--rebuild` |
| 搜索没结果 | 确认构建日志有 `build:search` 与 `check:search`；`public/pagefind/` 是构建产物，需要 `npm run build`；`npm run dev` 无索引属正常 |
| sitemap / canonical 还是旧域名 | 改 `SITE_URL` 后没重建：`sudo /usr/local/sbin/my-website-deploy --rebuild` |
| 内存不足构建被杀（OOM） | 升到 2 GiB 以上，或加 2 GB swap；关闭其他占用内存的服务 |
| `/admin` 登录报「尝试过于频繁」 | 应用内限流（每分钟 5 次/IP），等 1 分钟；如被恶意爆破用安全组/fail2ban 封 IP |

---

## 9. 上线时你还需要准备什么

**买服务器/域名时**：阿里云账号；Ubuntu 22.04/24.04 的 2C2G 服务器与公网 IP；域名（实名；大陆地域需 ICP 备案）；DNS A 记录；安全组 22/80/443。

**部署时自己生成并填进服务器（不交给任何人）**：`SITE_URL`（你的域名）、`AUTH_SECRET`、`ADMIN_PASSWORD`、`GITHUB_TOKEN`（fine-grained，Contents: Read and write）；GitHub 仓库的只读 Deploy key（私有仓库时）；`DEPLOY_WEBHOOK_SECRET`（启用 webhook 时，同时填到 GitHub webhook Secret）。

**可选**：是否启用 webhook（方案 A）还是 timer 轮询（方案 B）；域名是否带 `www`。

**部署后验收**：首页/栏目/文章 200、`/search` 搜索命中、`/sitemap.xml` 域名正确、`/robots.txt`、404、`/admin` 未登录跳转与登录、保存一次文章并观察自动重建上线、`sudo /usr/local/sbin/my-website-deploy --ref=<commit>` 回滚演练一次。
