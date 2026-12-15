# Token Lens

一个完全在本机运行的 Codex token、credits 与美元估算工具。Python 3.9+ 标准库、SQLite、原生 HTML/CSS/JavaScript，无第三方依赖，无 API key，也不调用模型做统计。

## 安装包与分发

### Windows

需要原生 Windows Python 3.9+（推荐从 python.org 安装并启用 Python Launcher），无需管理员权限、WSL 或 pip。源码下载后双击 `install.cmd`，或在 PowerShell 中运行：

```powershell
.\install.cmd --yes --no-autostart
```

安装到 `%LOCALAPPDATA%\Programs\Token Lens`，开始菜单中生成 `Token Lens` 入口。
安装完成后可删除下载或解压目录；程序、配置、日志和数据库都保存在安装目录。
默认启用 hook、关闭登录自启；hook 仍需要在 Codex 中检查并信任，服务的周期扫描不依赖 hook。

```powershell
# 管理已安装的服务；关闭浏览器不会停止服务
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" open
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" doctor
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" stop
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" autostart on
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" uninstall

# 生成可分发的 Windows ZIP；解压后双击 install.cmd
py -3 -X utf8 -B scripts/build_release.py --platform windows
# 仅从源码启动（不安装）
.\start.cmd
```

Windows 使用系统文件锁和隐藏后台进程；登录自启使用当前用户的 Startup 入口。
重复安装会保留数据与设置，失败升级会恢复旧版本，卸载保留统计数据库和配置。
未修改系统 PATH；管理命令可使用上述完整路径。

### macOS

普通使用推荐下载 `dist/token-lens-v0.2.10-macos.zip`，解压后双击 `install.command`。安装器会将全部运行文件复制到 `~/Library/Application Support/Token Lens/`，启动并检查本地服务。看到安装完成后，可以删除 ZIP 和解压目录；日常双击 `~/Applications/Token Lens.command` 即可打开。

首版支持 macOS，依赖已有 Python 3.9+，不自带运行环境。无需 pip、Node 或 sudo；默认启用 hook、关闭登录自启。程序与统计数据分开保存，支持重复安装、升级备份、失败回退、卸载保留数据。详见 [发行包使用说明](packaging/README.md)。

```sh
# 生成可重复构建的发行包和 SHA-256 校验文件
python3 -B scripts/build_release.py

# 安装后管理（~/.local/bin 已在 PATH 中时）
token-lens open
token-lens doctor
token-lens autostart on
token-lens uninstall
```

构建只包含明确列出的程序、前端、安装脚本和使用说明，不会包含 `.data/`、个人分析报告、运行日志、测试产物或 Codex 历史。安装脚本也会校验包内文件；源码根目录的 `install.sh` 用于构建发行包，不直接从开发目录安装。

## 源码运行

```sh
cd /path/to/token-lens
python3 -B app.py serve
```

