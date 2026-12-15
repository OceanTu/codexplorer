# Token Lens · 安装与使用

## v0.2.23 GPT-6.3 Astra 与套餐折算

新增 `gpt-6.3-astra`。2026-12-15 核对，每百万 tokens 的 Standard 标价：Credits 输入 / 缓存 / 输出 **200 / 10 / 1,000**；API 美元 **$8 / $0.40 / $40**，30 分钟缓存写入 $10，Fast 2×，严格超过 272,000 输入时整条请求输入及缓存 2×、输出 1.5×。推理包含于输出。

Plus / Pro / Business 的 6.3 套餐内用量提高 3 倍，与购买 Credits 和 API 标价不同。新增每模型可配置的“套餐参考消耗倍率”，6.3 默认 1/3（依据三倍用量推算，仅为参考），其他模型 1。仅套餐占比使用折算后分子，不修改 Credits 标价、美元或套餐分母；混合模型按各自倍率汇总。API `costs.credits.reference_total` 返回折算分子。旧客户端保存时保留已设倍率；配置仍统一应用历史，不是实际账单。

官方未为三倍用量公布结束日期。Business Fast 按 Standard 的优惠截至 2026-12-31，按需手动修改 Credits Fast 倍率为 1，不自动应用到个人套餐。6.3 不支持 Ultrafast。GPT-5.6 Sol 的旧促销已结束，页面说明已纠正；其历史预设和已保存费率保留，未自动改写历史成本。

