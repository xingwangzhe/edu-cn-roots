# 变更记录

## 2026-12-27 · 合并不完整登记记录

- 11 条此前独立保存的明确登记证据纳入正式数据集，新增 `registered_incomplete` 状态。总数 4,868，明确登记 4,233，未匹配 635；原始证据缺失字段保持空值。
- 删除现行附表入口和公网不可用的 CERNIC 查询按钮；历史证据留作溯源，公开 Python 查询脚本不变。
- 所有新增记录均有独立静态详情、检索和图表统计。

## 2026-12-27 · 多页面静态生成与搜索引擎索引

- 构建期生成首页、全部规范域名详情、分页目录和独立登记证据附表；无需 JavaScript 即可阅读主要内容。
- 为所有静态页面生成独立标题、描述、canonical、开放 robots.txt、完整 sitemap.xml 及 Dataset / WebPage / BreadcrumbList 结构化数据。
- 增加 IndexNow 站点归属验证文件，由发布流程生成，不纳入文章 sitemap。
- 保留交互搜索、统计图表和主题；数据版本不一致时保留静态页面而非覆盖为空白。CI 增加无 JavaScript 和完整 sitemap 验收。

## 2026-12-27 · 静态检索与滚动体验

- 新增构建期 Fuse.js 静态搜索索引，绑定真实快照哈希；精确/多条件优先、中文片段与全角匹配、无精确结果才显示相似名称，不索引联系信息。
- 优化底部搜索栏、相关度排序、关键词标记、独立表格滚动与固定表头、页码跳转，以及移动端和详情滚动；保持 shadcn 黑白灰和多彩图表。
- Cloudflare Pages 与 EdgeOne Makers 继续使用相同的 CI 构建产物。

## 2026-12-27 · 全量 WHOIS 复查、域名扩展与静态看板

- 使用原公开 Python 脚本实际复查既有 1,439 个根域（1,191 条详细记录、225 条中文登记状态、23 条明确无匹配），完整保留此前历史快照。
- 从实际公开来源发现 3,429 个新候选，三批去重增量为 1,831／1,116／482，与旧库零重复。来源包括清华研究数据 GovEduDomains、公开高校/中职目录、2026 和 2022 年 Common Crawl 域级图、ROR CC0、Wikidata CC0、Cisco Umbrella、Tranco、Majestic Million 与 CERNET 历史公开名册等。DNS 独立复验 3,429 个：1,774 个有 NS 或公网地址正答，1,330 个 NXDOMAIN，310 个解析器错误，15 个未见公网记录。DNS 不代替 WHOIS；多来源计数可重叠。
- 新增实际 WHOIS 批次经原 parser/schema 和原始响应 SHA-256 再校验，3,417 条原版结果全部通过；njevc.edu.cn 的同一 NS 地址重复元素依原始响应无损去重后也通过，故新增 **3,418 条规范记录**。其中 2,082 条详细英文记录、724 条中文登记状态、612 条明确未匹配。
- 其余 11 条原文明确登记但无法满足现有 canonical 格式（10 条中文状态缺机构名或日期；1 条英文记录没有 NS 段），仅以最小字段、原文状态片段与哈希单独保存为[登记证据附表](data/cernic-registration-evidence-20261227-150244.json)，不计入规范条数、没有填造缺失字段，也没有重复请求。
- 合并后 **4,857 条规范记录**：3,273 full_record、949 cn_status、635 not_found；有登记返回的规范域名为 **4,222 个**。另有 11 条独立附表证据，全部发现目标计 4,868 个。原 Python、schema 和测试不变。
- 新看板使用 React、Vite、Bun、官方 shadcn/ui neutral 组件与 Recharts 彩色图表，默认跟随系统深浅色，支持手动三态、检索/筛选/单域原文。新增锁定依赖的 CI 校验、TypeScript/静态构建与项目子路径验证、静态 artifact；不在 PR 自动部署。

本次原始查询与构建 evidence：

- [既有 1,439 站原版回执](data/cernic-http-refresh-20261227-143735.json) · [该批旧库快照](data/edu-cn-roots-whois-20261227-143735.json)
- [新增原版回执（含 12 个原解析错误）](data/cernic-http-refresh-20261227-150244.json) · [发现来源、DNS 与补充修正审计](data/cernic-discovery-summary-2026-12-27.json)
- [4,857 条最终 CSV](data/edu-cn-roots-whois-2026-12-27.csv) · [最终 JSON](data/edu-cn-roots-whois-2026-12-27.json) · [合并前完整 1,439 条逐域备份](data/history/pre-new-domain-import-20261227-150244.json)

---
## 2026-10-04 · 增量收录与全量 WHOIS 复查

### SWOT 增量

