# edu.cn 域名图谱

CERNIC WHOIS 快照的静态数据看板。使用 React、TypeScript、Vite、Tailwind CSS、官方 shadcn/ui、Recharts 和 Fuse.js。界面使用官方 neutral 黑白灰主题，默认跟随系统，并支持手动浅色、深色及记忆；仅图表使用多色。数据来自仓库的实际 schema 2.0，未查的候选不进入看板。

## 开发与构建

在仓库根目录执行：

```bash
cd web
bun install --frozen-lockfile
bun run dev
bun run test
bun run build
bun run preview --port 4491
```

浏览器打开 `http://127.0.0.1:4491/`。构建前自动从 `../data/edu-cn-roots-whois-latest.json`、CSV 及各域的 JSON 生成静态数据副本，不改变原数据，不将生成副本写入 Git。域名、日期、登记状态与来源 URL 不一致时构建失败，更新完数据后重新构建即可。

产物为 `web/dist/`，相对路径支持项目子路径，不需要 API 服务器或者外部遥测。GitHub Actions 通过数据和浏览器验收后将同一产物部署至 Cloudflare Pages 与 EdgeOne Makers。

搜索引擎使用固定版本 Fuse.js，并在构建时生成 `data/directory-search-index.json`。浏览器校验索引与 WHOIS 快照的 SHA-256 后复用；索引暂不可读时仍可本地搜索。精确匹配优先，支持中文片段、全角字符、组合条件；无精确结果的单一名称才显示明确标注的相似建议。未索引联系人、地址和原文。底部目录固定表头、支持键盘滚动和页码跳转，详情主体单独滚动。

## 数据口径

- CERNIC 登记结果分别为完整登记、中文登记状态、明确未匹配；后者不等于注销或可注册。
- DNS 证据与实际登记分开。DNS 无记录、NXDOMAIN 或未检查，一律不推定登记状态。DNS 非实时网站健康度。
- 查询批次按实际快照日期计数；注册年份仅统计真实返回的日期，空值显示未知。
- 多来源计数可重叠。所有图表根据当前数据即时计算，不硬编码数量。缺字段的明确登记证据附表拥有独立计数，不进入规范数据图表或登记计数。
- 详情按单个合法根域读取原始记录，原文以纯文本形式显示。已公开的联系人字段须明确展开，不参与聚合、搜索或排名。

## 实机验证

`bun run test` 运行真实 JSON 与筛选/口径测试；启动本地预览后执行 `bun run test:browser`，使用本机 Google Chrome 验证桌面、移动、查询详情、筛选分页、项目子路径与无外部网络请求。可通过环境变量 `CHROME_PATH`、`DASHBOARD_URL`、`DASHBOARD_SCREENSHOT_DIR` 更改浏览器、地址和截图位置。
