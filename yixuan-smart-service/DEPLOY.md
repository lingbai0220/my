# 部署指南 · 衣选优品智能客服

这是一个**纯静态网站**：只有 HTML、CSS、JavaScript 三类文件，没有后端、没有数据库、没有构建步骤。
部署的本质就是：**把 `yixuan-smart-service` 文件夹里的内容，放到一个能通过网址访问的静态空间里。**

```
yixuan-smart-service/
├── index.html          ← 首页，必须在网站根目录
├── README.md
├── DEPLOY.md
├── API.md
├── assets/
│   ├── css/style.css
│   └── js/{knowledge,engine,config,api,app}.js
├── server/             ← 可选：接入大模型时的 Node 代理
└── netlify/functions/  ← 可选：接入大模型时的 Netlify 函数
```

> 不接大模型时，`server/`、`netlify/` 不会影响纯静态部署；接入步骤见 [API.md](API.md)。

---

## 一、先选路线

| 路线 | 适合谁 | 需要什么 | 上线耗时 | 费用 | 国内访问 |
| --- | --- | --- | --- | --- | --- |
| A. 本地打开 | 自己先看看效果 | 无 | 10 秒 | 免费 | — |
| B. Netlify Drop | 最快上线、不想折腾 | 一个邮箱 | 约 3 分钟 | 免费额度 | 一般 |
| C. GitHub Pages | 想长期维护、可版本管理 | GitHub 账号 | 约 10 分钟 | 免费 | 一般 |
| D. Vercel / Cloudflare Pages | 已经在用 GitHub | GitHub 账号 | 约 5 分钟 | 免费额度 | 一般 |
| E. 国内服务器 + Nginx | 正式商用、要稳定快速 | 服务器 + 已备案域名 | 约 1 小时 | 约 ¥50–100/月 | 好 |
| F. 对象存储（OSS/COS） | 不想维护服务器 | 云账号 + 已备案域名 | 约 30 分钟 | 按量计费，很低 | 好 |

> 只想先给别人看一眼：选 B。
> 认真长期用、客户在国内：选 E 或 F，并且先完成域名备案。

> **接入了大模型 API？** 页面仍是静态的，但需要同时部署 `server/` 或 `netlify/functions/` 这一层代理，否则会自动回退本地知识库。Netlify 可以直接用自带函数；其他静态托管需要额外跑一个 Node 服务。详见 [API.md](API.md)。

### 本机环境提示

当前这台电脑上：

- ✅ 已安装 `ssh`、`scp`（Windows 自带 OpenSSH）——可用于上传到服务器；
- ❌ 未检测到 `node` / `npm` / `npx`、`git`；
- ⚠️ `python` 命令存在，但可能是微软商店的占位程序（运行后弹应用商店）。

所以：**GitHub 用网页上传**、**本地预览直接双击**、**服务器上传用 scp 或 WinSCP** 最省事。下文涉及 Node/Git 的命令都标了「可选」。

---

## 二、路线 A：本地打开（0 成本验证）

1. 解压 `yixuan-smart-service.zip`（或直接使用工作区里的文件夹）。
2. 双击 `index.html`，浏览器会以 `file://` 协议打开。
3. 页面不依赖网络，断网也能正常对话。

**想让手机在同一 Wi-Fi 下访问**，需要一个本地服务器（`file://` 不能跨设备访问）：

```powershell
cd "C:\Users\MateBook D16\Documents\deepseek-harness\default-workspace\yixuan-smart-service"
python -m http.server 8080 --bind 0.0.0.0
```

- 如果提示找不到 Python，去 python.org 安装，安装时勾选 **Add Python to PATH**。
- 已装 Node 的话也可以：`npx serve . -l 8080`。
- 查看本机 IP：`ipconfig`，找 IPv4 地址（如 `192.168.1.8`）。
- 手机浏览器访问 `http://192.168.1.8:8080`。
- 首次运行如果访问不了，在 Windows 防火墙弹窗里允许「专用网络」。
- 关掉终端窗口，服务就停了。这只适合临时测试，不要当正式部署。

