# edu.cn 根域名与 CERNIC WHOIS 快照

公开、可复现的 CERNIC WHOIS 查询快照数据集，收录 `edu.cn` 下恰好一层的根域，例如 `tsinghua.edu.cn`。当前共发现 **4,868 个候选根域**。这不是官方完整注册名录、实时 DNS 清单或权属证明。

## 获取数据

| 文件 | 用途 |
| --- | --- |
| [CSV](data/edu-cn-roots-whois-latest.csv) | UTF-8 BOM，20 列，可用表格软件打开 |
| [汇总 JSON](data/edu-cn-roots-whois-latest.json) | Schema 2.0 的全部规范记录及查询批次 |
| [逐域 JSON](data/whois-json/) | 单个根域的登记原文、结构化字段及发现来源 |
| [统计](data/statistics.json) · [变更记录](CHANGELOG.md) | 结果类别、来源、历史快照 |

截至 **2026-12-27**，4,868 条查询记录均有实际返回：3,273 条详细英文记录、949 条中文登记状态、11 条明确登记但字段不足（合计 **4,233 个有登记返回的根域**）；635 条明确未匹配。缺失字段按原始证据保留为空，不假造机构名称或名称服务器。

DNS 观测和登记是独立证据，具有各自采集日期；`not_found`、DNS NXDOMAIN 与文件 404 均不能证明域名可注册。新增候选、DNS 核验和来源说明详见[发现与验收报告](data/cernic-discovery-summary-2026-12-27.json)。

程序可读取 [GitHub Raw](https://raw.githubusercontent.com/xingwangzhe/edu-cn-roots/main/data/edu-cn-roots-whois-latest.json) 或 [jsDelivr](https://cdn.jsdelivr.net/gh/xingwangzhe/edu-cn-roots@main/data/edu-cn-roots-whois-latest.json) 的静态副本；复现时请使用固定提交。

## 数据看板

[在线域名观察台](https://edu-cn-roots.needhelp.icu/) 提供静态多页面、彩色图表、域名检索和详情，默认跟随系统主题。CERNIC 查询接口受教育网访问条件限制，公网访客可直接查看本项目已保存的快照。运行 `cd web && bun install --frozen-lockfile && bun run dev`；静态构建使用 `bun run build`（GitHub Actions 提供构建产物）。

## 校验与引用

- [贡献指南](CONTRIBUTING.md) · [JSON Schema](schemas/whois-record.schema.json) · [离线生成器](scripts/build_dataset.py) · [公开复查脚本](scripts/refresh_cernic.py)
- 联网查询前核对来源访问规则。引用时注明原始来源、仓库、实际查询日期和固定提交；[MIT 许可](LICENSE)仅适用于维护者有权许可的内容，第三方资料保留其原许可和归属。