来源：[官方发布](https://openai.com/index/introducing-gpt-6-3-astra/)、[Codex 费率](https://learn.chatgpt.com/docs/pricing)、[API 费率](https://developers.openai.com/api/docs/models/gpt-6.3-astra)。

## v0.2.22 Mid-turn steering 对话兼容

同一 Turn 中途追加的输入继续归在当前 Turn；统计依赖原始用量记录及 response_id 去重，不为一条 steering 消息额外虚构 Token。修复原生 response_item 与旧版 event_msg 混合时，事件形式追加输入被整类丢弃的问题，改为按角色与正文逐条、一对一去除镜像；保留真实重复指令。

继续使用“请求明细 → 单条对话展开”，不新增聚合时间线。生成期间写入的输入保留原有不确定性提示，不声称已被该次请求读取。仅有本地日志无法确认服务端 steering accepted / applied / failed 状态，也无法从消息正文推算消耗。

## v0.2.21 Windows 自启检查修复

修复 Windows CI 自启测试中的竞争：服务 HTTP 就绪后，继续等待后台启动管理器释放管理锁，再执行下一条管理命令。保留 v0.2.20 的 GPT-6.2 Astra / Sol 费率，以及 Windows 短路径与长路径按文件系统身份比较的修复。统计口径与运行时管理锁行为不变。

## Windows 安装

需要原生 Python 3.9+ 和 Python Launcher（python.org 安装器提供）。解压 Windows ZIP 后双击 `install.cmd`，或在 PowerShell 中执行 `.\install.cmd --yes`。
源码目录的同名入口会先构建并校验安装包，再安装，无需 pip、WSL 或管理员权限。

程序、数据及配置保存在 `%LOCALAPPDATA%\Programs\Token Lens`，开始菜单提供 `Token Lens` 入口。
安装后可删除下载和解压目录。只监听 `127.0.0.1`，默认关闭登录自启，启用 hook 配置；请在 Codex 中检查并信任新增 hook。周期扫描无需 hook 即可工作。

```powershell
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" open
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" doctor
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" restart
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" stop
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" autostart on
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" autostart off
& "$env:LOCALAPPDATA\Programs\Token Lens\bin\token-lens.cmd" uninstall
```

登录自启使用当前用户的 Startup 目录；卸载保留统计数据和配置。
可通过 `--install-dir`、`--codex-home`、`--port` 自定义安装路径、日志来源及端口。
使用指定解释器时，安装前设置 `$env:TOKEN_LENS_PYTHON` 为原生 Python 可执行文件的完整路径。
以下 `.command`、LaunchAgent 及 `~/Library` 相关说明适用于 macOS。

在本机查看 Codex 的 Session、Turn 和每次请求的 token 消耗，支持展开可见对话。统计不调用模型、不需要 API key，数据留在自己的电脑上。

## v0.2.20 GPT-6.2 兼容

新增 GPT-6.2 Astra / Sol，费率核对日期 2026-11-18。每百万 tokens、Standard 模式，Credits 输入 / 缓存读取 / 输出：Astra **200 / 10 / 1,000**，Sol **50 / 2.5 / 250**；API 美元：Astra **$8 / $0.40 / $40**，Sol **$2 / $0.10 / $10**。推理包含于输出，不重复计费。

两款模型的 Fast 默认整体倍率均为 2×。API 缓存写入默认 30 分钟保留的 1.25×；严格超过 272,000 输入 tokens 时，整条请求输入及缓存 2×、输出 1.5×。Credits 沿用无长上下文加价的估算。当前仍提供 Standard / Fast；Ultrafast 可手动调整整体倍率，6.2 订阅额度为 6×，购买 credits / API 至 2027-02-28 为 3×，之后 6×，不能自动识别。

旧费率和已保存自定义配置继续优先，套餐额度保留。升级后已有 6.2 历史记录自动参与费用估算，无需重扫。同时包含本地服务启动跳过反向 DNS 的修复。

来源：[Codex Credits](https://learn.chatgpt.com/docs/pricing)、[Astra](https://developers.openai.com/api/docs/models/gpt-6.2-astra)、[Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol)。

## v0.2.19 套餐参考额度

2026-10-30 核对官方说明：$100、$500 用量翻倍；$200 仅原低额度翻倍到高额度，原高额度保留。默认 / ×20 恢复 50,400，$100 改为 25,200，新增 $500 暂定 126,000 credits / 7 天（按 $200 的 2.5 倍估算）。官方没有公布精确 Credits 额度，以上仍为参考值。已保存配置保留，可在费率设置选择新预设并保存。模型费率和用量计量不变。

来源：https://help.openai.com/en/articles/9793128-about-chatgpt-pro-tiers

## v0.2.18 自动发布与云端测试

加入按版本标签自动测试、打包并上传 GitHub Release 的工作流，支持在 Actions 手动选择已有标签重试。云端安装及服务管理集成测试使用更长等待预算，以适应 macOS runner 的后台服务启动延迟；保留原测试断言和本机等待设置。费率及用量计量沿用 v0.2.17。

## v0.2.17 GPT-6.1 Terra 费率

新增 `gpt-6.1-terra` 默认费率，核对日期 2026-10-28。Standard 模式、每百万 tokens，Credits 普通输入 / 缓存读取 / 输出为 **25 / 1.25 / 125**；API 美元普通输入 / 缓存读取 / 输出为 **$1 / $0.05 / $5**，30 分钟缓存写入为 **$1.25**。缓存读取倍率为 0.05，输出含推理且不重复相加。

API 输入严格超过 272,000 tokens 时，整条请求输入及缓存 ×2、输出 ×1.5。沿用现有 Standard 默认模式及 Fast 倍率，不增加加速档位或保留时间自动识别；API 缓存写入默认按 30 分钟保留估算，12 小时的 2.5× 可手动配置。已保存自定义费率和套餐参考额度继续优先，自动扫描间隔仍为 15 秒。刷新页面即可按新默认费率计算历史记录，无需重扫。

来源：[Codex Credits](https://learn.chatgpt.com/docs/pricing)、[GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra)。

## v0.2.16 自动扫描间隔

后台自动扫描的默认间隔由 3 秒调整为 15 秒，减少周期性扫描频率。手动刷新及 Hook 触发采集保持原行为；源码启动可通过 `serve --interval` 覆盖默认值。

## v0.2.15 $100 套餐预设

新增“$100 套餐（暂定）”预设，参考额度为 **12,600 credits / 7 天**。在费率设置中选择并保存后应用。此额度为用户指定参考，并非官方承诺；保留现有 ×1、×5、×20 和自定义选项，不改变当前已保存的套餐和模型费率。

## v0.2.14 套餐参考额度

默认及 ×20 预设参考额度调整为 **25,200 credits / 7 天**。这是用户选择的暂定估算，不是官方公布额度；×1（2,520）和 ×5（12,600）保持原值，不再按档位倍率等比例换算。仅调整参考占比，不改变 Token、Credits、美元费率或计量。已保存配置仍然优先，升级不会覆盖；可在“费率设置”选择 ×20 并保存。

## v0.2.13 GPT-6.1 Sol 费率

新增 `gpt-6.1-sol` 默认费率，核对日期 2026-09-30。每百万 tokens、Standard 模式下，Credits 普通输入 / 缓存读取 / 输出为 **50 / 2.5 / 250**，API 美元普通输入 / 缓存读取 / 缓存写入 / 输出为 **$2 / $0.10 / $2.50 / $10**。缓存读取倍率为普通输入的 0.05，与 GPT-6 Sol 的 0.1 区分；推理已包含在输出中。

API 超过 272,000 输入 tokens 时沿用输入及缓存 ×2、输出 ×1.5。默认仍使用 Standard，沿用现有 Fast 估算配置；本次仅补模型，未引入订阅内含用量与购买 credits 的两套加速倍率。50,400 套餐参考额度及已保存自定义费率保持原值。刷新页面即可按新增默认费率计算历史记录，无需重扫；若已为该模型保存自定义配置，则继续优先使用自定义值。

来源：[Codex Credits](https://learn.chatgpt.com/docs/pricing)、[GPT-6.1 Sol](https://developers.openai.com/api/docs/models/gpt-6.1-sol)。

## v0.2.12 GPT-6 Sol / Luna 费率

新增两款模型的默认费率，核对日期 2026-09-23。以下均为每百万 tokens、Standard 模式：

| 模型 | Credits 输入 / 缓存读取 / 输出 | 美元输入 / 缓存读取 / 缓存写入 / 输出 |
|---|---|---|
| gpt-6-sol | 50 / 5 / 250 | $2 / $0.20 / $2.50 / $10 |
| gpt-6-luna | 2.5 / 0.25 / 12.5 | $0.10 / $0.01 / $0.125 / $0.50 |

Credits Fast 倍率为 2.5，API Fast 倍率为 2；API 输入超过 272,000 tokens 时整条请求输入及缓存 ×2、输出 ×1.5。推理包含于输出，不重复计费。沿用现有的 Standard 默认估算方式；用户保存的模型费率和套餐额度优先，不覆盖自定义值。升级后刷新页面即可按新默认值计算这两款模型的历史消耗，无需重扫。

来源：[Codex Credits](https://learn.chatgpt.com/docs/pricing)、[GPT-6 Sol](https://developers.openai.com/api/docs/models/gpt-6-sol)、[GPT-6 Luna](https://developers.openai.com/api/docs/models/gpt-6-luna)。

## v0.2.11 侧聊补采

- 总览及所属 Session 增加默认折叠的“补充采集记录”，恢复诊断日志里的用户输入、模型、项目、工具名称和上下文观测。支持现有筛选和搜索；展开记录可手动关联所属会话，不根据时间或目录猜归属。
- 没有完整计量的历史侧聊显示“用量未知”，不会将上下文大小当作消耗。部分请求已核对、部分仍缺失时继续提示缺口。
- 在“采集状态”开启本地遥测，或执行 `token-lens telemetry on`；关闭用 `telemetry off`。开启、关闭后都需要重新打开 Codex。原配置会备份，只维护本工具自己的配置块；已有其他 OTel 配置时不会覆盖。
- Codex 当前遥测可能不含 response/turn ID，并含预热事件。因此仅对没有持久化线程、且时间、模型、Token 数与诊断采样唯一匹配的事件估算费用；有歧义、分项缺失或只有预热事件时保留待核验。后来出现原始 rollout 时以原始记录为准，避免重复计费。这是本地核对估算，不是账单认证。
- 接收服务必须保持运行；页面关闭不影响采集，但服务关闭或电脑休眠可能丢失临时会话计量。历史诊断日志已经轮转且此前没有采集的内容无法恢复。
- 补采只在本机保存最多 32 KiB 用户输入、必要计量字段及工具名称，超过上限会标注；不会保存完整助手答案或工具结果。用户输入可能包含私密内容，请按自己的数据保留需求管理本机索引。

## v0.2.10 可读 Agent 名称

从 rollout 的 session_meta 和 Codex 本地线程索引提取任务路径、昵称、角色及自定义名称，统一显示于图例、Agent 选择、执行 Turn、请求明细和左侧导航。优先自定义名称或任务名，辅以昵称和角色；重名自动编号。没有名称的自动审核线程显示“自动审核 1、2…”，不再冒用继承的用户正文。完整线程 ID 留在悬停详情。升级仅补读历史日志头，不清空扫描游标、不重算用量。

## v0.2.9 Agent 筛选联动明细

默认显示全部 Agent；图例和下拉选择同步筛选上下文曲线、请求明细与左侧导航，保留原请求编号。切换回到第一页，分页与跳转按筛选后的列表计算。当前 Agent 的对话展开状态保留，其他 Agent 的展开收起；原始用量及顶部 Turn 汇总保持不变。

## v0.2.8 多 Agent 同图对比

默认在一张上下文图中显示所有 Agent，不同颜色对应不同线程，共用请求时间轴和输入 Token 刻度。点击图例或下拉选项可单独查看 Agent，再次点击该图例或选择“全部 Agent”恢复所有曲线；切换时坐标刻度和线程颜色保持一致。仅更新图表，总消耗与已展开的对话保持不变。

## v0.2.7 更新

- 输入上下文走势图增加 Agent 选择器，可分别查看主 Agent、子 Agent 和自动审核；同一 Agent 的续跑连续展示。
- 切换只影响图表，保留合并消耗与已展开对话；刷新保留选择，筛选范围变化时自动回退，进入其他 Turn 恢复默认。

## v0.2.6 更新

- 未缓存输入、缓存命中率、输出 Token 默认折叠到“更多 Token 指标”，主要摘要保留 Token 总量、Credits、美元。
- 展开状态在当前页面的数据刷新、排序和重新渲染时保留；重新载入页面默认收起。

## v0.2.5 更新

- 会话、Turn、请求明细表移除美元估算列，Turn 明细移除子代理 Token 列；摘要和费用统计保留。
- 单条对话展开继续正常跨越整行，保持紧凑明细布局。

## v0.2.4 更新

- 美元估算统一显示两位小数，覆盖摘要、明细、图表和费用构成。计算及费率配置精度保持不变。

## v0.2.3 更新

- 套餐参考额度增加 ×1（2,520）、×5（12,600）、×20（50,400）三档 7 天预设及自定义选项，选择后自动填入，保存后应用。
- 保留已有自定义名称与额度，可直接编辑；仍沿用本机持久化配置。

## v0.2.2 更新

- 费率配置页增加套餐名称和参考 Credits 额度，默认 50,400，可根据套餐修改。保存后所有摘要和明细占比统一应用，重启和升级保留。
- Credits 继续显示一位小数。修改套餐额度只改变占比，原始用量和费用估算不受影响。升级后重新载入页面即可看到。

## v0.1.4 更新

- 修复大型压缩快照在同一 Turn 的每条请求中重复触发“超过 16 MB，已省略”提示的问题。确认属于压缩快照、运行时元数据或内部记录时，不再把正常过滤误报为对话正文丢失。
- 真正可能包含可见对话或工具结果的超限记录仍会提示，并明确 16 MB 指原始 JSON 大小。大小无法分类时保留提示，不隐藏不确定的内容缺失。
- 读取上限、token 统计与单条对话展开方式保持原样。升级后点击“刷新数据”清除已展开对话缓存即可。

## v0.1.3 更新

- 左侧导航可以收起为图标栏，再次展开；浏览器会记住选择。
- Session 的 Turn 列表与请求明细显示工具名称、调用次数和返回文本大小。字符数可直接查看，悬停摘要可查看 UTF-8 字节数；没有返回记录会单独标注。
- Turn 左侧提供“执行 Turn → 请求 → 工具”的精简折叠导航，按页列出，点击箭头或工具定位到单条对话。工具摘要只读轻量索引，正文继续按需加载。
- 首次升级会重扫历史，建立工具名称、调用 ID 和文本大小索引，不存储工具参数或返回正文，不改变 token 统计。

## v0.1.2 更新

- 修复 rollout 重写后请求对话持续返回 410：重新扫描会更新已有 response 的来源位置，保留原 token 计数；继承历史只更新定位，不重复计费。
- 升级首次启动自动清空扫描游标并重扫历史，保留统计数据。等待采集完成后，刷新页面即可读取修复后的对话。
- 跳过失效的相邻用量 marker 并给出提示；区分文件不可访问、索引偏移失效和 response_id 不匹配。
- 只过滤 user 正文中的 Codex 运行时注入块。Turn 继续使用请求行的“对话”按钮按需展开上下行与工具结果。
- 文件仍在但目标 response 已被移除时，正文无法恢复，用量记录继续保留。

## 环境

- macOS，Apple Silicon 或 Intel；Python 3.9+，需包含标准库 SQLite。
- 已在本机使用过 Codex，历史目录默认是 `~/.codex`，也支持 `CODEX_HOME`。
- 没有 pip、Node、CDN 或第三方 Python 包依赖。安装包不自带 Python；缺少环境时请先从 [Python 官网](https://www.python.org/downloads/macos/) 安装 Python，再运行安装器。

## 安装

1. 解压 ZIP，双击 `install.command`。也可在终端进入解压目录，执行 `sh install.sh`。
2. 安装器检测环境并校验文件，将完整程序复制到 `~/Library/Application Support/Token Lens/`。
3. 默认启动后台服务并打开看板。首次历史导入在后台进行，页面显示已处理的日志文件数量。
4. 打开终端并运行 `codex`，进入 **Codex CLI** 后输入 `/hooks`，检查并信任本工具新增定义。桌面版入口可能不同，安装本工具不会给所有 Codex 客户端添加 `/hooks` 命令。信任状态由 Codex 管理，安装器不会代为绕过。未收到 hook 时，运行中的服务仍会扫描日志。
5. 看到“安装完成”后，**可以删除 ZIP 和整个解压文件夹**。启动入口、后台服务和 hook 均使用安装目录，不依赖下载位置。

首装默认启用 hook，登录自启默认关闭。双击安装会询问是否启用登录自启；终端安装使用默认值。升级默认保留之前的选择。若 macOS 提示无法验证开发者，可在确认安装包来源后通过 Finder 的“打开”或系统“隐私与安全性”流程处理；本包未进行 Apple 签名或公证，安装器不会关闭系统安全设置。

## 日常打开

双击 `~/Applications/Token Lens.command`。入口会启动服务并打开保存的地址；关闭浏览器或终端不影响后台服务。

安装器也会尝试创建 `~/.local/bin/token-lens`，不会覆盖已有其他程序或修改 shell 配置。如果该目录已在 PATH 中，可以直接运行 `token-lens`；否则使用完整路径：

```sh
"$HOME/Library/Application Support/Token Lens/bin/token-lens" open
```

| 命令 | 功能 |
|---|---|
| `open` | 启动服务并打开浏览器 |
| `start` / `stop` / `restart` | 管理后台服务 |
| `status` / `doctor` | 查看版本、Python、路径、服务、扫描与 hook 状态 |
| `sync` | 单次增量导入 |
| `telemetry on` / `telemetry off` | 开启或关闭侧聊本机遥测，需重启 Codex |
| `hooks on` / `hooks off` | 安装或移除本工具的 hook |
| `autostart on` / `autostart off` | 开启或关闭登录自启 |
| `uninstall` | 停止服务、移除程序与本工具的 hook，保留统计数据和配置 |

登录自启使用当前用户的 LaunchAgent，不需要管理员权限。`stop` 会停止当前服务并卸载当前登录会话的任务；保留的自启设置会在下次登录生效。要持续关闭自启，使用 `autostart off`。

## 安装参数

```sh
# 默认安装，不询问选项；仍会启动服务和打开浏览器
sh install.sh --yes

# 自定义 Codex 目录、端口，开启登录自启
sh install.sh --codex-home /path/to/.codex --port 8766 --autostart

# 安装但暂不启动，不配置 hooks
sh install.sh --no-start --no-hooks

# 在当前用户的其他固定目录安装
sh install.sh --install-dir "/path/with spaces/Token Lens" --no-open

# 从旧源码版本复制统计索引；仅首次安装可用
sh install.sh --migrate-from /path/to/old/token-lens
```

其他参数：`--no-autostart`、`--hooks`、`--no-shortcuts`。可用 `TOKEN_LENS_PYTHON=/absolute/path/python3 sh install.sh` 指定解释器。安装目录必须位于解压目录和旧源码目录之外。默认端口 8765 被占用时会选择其他可用端口并持久保存，不会停止其他程序。

迁移前请停止旧源码版本的看板服务；安装器用 SQLite 一致性备份复制旧 `.data/usage.sqlite3`，迁移明确属于旧路径的 hook，保留原目录。新服务会补齐迁移期间的新日志。完整对话仍按需读取原始 Codex 日志，不会随索引复制。

## 找不到 /hooks 时

`/hooks` 是官方文档描述的 **Codex CLI 交互命令**，需要先在终端运行 `codex`，再在其交互界面输入。它不是终端里的独立命令，也不能据此推断某个桌面版本一定有同名入口。

在出现问题的电脑上先执行：

```sh
"$HOME/Library/Application Support/Token Lens/bin/token-lens" doctor
codex --version
codex features list
```

- `hooks_file` 是实际写入的配置路径；`hooks_configured: true` 只代表文件中存在本工具的配置，不代表 Codex 已加载、信任或执行。
- `codex_cli_on_path: null` 表示当前终端 PATH 中没有 `codex`，不等于没有桌面版。请按 [Codex CLI 官方说明](https://learn.chatgpt.com/docs/codex/cli) 配置命令行入口。
- 若 CLI 中也找不到 `/hooks`，先核对版本和 `features list` 输出。新旧版本及功能开关可能不同，不要通过重复安装 Token Lens 来猜测修复。
- 核对 Codex 实际使用的 `CODEX_HOME` 与 `doctor` 中的 `codex_home` 是否一致，安装后重新打开 Codex 会话再检查。
- 没有可用 hook 时，保持 Token Lens 服务运行仍能通过定期扫描导入新增日志；停机期间的记录会在下次启动补齐。

参考：[官方 Hooks 文档](https://learn.chatgpt.com/docs/hooks#review-and-trust-hooks)。

## 升级与卸载

升级时解压新版 ZIP，再运行安装器即可。程序安装到单独的版本目录，配置和数据不随升级覆盖；固定启动入口和 hook 命令保持稳定。重复安装不会重复添加 hook。

切换前校验新程序，已有数据库通过 SQLite backup API 备份到 `backups/`，再检查启动响应；升级失败恢复旧版本、配置及数据库。数据库来自更高格式版本时拒绝降级。旧版本和备份保留供恢复，会占用磁盘空间。本包不会自动下载更新，也不承诺任意版本之间均可降级。

运行 `token-lens uninstall` 后，`data/`、`logs/`、`backups/` 和安装配置仍保留在安装目录。重新安装可继续使用。需要彻底清理本工具数据时，在卸载完成后手动删除该安装目录；Codex 自身的原始日志不会被删除。

## 数据与排错

```text
~/Library/Application Support/Token Lens/
  bin/token-lens          固定管理入口
  current -> versions/…   当前程序
  versions/               独立的程序版本
  config.json             Codex 路径、Python、端口等
  data/                   SQLite 索引与待处理事件
  logs/                   服务日志
  backups/                升级前的一致性备份
```

服务只监听 `127.0.0.1`。只读 Codex 的历史、归档、标题索引和诊断日志，不读取账户凭据、不上传数据。本地遥测使用工具自己生成的接收密钥，保存在本机配置中。数据库保留计数、关联 ID、模型、项目路径和摘要；侧聊补采额外保留最多 32 KiB 用户输入及工具名称。完整对话在展开时从原始日志读取。原始日志丢失时无法再展开相应对话。

刷新失败先运行 `doctor`，再查看 `logs/server.log` 和 `logs/service-output.log`。若 Python 被移除或移动，重新运行安装包可更新解释器路径；Python 已不可用时，安装器仍会重新检测可用版本。

总 token = 输入 + 输出，缓存包含在输入中、推理包含在输出中，不重复相加。日志 token 不等于订阅套餐额度或账单，统计只覆盖可读取的本机历史。Codex 日志格式变化可能需要新版适配；hook 是否可用及信任状态取决于当前 Codex 版本。

ZIP 附带 SHA-256 文件校验值，包内 `manifest.json` 用于检测文件损坏；校验值本身不替代可信的分发来源。

## v0.2.0 费用估算

左侧“费率设置”可按模型分别配置 credits 和美元的输入单价、缓存 / 输出 / 推理倍率及 Fast、长上下文规则。保存立即重算历史，升级保留配置。总览、Session、Turn 和请求均同时显示 token 与两种费用估算；图表和排序可切换单位。未知价格标为未定价，不代表免费。美元是 API 等价估算，credits 是独立口径，都不是实际账单；默认值来源和假设可在设置页查看。

v0.2.1：Credits 估算显示 1 位小数，并在摘要和明细显示占 50,400 credits 的比例（用户指定的 7 天 ×20 套餐等价参考）。百分比按未舍入金额计算，不限制在 100%；底层精度、美元估算和已保存费率保留。