---

## 三、路线 B：Netlify Drop（推荐第一次上线）

不需要命令行、不需要 Git，拖一下就上线，自带 HTTPS。

**步骤**

1. 打开 <https://app.netlify.com/drop>
2. 把 **`yixuan-smart-service` 文件夹**整个拖进页面中央（拖文件夹，不是拖 zip）。
3. 等几秒，出现预览即部署成功，会得到一个 `https://随机名字.netlify.app` 的地址。
4. 注册 / 登录（邮箱或 GitHub）以「认领」这个站点，否则关掉页面就丢了。
5. 改个好记的名字：**Site configuration → Site details → Change site name**，例如 `yixuan-kefu`，地址变成 `https://yixuan-kefu.netlify.app`。
6. 打开手机流量访问一次，确认可以打开。

**以后更新**

进入站点 → **Deploys** 页面 → 把修改后的文件夹再拖进去，几十秒后生效。

**绑定自己的域名（可选）**

Site configuration → Domain management → Add a domain → 按提示在域名服务商处添加 CNAME 记录（指向 `你的站点名.netlify.app`）。HTTPS 证书自动签发。

**注意**

- 免费额度对客服页面完全够用，但服务器在境外，国内访问速度一般。
- 不要把 zip 直接拖进去（除非平台支持解压），拖解压后的文件夹最稳。
- 想启用 AI 回答（`netlify/functions`）时，建议用 Git 连接部署；拖拽部署不一定会识别函数。见 [API.md](API.md)。

---

## 四、路线 C：GitHub Pages（免费、可长期维护）

不需要装 Git，网页上传即可。

**步骤**

1. 注册 / 登录 <https://github.com>
2. 右上角 **+ → New repository**，名称填 `yixuan-kefu`，选 **Public**，点 **Create repository**。
3. 进入仓库 → **Add file → Upload files**。
4. 打开本地 `yixuan-smart-service` 文件夹，把 `index.html` 和整个 `assets` 文件夹一起拖进上传区域（保持目录结构），点 **Commit changes**。
5. 仓库 **Settings → Pages**：
   - Source 选 **Deploy from a branch**
   - Branch 选 **main**，文件夹选 **/ (root)**
   - 点 **Save**
6. 等 1–3 分钟，页面顶部会出现网址：`https://你的用户名.github.io/yixuan-kefu/`

**注意**

- `index.html` 必须在仓库根目录；如果多套了一层文件夹，会 404。
- 免费账号的 Pages 要求仓库为 Public。
- 如果仓库名取成 `你的用户名.github.io`，网址会变成根路径 `https://你的用户名.github.io/`。
- 国内访问 GitHub Pages 时快时慢，正式商用不建议。

**可选：用 Git 命令行维护**（需先安装 Git for Windows）

```powershell
cd "C:\Users\MateBook D16\Documents\deepseek-harness\default-workspace\yixuan-smart-service"
git init
git add .
git commit -m "init: 智能客服"
git branch -M main
git remote add origin https://github.com/你的用户名/yixuan-kefu.git
git push -u origin main
```

以后改完内容执行：

```powershell
git add .
git commit -m "update knowledge"
git push
```

---

## 五、路线 D：Vercel / Cloudflare Pages

适合已经把代码放在 GitHub 的情况，推送即自动部署。

**Vercel**

1. <https://vercel.com> → Add New → Project → 导入你的 GitHub 仓库。
2. Framework Preset 选 **Other**；Build Command 留空；Output Directory 填 `.`。
3. Deploy，完成后得到 `https://项目名.vercel.app`。

**Cloudflare Pages**

1. <https://dash.cloudflare.com> → Workers & Pages → Create → Pages。
2. 可以选 **Connect to Git**（自动部署），也可以选 **Upload assets**（直接拖文件夹，无需 Git）。
3. Build command 留空，Build output directory 填 `/`，Deploy。