从 [JetBrains/swot 固定提交](https://github.com/JetBrains/swot/tree/b2dee08283cfee0ba43630779b6bf702bf5df76e/lib/domains/cn/edu) 提取根域名并与旧表比较，得到 63 个新增候选。系统 Chrome 逐域查询 CERNIC 后，59 个返回完整记录，4 个返回中文注册状态，全部保留原文及来源。

- [新增候选与 SWOT 文件路径](data/swot-new-candidates-2026-10-04.csv)
- [63 个 CERNIC 页面返回原文](data/cernic-swot-raw-2026-10-04.json)
- [旧批次合并脚本](scripts/merge-swot-20261004.py)：保留作历史说明；schema 2.0 迁移后已禁止运行，当前更新使用生成器或 HTTP 复查脚本。
- 原始 [2026-09-26 CSV](data/edu-cn-roots-whois-2026-09-26.csv) 和 [JSON](data/edu-cn-roots-whois-2026-09-26.json) 保持不变；`data/whois-json/` 是累计逐域集合。

新增记录的 DNS 状态明确标为未检查，A、AAAA、NS 和地址列表关联字段留空。WHOIS 登记的名称服务器及地址仅存于 WHOIS 字段，不代表当前解析结果。

### Hipo 增量与同日版本保留

继续遍历 [Hipo/university-domains-list 固定提交](https://github.com/Hipo/university-domains-list/blob/603e10f51b67c6553b9bca9aecc0db4c2417ed10/world_universities_and_domains.json) 的全部 10,268 条记录，对 `domains` 和 `web_pages` 两个字段提取并回卷域名，共得到 364 个唯一 `edu.cn` 根域，305 个已收录、59 个新增。59 个候选经系统 Chrome 查询 CERNIC，10 个返回完整记录、49 个返回中文注册状态，均保存原文；当前累计 1,439 条。

- [59 个候选及来源机构标签](data/hipo-new-candidates-2026-10-04.csv)
- [完整遍历比较及逐项证据](data/hipo-comparison-2026-10-04.json)
- [59 个 CERNIC 返回原文](data/cernic-hipo-raw-2026-10-04.json)
- [当前累计统计](data/statistics.json)

同一天已存在的 1,380 条 [SWOT 阶段 CSV](data/edu-cn-roots-whois-2026-10-04.csv) 和 [汇总 JSON](data/edu-cn-roots-whois-2026-10-04.json) 保留不覆盖；当前累计结果发布为 `data/edu-cn-roots-whois-latest.csv` 和 `.json`。同日后续更新应保留阶段证据，不能仅用文件名日期假定这是最终版本。

### 全量 HTTP 复查

使用 [refresh_cernic.py](scripts/refresh_cernic.py) 直接请求 CERNIC，并按 GBK 解码。在当前连接路径上，1 / 2 / 4 / 8 并发各查询 24 个样本均成功；测试设置全局请求启动上限 8 次/秒，因此这不是服务端最大容量测试。

| 并发 | 样本请求数 | 吞吐量（次/秒） | 延迟中位数（秒） | 最慢请求（秒） |
| --- | ---: | ---: | ---: | ---: |
| 1 | 24 | 1.60 | 0.67 | 0.86 |
| 2 | 24 | 1.91 | 1.10 | 1.67 |
| 4 | 24 | 1.98 | 2.06 | 3.13 |
| 8 | 24 | 1.98 | 3.87 | 6.03 |

全量选择 **2 并发**：原始采集耗时 **810.84 秒（13.51 分钟）**，最终 1,439 条全部成功解析并校验。两条名称服务器多地址记录（nacta、xjnu）的初始解析错误已修复、重解析并再次 HTTP 核验。连接超时 10 秒、请求总超时 30 秒是客户端设置；没有触发超时，无法由这些结果推定服务端时间上限或绝对最大并发。

- [并发与耗时测试报告](data/cernic-http-benchmark-2026-10-04.json)
- [全量请求耗时、响应哈希、恢复及字段变化报告](data/cernic-http-refresh-20261004-184303.json)
- [复查前完整逐域 JSON 备份](data/history/pre-http-refresh-20261004-184303.json)
- [本次完整阶段 CSV](data/edu-cn-roots-whois-20261004-184303.csv) / [汇总 JSON](data/edu-cn-roots-whois-20261004-184303.json)

所有记录已补齐实际 `raw_text`。结构化差异涉及 808 条名称服务器、32 条网络名、11 条联系人及 6 条域名大小写；差异包含提取修正和此前遗漏的 IPv6，不应全部解释为注册数据库在本次发生变化。空网络名不再误取下一行的 Administrative 标题；联系人兼容合并及单列标题。名称服务器可选 `addresses` 列表保留同一主机全部 IPv4 / IPv6；CSV 也输出完整地址列表。DNS、CERNET 地址关联和发现来源未重新查询。


### 历史来源

下表按当时的逐域 JSON 的 `metadata.collected_from` 标签统计唯一根域名。历史来源可能重叠，各行数量**不能相加作为总数**。WHOIS 核验与域名发现是不同维度；第三方机构标签保留为来源证据，机构字段使用实际 CERNIC 返回值。

| 来源 | 用途 | 当前记录中带该来源标签的根域数 | 引用与证据 |
| --- | --- | ---: | --- |
| CERNIC WHOIS | 登记信息核验，覆盖全部记录；其中 23 条返回未找到 | 1,439 | [官方查询入口](https://www.nic.edu.cn/cgi-bin/reg/otherobj)；逐域 `source_url`、`whois_queried`、`raw_text`；[最新全量报告](data/cernic-http-refresh-20261004-184303.json)；历史 [SWOT 原文](data/cernic-swot-raw-2026-10-04.json)、[Hipo 原文](data/cernic-hipo-raw-2026-10-04.json) |
| Hipo/university-domains-list | 本轮新增域名发现 | 59 | [固定提交的数据文件](https://github.com/Hipo/university-domains-list/blob/603e10f51b67c6553b9bca9aecc0db4c2417ed10/world_universities_and_domains.json)；[遍历比较](data/hipo-comparison-2026-10-04.json)、[候选 CSV](data/hipo-new-candidates-2026-10-04.csv) |
| JetBrains/swot | 上一轮新增域名发现 | 63 | [固定提交的 edu.cn 目录](https://github.com/JetBrains/swot/tree/b2dee08283cfee0ba43630779b6bf702bf5df76e/lib/domains/cn/edu)；[候选及文件路径](data/swot-new-candidates-2026-10-04.csv) |
| Community-maintained Chinese university-domain index (GitHub) | 历史域名发现 | 1,109 | 历史记录只保留此泛化标签，具体仓库 URL / 提交未保存在现有发布数据中；无法给出精确引用，待补证。原标签可在 [2026-09-26 汇总](data/edu-cn-roots-whois-2026-09-26.json) 中检查 |
| crt.sh Certificate Transparency | 证书中出现的主机名发现 | 393 | [crt.sh](https://crt.sh/)；逐域 `evidence_hostnames` 和来源标签。历史逐次查询响应未随本仓库发布 |
| CERNET 导报 / CERNIC 历史域名清单 | 历史域名发现 | 127 | 现有来源标签覆盖 1998 Q3、1999 Q1–Q4、2001 Q3；具体文档 URL 未保存在发布记录中，待补证；见 [历史汇总来源字段](data/edu-cn-roots-whois-2026-09-26.json) |
| HackerTarget free hostsearch | 主机名发现 | 6 | [Host Search 官方工具页](https://hackertarget.com/find-dns-host-records/)；逐域来源标签和证据主机名 |
| CERNIC 地址范围内的 PTR 样本 | 反向解析主机名发现 | 9 | [CERNIC 官方地址列表入口](https://www.nic.edu.cn/RS/ipstat/internalip/)；历史反向查询原始响应未随本仓库发布 |
| CERNIC/CERNET 服务域名参考与 DNS | 服务根域发现 | 4 | [CERNIC 官方站点](https://www.nic.edu.cn/)；具体发现证据见对应逐域记录 |
| CERNIC WHOIS spot-check / discovery 标签 | 历史 WHOIS 发现线索 | 2 | [官方查询入口](https://www.nic.edu.cn/cgi-bin/reg/otherobj)；此处仅统计 `collected_from` 标签，不是全部 WHOIS 核验数量 |

DNS 与地址关联的辅助来源：旧记录注明使用 [Google Public DNS DoH](https://developers.google.com/speed/public-dns/docs/doh)，部分 SERVFAIL 重试使用 Cloudflare DNS；CERNET 地址重合参考 [CERNIC IPv4 列表](https://www.nic.edu.cn/RS/ipstat/internalip/) 和 [官方 IPv6 地址 / 直联列表](https://www.nic.edu.cn/RS/ipstat/internalip/somepeers6.txt)。地址重合仅为网络线索，不代表注册权属。这两批新增的 122 个根域未执行 DNS 或地址关联查询。

后续发现来源必须保留可访问的 URL；仓库来源固定提交 SHA 和路径，其他列表注明版本或日期。不要将无法回溯的历史标签补写成未经确认的仓库或文档链接。


## 2026-09-26 · 初始快照

保留 [CSV](data/edu-cn-roots-whois-2026-09-26.csv) 和 [JSON](data/edu-cn-roots-whois-2026-09-26.json)，共 1,317 个根域。