打开 [本地看板](http://127.0.0.1:8765)。也可双击 `start.command`。服务只监听 `127.0.0.1`，在终端按 Ctrl+C 停止。再次启动会自动补齐停机期间新增的历史。

功能：

- 总览：每日消耗、模型分布、缓存命中、未缓存输入、输出与推理、子代理占比。Token / Credits / 美元切换图表和消耗排序，各层明细同时展示三种数值。
- 费率设置：按精确模型 ID 配置普通输入基价（每百万 token），以及缓存读取、缓存写入、非推理输出和推理倍率。分别编辑 credits 与 USD，支持 Standard / Fast、长上下文阈值和倍率，恢复单模型默认值、添加未知模型。保存后立即重算历史，无需扫描，升级保留配置。
- 时间、项目、模型、主代理 / 子代理筛选；按会话、项目或 turn 摘要搜索。
- Session → 主 turn → 请求下钻；查看上下文输入增长、自动审核用量、状态与记录跨度。主 turn 页还可筛选每个实际执行 turn（包括自动续跑和子代理），单独查看其消耗。
- 请求行的“对话”可展开上行新增用户 / 工具消息、下行助手回复 / 工具调用，并单独查看工具执行结果和本轮最初用户消息。长文本可继续加载；展开阅读时暂停自动刷新。展开底部“原始记录信息”可查看 response ID、实际线程、原始文件与字节偏移、统计来源和异常标记。
- 采集状态页显示增量扫描、hook 事件、异常行和没有用量记录的线程。
- 左侧导航可收起、展开并记住状态。Turn 页提供“执行 Turn → 请求 → 工具”的精简树，每页最多 50 条请求，点击箭头或工具定位并展开单条对话。
- Turn 列表、请求明细和本轮工具摘要显示工具名称、调用次数、返回文本字符数；悬停查看 UTF-8 字节数。空返回计为 0，缺失返回标为“未记录”；无法关联的请求标为“定位不可用”。工具返回文本不等于模型输出 token，也不计入 token 总量。

首次历史导入在后台运行，页面显示文件处理进度。服务每 15 秒扫描新增日志；页面每 5 秒刷新。手动“刷新数据”会等待新一轮采集完成后更新。关闭浏览器不会停止服务。运行日志写入 `.data/server.log` 并自动轮转，启动终端的输出通道断开不会影响刷新接口。

## 后续 Hook 采集

```sh
# 预览即将安装的配置
python3 -B app.py hook-config

# 合并至 ~/.codex/hooks.json，保留已有 hooks 并备份原文件
python3 -B app.py install-hooks
```

安装后，在支持 hooks 的 Codex CLI 中输入 `/hooks`，检查并信任 Token Lens 的四个新增定义：`Stop`、`SubagentStop`、`Interrupt`、`SessionEnd`。可能需要重新打开会话以加载配置。**安装配置不等于已经获得 Codex 的 hook 信任**；采集状态页收到真实事件后才会显示触发时间。不要跳过信任校验。

Hook 从 stdin 只提取事件名、session ID 和 turn ID，写入本地队列后启动后台采集器，立即输出 `{}`。后台在 0.25 秒后以及再过 1 秒重读增量，兼容结束时日志落盘稍晚的情况。重复采集受文件锁与请求 ID 唯一约束保护。即使看板服务未运行，hook 也可以独立入库；未及时落盘的记录会在下一次 hook 或服务扫描补齐。当前版本的 hook 不承诺覆盖所有隐藏执行路径，因此服务运行时的扫描仍是必要补充。

不会修改 `config.toml` 或覆盖已经存在的 `notify`，本机 Computer Use 通知照常保留。移除本工具的 hook：

```sh
python3 -B app.py uninstall-hooks
```

移除按本工具当前的精确命令匹配，保留其他 hook。如果移动了工具目录，先在旧目录卸载，再在新目录安装。

## 统计口径

1. **总量 = 输入 + 输出。**缓存读取 / 写入属于输入，推理属于输出，不重复相加。未缓存输入 = 输入 − 缓存读取，包含可能存在的缓存写入。
2. **新版日志**优先读 `token_usage_record.usage`，按 `response_id` 全局去重。关联 `session_id`、`thread_id`、`turn_id`、`root_turn_id`；模型与推理强度取当时的 `turn_context`。
3. **旧版日志**读 `event_msg.token_count.info`，对同一个日志流的 `total_token_usage` 做差分。相同快照忽略；首次遇到累计值或计数器重置时仅取 `last_token_usage`。没有 last 值的未知初始基数不计为新消耗。旧版一次差分可能覆盖多次请求，界面因此使用“请求 / 记录”标签。
4. **两种累计值不可混用。**新版 `thread_token_usage` 跨恢复延续，旧版 `total_token_usage` 可能按窗口归零。解析器维护独立基线，从旧版差分中扣除已经计入的逐次记录，避免双计。新版先落盘、旧版随后补充是本机验证过的常见顺序；同累计基数下反向落盘也支持去重。
5. **子代理与自动审核**按 `session_id` 归入所属 session；存在 `root_turn_id` 时合入主 turn（包括自动续跑），无法关联时单列；主 turn 页的执行 Turn 筛选器可逐个分析实际 `turn_id`。记录跨度是首末消耗时间之差，可能包括等待间隔，不是模型活跃时长。fork 记录使用明确的继承 ordinal 边界（若有）排除复制历史；不递归重放 `history_base`。同一请求跨文件复制或归档不重复计量。
6. Session 名称从 `session_index.jsonl` 以及只读 `state_*.sqlite` 的 `name/title` 补齐；不使用 `tokens_used` 做消耗统计。时间范围按请求发生时间筛选，图表按服务电脑的本地日期聚合。session/turn 页也遵循当前筛选条件；turn 编号在筛选间保持一致。
7. **费用是估算，不换算套餐额度百分比或实际账单。**Credits 使用 Codex 费率，美元表示同样用量按 API 价格计算的成本，两者独立，不相加。缺少费率或子集计数异常时标为未定价，不当作零；混合结果只汇总已定价部分，并列出缺失记录数与 token。本机日志不能恢复服务端隐藏消耗、其他设备使用、已删除历史或缺失日志。

标记说明：`counter_reset` 表示旧累计值回退，改用本次值；`prior_usage_unattributed` 表示首次累计值包含之前的未知基数；`inconsistent_subsets` 表示子集计数异常；`total_mismatch` 表示报告总量与输入加输出不一致。单次明细保留 `reported_total` 以便核对。`unknown` 模型表示日志缺失模型信息；不会用当前模型猜历史模型。

## 费率与费用估算

主要摘要显示 Token 总量、Credits 和美元估算；未缓存输入、缓存命中率及输出 Token 默认收在“更多 Token 指标”中。当前页面展开状态在数据刷新与重新渲染时保留，重新载入页面默认收起。明细表仅显示 Token 与 Credits，美元估算保留在摘要、图表及费用构成中；Turn 明细不再单列子代理 Token。Credits 估算统一显示 1 位小数，美元估算显示 2 位小数；底层计算、排序和费率配置精度不变。摘要卡和各层 Credits 明细显示相对于**套餐参考额度**的占比。在左侧“费率设置”的“套餐参考额度”中填写套餐名称与 Credits 额度，默认是 **50,400 credits / 7 天 $200 暂定参考**，内置 ×1（2,520）、×5（12,600）、×20 / $200（50,400）、$100 套餐（25,200）及 $500 套餐（126,000）五档 7 天参考额度；按 2026-10-30 官方公告更新；$500 按 $200 的 2.5 倍暂估，×1、×5 保留历史值，不代表官方额度或套餐间的用量比例；选择“自定义”或直接修改名称、额度即可使用自己的套餐。点击“保存配置”后立即应用，重启或升级保留。占比 = 当前筛选下未舍入的 Credits ÷ 配置额度，不按筛选天数折算，也不限制在 100%；小于 0.1% 的正值显示 `<0.1%`。未定价记录不算作零占比，混合结果明确标注已知部分。这是等价参考，不是官方套餐剩余额度。

左侧进入 **费率设置**。所有倍率相对于普通输入基价；基价留空表示未知，填 0 表示明确免费。保存采用整份配置原子写入，检测其他页面的并发修改；编辑期间不自动刷新覆盖表单。模型 ID 精确匹配，支持手动添加其他模型，不会猜测版本号别名的价格。

按每条请求计算，再按每日、模型、session、turn、执行 turn 聚合。令 I 为输入、C 为缓存读取、W 为缓存写入、O 为输出、R 为推理，则五个互斥分类为 `I-C-W, C, W, O-R, R`。各分类乘以对应基价和倍率，再除以 1,000,000。只在展示时格式化小数，聚合前不舍入。工具返回字符数不参与计费；已有 token 总量不变。

GPT-6.3 新增费率核对日期 **2026-12-15**（旧模型保留历史预设）：

| 模型 | Credits 普通输入 / 百万 | USD 普通输入 / 百万 | 缓存读取倍率 | 输出 / 推理倍率 |
| --- | ---: | ---: | ---: | ---: |
| gpt-6.3-astra | 200 | $8 | 0.05 | 5 |
| gpt-6.2-astra | 200 | $8 | 0.05 | 5 |
| gpt-6.2-sol | 50 | $2 | 0.05 | 5 |
| gpt-6-astra | 250 | $10 | 0.1 | 5 |
| gpt-6.1-sol | 50 | $2 | 0.05 | 5 |
| gpt-6.1-terra | 25 | $1 | 0.05 | 5 |
| gpt-6-sol | 50 | $2 | 0.1 | 5 |
| gpt-6-luna | 2.5 | $0.1 | 0.1 | 5 |
| gpt-5.6-sol | 100 | $4 | 0.1 | 5 |
| gpt-5.6-terra | 50 | $2 | 0.1 | 6 |
| gpt-5.6-luna | 5 | $0.2 | 0.1 | 6 |

GPT-5.6 Sol 保留历史促销预设。其促销现已结束，现价 Credits 125 / 12.5 / 750、美元 $5 / $0.50 / $30（每百万输入 / 缓存 / 输出）；未自动改写历史成本。自动审核 `codex-auto-review`、`unknown` 及其他未核实模型默认不定价，允许手动填写。

- API 缓存写入默认按 30 分钟保留的 1.25×；12 小时保留为 2.5×，需自行调整。单请求输入严格超过 272,000 时，对整个请求输入及缓存应用 2×，输出及推理 1.5×；Fast 另乘 2×。
- Codex credits 公开费率未单列缓存写入和长上下文加价：本工具明确假设缓存写入 1×、不加长上下文费，可自行修改；GPT-6.3 Astra、GPT-6.2 Astra / Sol 的 Fast 另乘 2×，其余预填模型沿用 2.5×。
- 历史日志缺少可靠的服务档位记录，默认按 Standard。设置 Fast 会应用到该模型的全部历史，不声称识别了真实档位。旧版差分可能涵盖多次请求，按单条记录判断长上下文只是近似。
- 配置统一用于全历史，没有历史价格时段；不含工具服务费、税费、订阅费。默认值不会联网自动更新覆盖用户配置。
- 配置保存在数据目录 SQLite `settings.pricing`，不改 usage 账本，不需要 schema 升级或历史重扫。源码和发行包只包含公共默认值。

接口：`GET /api/pricing` 读取配置、默认值及来源；`POST /api/pricing` 保存 `models`、`credit_reference: {name, credits}` 与原始 `revision`（名称 1–80 字符，额度大于 0 且不超过 1e12），需要同源 JSON 和 `X-Token-Lens: 1`。总览、Session、Turn 接口同时返回顶层 `credit_reference`，与本次估算读取同一份配置。旧版本缺少此设置时默认 50,400，旧客户端省略该字段时保留现有配置。各用量接口增加 `costs.credits` / `costs.usd`，含 total、五类 breakdown、priced_requests、unpriced_requests 和 unpriced_tokens。所有记录未定价时 total 为 null；空结果或明确免费时为 0。单请求另含实际用于估算的 effective_rates、mode 和 long_context。

官方来源：[GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra)、[Codex credits](https://learn.chatgpt.com/docs/pricing)、[Fast](https://learn.chatgpt.com/docs/agent-configuration/speed)、[API 缓存规则](https://developers.openai.com/api/docs/guides/prompt-caching)、[Astra](https://developers.openai.com/api/docs/models/gpt-6-astra)、[Sol](https://developers.openai.com/api/docs/models/gpt-5.6-sol)、[Terra](https://developers.openai.com/api/docs/models/gpt-5.6-terra)、[Luna](https://developers.openai.com/api/docs/models/gpt-5.6-luna)。

GPT-6.3 Astra 的 Plus / Pro / Business 套餐内用量为 6.2 Astra 的 3 倍，标价不变。每模型新增 `allowance_multiplier`，6.3 默认 1/3（参考估算），其他模型 1，可在费率页修改。请求及聚合的 `costs.credits.reference_total` 是套餐占比分子，按各模型 Credits × 倍率后求和；Credits、美元仍按标价显示，分母保留用户设置。旧客户端省略倍率时保留当前值；未定价仍未知，不当作免费。三倍用量没有官方公布的结束日期。Business Fast 原价优惠截至 2026-12-31，按需手动设置，不自动识别账户。

## GitHub 自动发布

`.github/workflows/release.yml` 在推送 `v*` 版本标签时运行：校验标签与 `VERSION` 一致，在 macOS 上运行完整 Python 和前端测试、检查语法，然后调用现有打包脚本，创建 GitHub Release 并上传 macOS ZIP 和 `.zip.sha256` 校验文件。测试失败或版本不匹配时不发布；普通分支提交不触发发布。

修改 `VERSION`、提交并推送代码后发布对应标签，例如：

```sh
git tag -a v0.2.17 -m "Token Lens v0.2.17"
git push origin v0.2.17
```

在仓库 Actions 查看运行进度，在 Releases 下载安装包。工作流使用 GitHub 自动提供的 `GITHUB_TOKEN` 和 `contents: write` 权限，不需要配置个人 token 或上传本机 deploy key；仓库需允许使用 GitHub Actions。已有同名 Release 时创建失败，不覆盖已发布产物。

若首次构建失败，可在 Actions → Release → Run workflow 中选择 `main` 并填写已有版本标签重试。手动运行使用当前工作流，但检出并打包指定标签的源码，仍校验其 `VERSION`。Python 测试逐项输出实际耗时，单项超过 180 秒才输出诊断堆栈；发布测试步骤仍有 15 分钟超时。`.github/workflows/tests.yml` 在 main 提交、PR 或手动运行时执行同样的完整测试，Python 语法单列，不创建 Release。服务绑定数值回环地址时跳过 HTTPServer 默认的反向 DNS 查询，避免环境 DNS 故障反复拖慢启动、安装和重启测试。

## 数据与维护

原始读取目录：`$CODEX_HOME/sessions`、`$CODEX_HOME/archived_sessions`（默认 `~/.codex`）。没有读取 `auth.json`。索引在 `.data/usage.sqlite3`，仅保存计数、关联 ID、时间、模型、项目路径与最多 240 字的用户摘要；不复制完整对话或工具输出。请求对话在展开时才从索引指向的原始日志中读取，并通过本机接口显示，正文不写入数据库。`.data/` 已从 Git 排除。

支持同一 Turn 中途追加输入（mid-turn steering）的可见对话记录。原生消息与事件消息混合时按角色、正文一对一去除镜像，保留仅存在于事件中的追加输入及真实重复指令。追加输入不会另建 Turn 或虚构用量；费用仍来自原始 response_id 用量记录。日志不能确认该输入是否被当次请求读取时显示提示，也不推断服务端 steering 接受或生效状态。

对话关联按同一日志中相邻用量记录划分：上行是该区间新增的可见用户 / 工具消息，不是包含全部缓存历史的 API 报文。工具调用属于助手输出，其执行结果单列并归入下一请求的输入；旧版日志晚记 token 的顺序也单独处理。系统 / 开发者指令、内部推理和媒体二进制不展示；图片、音视频用附件占位说明。若日志丢失或位置变化，显示原因并保留原有 token 统计。单次读取区间超过 32 MB、单行超过 16 MB 或消息数量超过上限会明确提示省略；普通长文本每次加载 12,000 字符。

导入器保存 inode、字节偏移、时间、大小、已解析前缀的 SHA-256 及解析状态；追加解析与 SQLite 写入在事务内完成。文件增长时先流式校验此前缀，变化则完整重扫，避免只比较尾部而漏掉中段重写。未变化文件直接跳过；增长文件的前缀校验会额外读取历史字节，但不重复解析或计费。未结束的 JSONL 行留待下次解析；畸形行计数后跳过。重扫通过 UPSERT 更新已有请求的位置和关联元数据，保留原 token 计数；继承 ordinal 或同流重复记录只修复已有请求定位，不产生新计费。

v0.1.2 将索引 schema 升到 2，只清空可再生的 `files` 游标，保留用量、会话和 hook 数据，首次启动自动完整重扫。手动刷新完成后会重新读取已展开请求，清除缓存的旧错误。Turn 页面仍按单条请求展开，不加载整轮聚合时间线。原文件尚在但目标 response 已被移除时，无法还原不存在的正文，用量仍保留。

user 正文过滤 Codex 自动注入的环境、插件、浏览器和 AGENTS 指令块；assistant 与 tool 文本保留。相邻 marker 失效时跳过并显示区间扩大的 warning。当前记录无法匹配时，接口区分 `source_unavailable`（文件不存在或不可访问）、`stale_offset`（偏移失效）和 `response_mismatch`（response_id 不匹配），不将 JSON 解析失败描述成文件删除。

v0.1.3 将 schema 升到 3，为树导航建立工具元数据索引：只保存工具名、调用 ID、事件位置、可见返回文本的字符和字节数，不保存工具参数与完整正文。升级后自动重扫，日志改写时重建该文件的工具索引。调用按相邻有效用量 marker 归属请求，结果按同文件 call_id 关联；复制历史仍按 response_id 汇总。没有用量 marker 的调用暂时无法归属某次请求，未落盘的结果在后续采集时补齐。字符数按文本视图计算，媒体使用占位符，不代表原始媒体大小或精确 token 数。

v0.1.4 在超大记录触发大小提示前，使用最多 4 KB 的 JSON 前缀确认外层记录类型。压缩快照、运行时元数据和内部记录本来就不作为正文展示，因此不再重复提示“对话已省略”。可见消息、工具调用及返回结果仍受原有 16 MB 单条读取上限保护；不能确认类型时继续告知内容可能缺失。分类只读取外层 type、payload.type 与 role，不会把工具正文引用的同名字段当成记录类型。

```sh
# 单次补齐、重建派生索引（不修改 Codex 原始日志）
python3 -B app.py sync
python3 -B app.py sync --rebuild

# 自定义路径与端口；全局参数放在子命令前
python3 -B app.py --codex-home /path/to/.codex --data-dir /path/to/index serve --port 8766

# 统计与运行集成测试（集成测试需要允许本机 loopback 监听）
python3 -B -m unittest discover -s tests -v
node tests/test_context_chart.js
node tests/test_frontend.js
node tests/test_pricing_frontend.js
node --check static/app.js
node --check static/pricing.js
```

源码运行不会注册自启系统服务，下次开机运行 `start.command` 即可。安装包版本提供可选的 macOS 登录自启，可通过 `token-lens autostart on/off` 管理。Codex hook 配置在安装后持续保留，不依赖看板自启。

## 实现结构

```text
Codex 原始 JSONL ── 历史回填 / 增量读取 ─┐
                                       ├─ SQLite ─ HTTP API ─ 本地前端
Stop / Interrupt / SubagentStop ─ hook ─┘
```

- `codex_usage/importer.py`：日志适配、请求去重、差分与恢复、turn 关联。
- `codex_usage/store.py`：派生索引结构。
- `codex_usage/api.py`：统一筛选与四层汇总。
- `codex_usage/pricing.py`、`static/pricing.js`：可编辑费率、逐请求估算、费用展示与配置页。
- `codex_usage/messages.py`：按请求关联并按需读取可见对话，支持旧版工具结果顺序和长消息分段。
- `app.py`：CLI、后台增量采集、hook 安装 / 卸载和本地 HTTP 服务。
- `codex_usage/lifecycle.py`、`manage.py`：安装后的固定管理入口、进程身份校验、服务及登录自启管理。
- `codex_usage/installation.py`、`installer.py`：包校验、独立目录安装、SQLite 一致性迁移、升级及回退。
- `scripts/build_release.py`：白名单打包与校验文件；`packaging/README.md`：分发使用说明。
- `static/`：中文看板，不依赖 CDN。
- `tests/`：重复快照、恢复基数、混合日志、文件截断 / 半行、子代理归并、筛选、hook 保留、独立采集与 HTTP 集成。

官方参考：[Hooks](https://learn.chatgpt.com/docs/hooks)（事件、stdin、信任流程）；[配置参考](https://learn.chatgpt.com/docs/config-file/config-reference)（`notify` 配置）。日志适配基于本机 Codex 0.150–0.153 系列实际记录，rollout 格式不是稳定的公共接口；升级后可用采集状态和测试复核。

## v0.2.7 Agent 上下文选择

Turn 的输入上下文图可选择主 Agent、子 Agent 或自动审核线程。默认主 Agent，同一线程的续跑按请求时间连接，各线程不混合；切换只更新图表，不影响汇总、分页或单条对话。刷新保留当前选择，筛选移除该线程时回退到主 Agent（没有主 Agent 时选择首个可用线程），切换 Turn 后恢复默认。下拉框显示线程短 ID、可用标题和请求数，完整线程 ID 可悬停查看。

## v0.2.8 多 Agent 同图对比

默认在一张上下文图中显示所有 Agent，不同颜色对应不同线程，共用请求时间轴和输入 Token 刻度。点击图例或下拉选项可单独查看 Agent，再次点击该图例或选择“全部 Agent”恢复所有曲线；切换时坐标刻度和线程颜色保持一致。仅更新图表，总消耗与已展开的对话保持不变。

## v0.2.9 Agent 筛选联动明细

默认显示全部 Agent；图例和下拉选择同步筛选上下文曲线、请求明细与左侧导航，保留原请求编号。切换回到第一页，分页与跳转按筛选后的列表计算。当前 Agent 的对话展开状态保留，其他 Agent 的展开收起；原始用量及顶部 Turn 汇总保持不变。

## v0.2.10 可读 Agent 名称

从 rollout 的 session_meta 和 Codex 本地线程索引提取任务路径、昵称、角色及自定义名称，统一显示于图例、Agent 选择、执行 Turn、请求明细和左侧导航。优先自定义名称或任务名，辅以昵称和角色；重名自动编号。没有名称的自动审核线程显示“自动审核 1、2…”，不再冒用继承的用户正文。完整线程 ID 留在悬停详情。升级仅补读历史日志头，不清空扫描游标、不重算用量。