两者都自带 HTTPS 和自定义域名；国内访问同样不稳定。

---

## 六、路线 E：国内云服务器 + Nginx（正式商用）

**前提**：一台轻量应用服务器（阿里云 / 腾讯云，2 核 2G 足够）+ 一个已完成 **ICP 备案** 的域名（服务器在中国大陆时强制要求）。

### 1. 连接服务器

```powershell
ssh root@你的服务器公网IP
```

首次连接输入 `yes` 和服务器密码。

### 2. 安装 Nginx

Ubuntu / Debian：

```bash
sudo apt update && sudo apt install -y nginx
```

CentOS / Rocky：

```bash
sudo dnf install -y nginx && sudo systemctl enable --now nginx
```

### 3. 上传网站

在**本机**另开一个 PowerShell 窗口执行（`scp` 本机已具备）：

```powershell
scp -r "C:\Users\MateBook D16\Documents\deepseek-harness\default-workspace\yixuan-smart-service\*" root@你的服务器IP:/var/www/yixuan/
```

没有 `/var/www/yixuan/` 的话先在服务器上建目录：

```bash
sudo mkdir -p /var/www/yixuan
```

图形化方式：用 **WinSCP** 连接服务器，把文件夹里的内容拖到 `/var/www/yixuan`。

### 4. 配置站点

新建 `/etc/nginx/conf.d/yixuan.conf`：

```nginx
server {
    listen 80;
    server_name kefu.example.com;   # 换成你的域名

    root /var/www/yixuan;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    # 静态资源缓存（可选）
    location /assets/ {
        expires 7d;
        add_header Cache-Control "public";
    }
}
```

检查并重载：

```bash
sudo nginx -t
sudo systemctl reload nginx
```

### 5. 放行端口

- 服务器自带防火墙（Ubuntu）：`sudo ufw allow 'Nginx Full'`
- 云厂商控制台的安全组：放行 **80** 和 **443** 端口

### 6. 域名解析

在域名服务商处添加记录：

| 类型 | 主机记录 | 记录值 |
| --- | --- | --- |
| A | kefu | 你的服务器公网 IP |

等待几分钟生效，浏览器访问 `http://kefu.example.com`。

### 7. 配置 HTTPS（免费证书）

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d kefu.example.com
```

按提示输入邮箱、同意协议，certbot 会自动改好 Nginx 配置并设置续期。

### 8. 备案提醒

- 服务器在中国大陆：域名必须完成 ICP 备案，否则 80/443 会被拦截。
- 备案期间可以先用 `http://服务器IP` 测试，但不能对外正式使用域名。
- 服务器在香港/海外：无需备案，但国内访问速度取决于线路。

### 宝塔面板（不想敲命令）

安装宝塔 → 网站 → 添加站点（填域名）→ 进入站点根目录上传文件 → 默认文档确认有 `index.html` → SSL → Let's Encrypt 一键申请。

---

## 七、路线 F：对象存储静态网站（免运维）

**阿里云 OSS**

1. 创建 Bucket：地域选离客户近的，读写权限选 **公共读**。
2. 上传 `index.html` 和 `assets` 文件夹（保持目录结构）。
3. Bucket → 基础设置 → **静态页面** → 默认首页填 `index.html`。
4. 绑定自定义域名，并开启 CDN + HTTPS（OSS 默认域名访问 HTML 可能会被强制下载，绑定域名后正常）。
5. 中国大陆 Bucket 绑定域名需要备案。

**腾讯云 COS**

创建存储桶 → 基础配置 → **静态网站** → 索引文档填 `index.html` → 上传文件 → 绑定自定义域名 + CDN。

优点：不用管服务器、抗流量、便宜；缺点：配置项较多，更新后记得刷新 CDN 缓存。

---

## 八、更新网站

| 部署方式 | 更新方法 |
| --- | --- |
| Netlify Drop | 进入站点 → Deploys → 重新拖入文件夹 |
| GitHub Pages | 网页上传覆盖同名文件，或 `git push` |
| Vercel / Cloudflare Pages | push 后自动部署 |
| 服务器 | 用 scp 覆盖文件，静态文件无需重启 Nginx |
| OSS / COS | 上传覆盖，并在 CDN 控制台刷新缓存 |

更新后如果看不到变化：按 **Ctrl + F5** 强制刷新；CDN 需要手动刷新缓存。

---

## 九、部署后检查清单

- [ ] 首页能打开，F12 → Console 没有红色报错
- [ ] Network 里 `assets/css/style.css`、`assets/js/*.js` 都是 200，不是 404
- [ ] 手机上打开，布局正常、输入框可以输入
- [ ] 依次问：「尺码怎么选」「什么时候发货」「怎么申请退换货」，回答正确
- [ ] 点「人工客服」，出现转人工话术
- [ ] 刷新页面，对话记录还在（`sessionStorage`）
- [ ] 已替换示范店名、商品参数、售后规则（见 README 第七节）
- [ ] 自定义域名 + HTTPS 正常
- [ ] 如果加了统计代码，隐私说明同步更新

---

## 十、常见问题

**打开是一串文件列表 / 404**
`index.html` 不在网站根目录。常见原因是多套了一层文件夹，把里面的内容移出来即可。

**页面没样式，Network 里 CSS 404**
`assets` 文件夹没有一起上传，或路径大小写不一致。Linux 服务器区分大小写，`Assets` ≠ `assets`。

**部署成功但打不开**
等 1–3 分钟；确认分支和目录选对（`main` + `/ (root)`）；确认仓库是 Public。

**国内访问很慢**
Netlify / Vercel / GitHub Pages 的节点在境外。正式商用建议走路线 E 或 F，并完成备案。

**更新后没变化**
强制刷新；检查是否传到了正确目录；CDN 刷新缓存；Pages 等构建完成。

**能不能直接上传 zip**
不要。先把 zip 解压，上传里面的 `index.html` 和 `assets`。

**对话记录存在哪里，会不会泄露**
只存在访客浏览器的 `sessionStorage`，关闭标签页即清除。默认纯静态模式下，页面不向任何服务器发送数据；若接入了大模型 API，问题与最近几轮对话会发送给模型服务商，隐私政策中应如实说明。

---

## 十一、把「人工客服」接成真实渠道

当前点击「人工客服」只会输出一段转人工话术（演示用）。正式上线时通常改成跳转真实客服入口。

打开 `assets/js/app.js`，找到：

```js
function handleAction(action) {
  if (action === "handoff") {
    send("转人工");
    ...
```

改为（示例，二选一）：

```js
function handleAction(action) {
  if (action === "handoff") {
    // 方式一：新窗口打开平台客服 / 企业微信客服链接
    window.open("https://你的客服链接", "_blank", "noopener");
    return;

    // 方式二：当前页跳转
    // window.location.href = "https://你的客服链接";
  }
```

也可以保留话术、在话术末尾加一句「点击这里联系人工客服」，把 `knowledge.js` 里 `human` 条目的 `note` 改成真实入口说明。

---

## 十二、成本参考

| 项目 | 大致费用（以官网为准） |
| --- | --- |
| Netlify / GitHub Pages / Vercel / Cloudflare Pages | 免费额度基本够用 |
| 域名 | 约 ¥30–100 / 年 |
| 轻量应用服务器 | 约 ¥50–100 / 月 |
| 对象存储 OSS / COS | 按量计费，小流量通常每月几元 |
| HTTPS 证书 | 免费（Let's Encrypt / 平台自动签发） |

---

## 建议的最短路径

1. 先双击 `index.html` 确认效果；
2. 注册 Netlify，拖文件夹上线，把链接发给同事/朋友看；
3. 确认内容和话术没问题、替换完示范信息后，再决定是否走备案 + 国内服务器（路线 E）。

需要我按你的域名、服务器或 GitHub 用户名，把上面的命令和配置改成可直接复制的版本，把对应信息发我即可。
