# Changelog

## 0.7.27

- 修「更新扩展后皮肤没变化」（Windows 上的主要表现）：
  - 启动时的资源同步多了一条判据——**文件内容**和扩展里打包的对不上就重写。
    之前只看 `bilibili-skin.config.js` 里的版本号，上次写入被占用/只写了一半/重新打包都会漏过
  - 发现资源需要刷新且是新版本时，**自动重载一次窗口**（每个版本只自动重载一次，失败不会抖）
  - `开启` 也会先同步资源再做显示，等于给了一个「刷新皮肤」的手动入口，不用先关闭再开启
  - 诊断新增「更新检查」：直接告诉你注入的资源版本和扩展版本是否一致、JS 的修改时间
  - HUD 连上宿主时会在日志里带上 `skinVersion`，能确认窗口里跑的是哪份 skin.js
- 注：装完 vsix 后如果 VS Code 提示「重新加载」，必须点掉一次，否则跑的还是旧扩展代码

## 0.7.26

- 快退/快进的图标换成 Fluent 的 `SkipBack1024Regular` / `SkipForward1024Regular`
  （带「10」的环形箭头，正好对上 10 秒，也省掉 multi-version 的 `@ricons/carbon` 依赖）

## 0.7.25

- 修复「播放中切清晰度后视频停了，但按钮还显示暂停中，得再点一次」：
  `<video>` 换源后会自己停下来，但 `pause` 事件不保证补发，`playing` 状态就留在了旧值
  - 换源时先把播放状态归零，按钮立刻和真实状态一致
  - 原来在播的，换完自动接着播（切清晰度 / 换备用 CDN / 下一集都一样）
  - 暂停状态下切清晰度仍然保持暂停，位置由 `pendingSeek` 保留
- 快进/快退从 15 秒改成 **10 秒**，图标换成 Carbon 的 `SkipBack` / `SkipForward`（`@ricons/carbon`）
- README 增加「快捷键」一节，写上 `⌘/Ctrl + Shift + .` / `⌘/Ctrl + Shift + ,`

## 0.7.24

- 续播：记住每个视频看到的位置，下次打开接着看
  - 播放中每 5s、暂停/拖动进度条/切视频时各记一次；关窗口用 `sendBeacon` 补最后一笔
  - 存的是 VS Code 的 globalState（`state.vscdb` 里 `YangZheng.bili-in-code` 那条），
    和「上次播放的视频」放在一起，多窗口共享；最多 100 个视频，超过 60 天自动清理
  - 只有「换了视频」才跳：切清晰度、音轨回退、换 CDN 都保持在当前位置
  - 片尾 15s 内当作看完，下次从头播；记录点 <5s 也不跳
- 快进/快退 15 秒
  - `⌘/Ctrl + Shift + .` 快进，`⌘/Ctrl + Shift + ,` 快退
  - 详情面板进度条左右各加了一个 `«` / `»` 按钮
- 修掉「seek 太早被 Chrome 夹回 0」：起播时的跳转改为按 currentTime 是否真的变了重试（≤10 次 ×350ms），
  慢网/可 seek 区间还没到时也能落到续播点

## 0.7.23

- 新增播放倍速（点播）
  - 宽胶囊里原来的弹幕开关换成倍速键，显示当前档位，点一次切下一档：
    0.5x → 1.0x → 1.5x → 2.0x → 4.0x → 0.5x，非 1.0x 时高亮
  - 详情面板新增「播放倍速」单选框，可以一步选到指定档位
  - 独立音轨（DASH）跟随视频同倍速；倍速越高，音画纠偏的容忍度自动放大，避免 4x 反复 seek
- 直播固定 1x：直播倍速只会不停追帧然后卡住，胶囊键和单选框在直播模式下禁用
- 弹幕开关仍保留在详情面板的控制条上（胶囊上那个位置让给倍速）

## 0.7.22

- 修复「卡顿后画面一直重复约 1 秒」：之前 `waiting` 时会把 `<video>` 暂停，400ms 后的
  `tryResume` 又 `play()` 回来；每次 pause/play 解码器都会从上一个关键帧重新起解码
  （B 站关键帧约 1–2 秒一个），看到的就是同一小段画面循环。现在卡顿只显示 spinner、
  只暂停独立音轨，视频元素自己续播，不再人为 pause/play
- `stalled` 在缓冲区已满时也会触发，之前会误判成卡顿（闪 spinner、停音轨）；
  现在 `readyState >= 3` 且缓冲还够时直接忽略
- 用户暂停时一律清掉 buffering（此前只有非卡顿暂停才清，可能一直卡在 spinner）
- 媒体事件日志补充 `currentTime`，下次能直接看出播放位置是否回退

## 0.7.21

- 修复 Windows 上音轨一直不同步/没声音：日志里是 `音轨下载失败：fetch failed`（mcdn 节点）
  - 音轨地址改为**优先非 mcdn 节点**（upos 镜像），mcdn 放到备用，避开连不通的 `xy…mcdn.bilivideo.cn`
  - 下载错误日志带上底层原因（`ECONNREFUSED` / `ENOTFOUND` / `ETIMEDOUT` 等），不再只有一句 fetch failed
- 别再“把慢当卡死”：长视频音轨要整条下载+转码才出 metadata，正常也要几十秒
  - HUD 的换线路兜底从 15s 放宽到 90s
  - 宿主等响应头 8s→15s、无数据判定 10s→20s（有数据就重置，慢速下载不会被误杀）
- 这正是之前“一直显示音轨同步中、声音一直不出来”的原因：15s 就被切走，转码永远完不成

## 0.7.20

- 修复 Windows 上「注入成功但页面里根本没有 bilibili-skin 的 script 标签」：
  安装目录里可能同时存在 `electron-browser` / `electron-sandbox` 两种 workbench.html，
  还会带版本号子目录（`...\Microsoft VS Code\<hash>\resources\app`）。之前只注入 appRoot 那一份，
  实际加载的可能是另一份。
  现在会扫描并**同时注入所有副本**，启用/同步/还原/自动恢复都按“全部副本”处理
- 诊断里的副本列表改成按序号列出，并注明会全部注入

## 0.7.19

- 诊断新增「安装内 workbench.html」扫描：列出同一份 VS Code 安装下所有 workbench.html
  （Windows 1.9x 起带版本号目录，可能存在多份），标出哪份是 appRoot、各自是否已注入、修改时间
- 用于判断「注入成功但脚本没执行」是不是因为实际加载的是另一个副本

## 0.7.18

- 修复 Windows 上「注入成功但 HUD 完全不出现、本地 API 从未被探测」：注入的 `<script>`/`<link>`
  去掉了 `?v=` 查询串（Windows 的 vscode-file 处理器对带查询串的相对路径解析不稳，脚本可能根本没加载）
- 配置读取加兜底：`window.__BILI_SKIN_CONFIG__` 缺失时直接 fetch `bilibili-skin.config.js`
  （CSP 的 connect-src 放开 `vscode-file:`）
- 诊断增强：资源文件给出精确字节数、列出 workbench.html 里引用到的资源是否都存在、打印注入片段

## 0.7.17

- 新增 `bili-in-code: 诊断` 命令：一次列出注入是否生效、资源文件、安装目录可写、注入配置、
  本地 API 端口、HUD 有没有探测/连上来、最近的失败请求、窗口占用；可一键复制（Windows 排查用）
- HUD 启动更耐慢：等本地服务从 15s 放宽到 60s，失败后后台每 5s 重试、最多 5 分钟，
  起来就挂载（Windows 首次启动/杀毒扫描拖慢扩展宿主时不再“什么都没有”）
- HUD 拿不到 state 时不再永久停止轮询：连续失败后放慢到 5s 一次，服务恢复后自动显示
- 启动阶段输出 `HUD 探测` / `HUD 已连接` 日志；API 4xx/5xx 会记到输出面板
- 注入资源改成“写临时文件 + rename 替换”：Windows 上旧文件被渲染进程占用时不再直接 EBUSY/EPERM 失败
- 修一个时序问题：`enabled` 现在先于 `visible` 写入，避免 HUD 轮询到“visible=true 但 enabled=false”
  而被当成已还原收起来（`applyPatch` 在 Windows 上较慢，窗口期更长）

## 0.7.16

- 音轨没就绪不再阻塞播放：播放按钮不再显示 loading（只在拉 playurl / 直播加载时转圈），
  画面就绪就能点播放，声音到了自动接上
- 音轨同步改成顶部提示「音轨同步中…」，胶囊里仍保留「同步音频」小标签，设置页显示「正在同步音频…」
- 就绪提示不再等音轨：视频缓冲好就弹「视频已就绪」，音轨没跟上时说明「点播放可以先看画面」

## 0.7.15

- 修复「启动后一直 loading 音轨」：mcdn 节点会收了请求不回数据，`<audio>` 连 error 都不给，
  HUD 就永远停在“加载中”。宿主下载音轨现在有超时（8s 等响应头、10s 没新数据算卡死），
  失败会返回 502 让 HUD 走回退链
- HUD 侧再加一层保险：音轨 15s 还没拿到 metadata 就换备用线路（跳过同地址的 WAV 重试），
  25s 还没好就先把“加载中”放开，让用户能播画面（声音到了会自动跟上）
- 线路探测改成真读 4-16KB 数据（之前只取 1 字节，节点回了响应头就挂住的情况探不出来）
- 音轨不再做播放前探测：mcdn 地址有连接数限制，多开一条探测连接反而让真实下载卡住；音轨靠 WAV / 备用线路 / 720P 回退
- loading / 缓冲中播放按钮不再可点，避免“点了有画面没声音”的半吊子状态

## 0.7.14

- 修复「上次开着播放器 Cmd+Q 退出，重开后再执行开启，提示另一个窗口已开启」：
  占用记录只有端口+时间，端口被别的窗口复用后看起来“还活着”，两个窗口都被挡住。
  现在占用记录带上扩展宿主会话号，`/api/health` 返回 `sessionId`，必须会话号一致才算占用者还开着
- 启动时自动清掉上个会话残留的占用记录（端口被复用也不会误判）
- 开启/拒绝开启都写进输出日志（端口 + 会话号前 6 位），方便排查

## 0.7.13

- 修复「开启后没有播放器」的真正原因：HUD 启动比本窗口的扩展宿主早，探测时只看到**别的窗口**的服务就直接绑上去了；现在会先等最多 4s，等自己窗口的服务出现（用窗口特征串匹配），匹配不上才退回
- HUD 与 SkinApi 共用同一个实例，后台每 2.5s 复查一次绑定（最多 30s），自己的服务起来后自动切回来，不用重载窗口
- 绑定结果写日志：`hud bound` / `hud bound (fallback)` / `hud rebound`

## 0.7.12

- 修复「开启后提示已开启、但播放器不出现」：多窗口共用同一份 `bilibili-skin.config.js`，后开的窗口会拿到别的窗口的端口，HUD 连到了另一个窗口的服务。现在 `/api/health` 带上本窗口特征串（工作区名 / 当前文件名），HUD 启动时按 `document.title` 匹配回自己窗口的端口，并把绑定结果写进客户端日志
- 刷新令牌时不再跟着共享 config 换端口，避免又把 HUD 甩到别的窗口
- 按需求改成**单窗口**：同时只允许一个窗口开启，另一个窗口执行「开启」会提示「请先在那个窗口执行关闭（还原工作台）」
- 窗口占用记在 globalState（含端口 + 时间），判断存活：自己的端口且比本次启动更早的记录视为上个会话遗留；其它端口探一次 `/api/health`
- 还原工作台 / 关闭时释放窗口占用

## 0.7.11

- 多窗口：`visible` 改成每个窗口独立（原来存在 globalState 里，在一个窗口「开启」会把所有已打开的窗口一起点亮，同时出声）
- 修复「还原工作台」提示“当前没有应用皮肤”、但播放器还在播：工作台已经被别的窗口还原时，现在也会关闭全局开关并收掉各窗口的播放器
- 新增全局开关（`enabled`）：还原工作台后所有窗口的 HUD 在 2 秒内自己收起并暂停，不需要挨个窗口关
- 还原后不会再有窗口残留“开启”状态，下次在任意窗口开启只显示那一个窗口

## 0.7.10

- 修复「开启」后偶尔点播放弹 `播放失败：The play() request was interrupted by a call to pause()`（重试一次又正常）：首帧缓冲时 `waiting` 会立刻 `pause()`，正好打断 `play()` 的 Promise。现在视频真正播起来之前不再因为卡顿暂停，只是转缓冲 spinner，缓冲够了自动播放
- 用户刚点播放 / 刚拖动进度条的 1.2s 内也允许缓冲自然进行，不会一卡就立刻暂停
- 播放按钮的 `play()` 被暂停/切源打断（AbortError）时不再当成播放失败弹错误；拖动、切清晰度的正常打断都静默处理
- 修复「开启后经常没有画面」：B 站 playurl 返回的第一个 CDN 偶尔 403/超时，交给 `<video>` 就是错误码 4（画面一直黑着，点重试才恢复）。现在拉取播放地址时会先用 1 字节 Range 探测各 CDN（视频和音轨并行），把能用的排到第一位
- 宿主代理请求 CDN 时统一使用和 playurl 一致的 UA，避免部分 mcdn 节点因 UA 不一致直接 403
- 切换视频源时清掉上一次的缓冲状态，不会带着旧 spinner 加载新视频

## 0.7.9

- 恢复「默认关闭」：每次打开 VS Code 窗口或重载窗口后皮肤都是关闭状态，只有执行 `bili-in-code: 开启` 才显示
- 首次应用补丁后的那一次重载会自动显示一次（否则看不到效果），之后保持关闭
- VS Code 升级覆盖 `workbench.html` 后仍会自动补回注入，但同样保持关闭
- 修复宽胶囊收起成迷你胶囊时按钮往右漂移：迷你按钮改为贴右边缘的绝对定位，收缩全程和边框保持同样的 6px 间距，不再和 width 速度对不上
- 宽胶囊收起时保留原内容，按 width 从右往左裁掉；左侧播放键原地变成三点按钮并旋转，不再额外出现第二个按钮，动画结束后无缝切到迷你态
- 播放卡顿处理：缓冲不足时暂停 video 和独立音轨、显示缓冲 spinner，缓冲区至少 2.5s（直播 1.2s）再恢复；修掉网卡时音频被 250ms 同步反复 seek 回同一小段、听起来一直重复的问题
- 缓冲 spinner 改为跟随主题色（中心圈用 focusBorder accent），隐藏播放模式下不再显示
- 收起时如果正在 loading/buffering，播放键保持 spinner，不会再闪一下正常图标才变 loading
- 启动时不再因为端口/令牌变化重写 workbench.html，避免每次启动都触发“Code 安装似乎损坏”的校验和误报（只有扩展版本变化或注入文件丢失才重新注入）
- 小屏位置预览不再用 B 站封面（经常 404），改成主题色的 LiveTvFilled 电视图标占位
- 点播首次加载不再自动播放：视频和音轨缓冲完成后弹提示「音频已就绪」，点播放按钮开始；直播保持默认直接播放。`bilibiliPlayer.autoplay` 默认改为 false（直播不受影响）
- 首次安装默认值：透明度 32%、模糊 0、暗化 0、音量 100%、不静音、移除黑边开、隐藏播放关

## 0.7.8

- 卸载/禁用扩展后不再残留设置面板：注入的脚本启动时先探测本地 API，连不上就完全不挂载，并清掉注入的样式。直接卸载扩展后打开 VS Code 不会再出现「本地服务未启动」的空设置框
- 打开窗口时如果 workbench 里还有注入（上次是开着的），自动显示皮肤，不用每次手动执行「开启」
- HUD 默认收起成右下角胶囊，并记住面板开合状态；不再每次启动都展开设置面板
- VS Code 升级覆盖 `workbench.html` 后，按上次的开启状态自动重新注入（多窗口用锁避免并发写），并提示重载

## 0.7.7

- 扩展改名为 **bili-in-code**（`name` / `displayName` / 命令分类），因为原来的名字在应用商店已被占用
- API 令牌额外持久化到 `~/.vscode-bili-player.token`：改扩展名、换 publisher 导致扩展 ID 变化时令牌保持不变，HUD 不会再因为令牌变化报 401
- 启动时会优先读这个令牌文件，读不到再回退到 globalState / 新生成

## 0.7.6

- 修复部分视频 1080P60 / 高码率画质报 `MEDIA_ERR_SRC_NOT_SUPPORTED`：这些 CDN 节点校验 `Referer`，无 Referer 直接 403，而渲染进程的 `<video>` 带不了 Referer。现在视频和音轨一样走扩展宿主代理（`/api/video`，转发 Range 并补上 Referer / UA），720P/360P 本来就能播的也会继续正常
- 代理支持 Range / 206，拖动进度条照常 seek；请求断开时会销毁上游连接，不会在后台继续下载
- 清理了重复的 CORS 响应头

## 0.7.5

- 命令面板分类从「B站皮肤」改成 `vscode-bilibili-player`，三条命令现在显示为 `vscode-bilibili-player: 开启 / 关闭（还原工作台） / 打开控制台`
- 对应更新两份 README 里的命令名

## 0.7.4

- 修复换 publisher 后一直「本地服务未响应：无效的本地访问令牌」：SkinApi 收到 401 时会重新拉取 `bilibili-skin.config.js`（带 cache buster）拿到新令牌并自动重试，不用手动重载窗口
- 扩展激活时如果发现工作台里的皮肤资源版本/端口/令牌和当前不一致，会自动重新注入（顺带更新 `?v=` 缓存键），并提示「重载窗口」一次
- `displayName` 改为 `vscode-bilibili-player`

## 0.7.3

- 修复切换视频/清晰度时误报「视频加载失败：CDN 链接可能已过期」：切换源码瞬间浏览器会 abort 上一个请求并补一个迟到的 `error`，之前会把它当成失败并依次切换所有备用 CDN，最后弹错误。现在切换后 1.5 秒内的 `error` 会先延迟确认，期间只要 `readyState >= 1` 就忽略，真正加载失败才继续走备用线路
- `publisher` 改为 `YangZheng`

## 0.7.2

- 切换视频/清晰度后自动删除上一条音轨的缓存（只保留当前音轨；20 秒内刚写过/可能被别的窗口占用的文件跳过，Windows 上被占用时留到下次清理）
- 音轨同步期间给用户明确反馈：
  - 宽胶囊里出现 `同步音频` 小胶囊（带 spinner）
  - 面板标题副行显示「正在同步音频…」（替换时间）
  - 右上角 loading toast 改为「正在同步音频，请稍后…」并说明原因（首次播放/切换清晰度要把 AAC 转 MP3，视频越长越久）

## 0.7.1

- 音频缓存改为按总大小清理：默认上限 120MB（`bilibiliPlayer.audioCacheMaxMb`，0 表示只保留最新一个），启动时和每次转码后都会清理，并顺手删掉中断留下的 `.source.m4s` / `.tmp` 碎片
- MP3 码率 192k → 128k，音轨缓存体积约减少 1/3（背景视频够用）
- 客户端日志瘦身：只记录 `loadedmetadata/playing/pause/waiting/error`，并且写入过程中超过 5MB 就轮转 `.old`（原来只在启动时轮转，能涨到十几 MB）
- 启动日志会打印音频缓存占用和上限

## 0.7.0

- logo 换成 `src/asset/files/` 下的新图：HUD 面板/输出、扩展图标（`media/logo.png`）、直播模式左上角统一用 logo（不再显示直播间封面）
- 命令精简为三条：`B站皮肤: 开启`、`B站皮肤: 关闭（还原工作台）`、`B站皮肤: 打开控制台`；删除播放视频、扫码登录、应用/还原、修复校验和、显示日志、安全模式等命令，以及安全模式的 Webview 播放器代码
- 快捷键：`Cmd/Ctrl+Alt+B` 开启，`Cmd/Ctrl+Alt+Shift+B` 关闭（还原）
- README 重写为「下载 / 安装依赖 / 启动 / 功能」四部分，拆成两份：`README.md`（GitHub）和 `README.marketplace.md`（VS Code 应用商店）
- 新增 `pnpm run vsix:store`：临时把商店版 README 换成 `README.md` 再打包，结束后自动还原（finally 保证）

## 0.6.8

- Windows 适配：
  - ffmpeg 查找支持 Windows：`BILI_FFMPEG_PATH`、winget / choco / scoop / `C:\ffmpeg\bin` 等常见目录，`PATH` 扫描按 `PATHEXT` 自动补 `.exe/.cmd/.bat`，并去掉 PATH 里的引号
  - Windows 的 ffmpeg 构建没有 `libmp3lame` 时自动退回 WAV（PCM），不会出现“有画面没声音”
  - 所有 ffmpeg/编码器子进程加 `windowsHide`，不再闪控制台窗口
  - `/api/health` 返回 `audioTranscoder` / `ffmpeg` / `platform`；HUD 启动时如果没找到 ffmpeg 会弹一次提示（带 Windows 安装命令）
  - 启动日志按平台给出安装提示；写入安装目录被拒（EACCES/EPERM）时提示以管理员身份运行 VS Code
  - 修复校验和、备份、范围请求等路径逻辑确认跨平台（`path.join` / `path.sep`）
- 文档补「Windows」章节（ffmpeg、应用皮肤权限、校验和修复、缓存路径）

## 0.6.7

- 宽胶囊的左右留白和上下对齐：`padding: 0 12px` 改成四边 `5px`（加 1px 边框 = 6px），和迷你胶囊的 6px 完全一致，收起动画里按钮不再显得比边框“跑得快”

## 0.6.6

- 修复迷你胶囊按钮没有居中：`.bili-pill` 补上 `justify-content: center`（之前内容只有 28px 宽却贴在左边，左右留白是 1px / 11px，现在四边都是 6px）

## 0.6.5

- 所有进度条统一成 shadcn/Radix `Slider`：设置面板的播放进度、音量、透明度/模糊/暗化（胶囊音量本来就是 Slider），移除原生 `input[type=range]` 和 `rangeFill`
- 直播模式新增「刷新直播」按钮：面板里在清晰度左侧，宽胶囊里在设置按钮右侧（仅直播模式显示，点播不显示）
- 迷你胶囊和宽胶囊高度统一为 40px（宽胶囊原来 46，迷你 40×40）

## 0.6.4

- 修复宽胶囊音量 Tooltip 点不了：`#bili-skin-hud` 是 `pointer-events: none`，Tooltip 又 Portal 在它里面，导致鼠标穿透到编辑器（光标变成文本输入态）；给 `.bili-tooltip` 补上 `pointer-events: auto`，现在可以按住滑杆拖动/点击
- 恢复吸顶滚动（方法栏）的主题背景，之前为了露视频把它做成透明，导致方法栏文字和下面的代码叠在一起
- HUD 实时监听 `.sticky-widget` 的高度：方法栏出现时视频整体下移同样高度，消失后自动上移恢复（小屏模式的禁入区也同步）
- 设置页等非代码编辑器保持不透明（`.settings-editor` 系列），不会透出视频

## 0.6.3

- 修复弹幕输出不自动滚动：弹幕改成一批日志一次 `append`（输出面板只刷一帧），并在第一次输出弹幕时按设置关闭 VS Code 的 `output.smartScroll.enabled`（智能滚动会在点过输出面板后锁住跟随），日志里会注明这次修改；新增设置 `bilibiliPlayer.danmakuAutoScroll`（默认开）
- 直播支持切换清晰度：清晰度下拉在直播模式下显示直播间支持的 qn（原画/蓝光/超清/高清/流畅），切换后用新的 `qn` 重新拉流；上游实际给的清晰度会显示在标题行，切不到时提示「该清晰度当前不可用」
- 直播标题行补充当前清晰度（如 `直播 · 超清 · 主播 · 3.6 万人气`）

## 0.6.2

- 宽胶囊音量改用 shadcn 的 `Tooltip` + `Slider`：悬停音量按钮弹出竖直滑块（紧凑、无大内边距），点击按钮仍然静音/取消静音
- Tooltip 只在胶囊展开完成后挂载（`pillExpanding` 期间不响应），避免从迷你展开时鼠标扫过就弹出来
- 新增**直播模式**：设置面板左下角开关；贴入直播间链接/房间号即可观看直播
  - 宿主用 ffmpeg 把直播 HLS 转成 fMP4 渐进流（H.264 直接 copy、音频转 MP3），所以 VS Code 里直播也有声音，且音画在同一条流里天然同步
  - 直播下隐藏进度条（显示 `LIVE` 标识）、选集和清晰度选择；暂停再继续会回到最新画面
- 直播弹幕：宿主用 B 站弹幕 WebSocket 协议订阅（`getDanmuInfo` 被风控 `-352` 时自动退回历史接口），按消息 id 去重后打印到输出面板
- 修复/优化弹幕发送：改为 400ms 节流，密集弹幕时不再每秒发几十个请求；加载失败、发送失败都会写进客户端日志

## 0.6.1

- 宽胶囊最右侧的「隐藏皮肤」按钮换成弹幕开关（和设置面板里的弹幕按钮同一套状态，打开后高亮）
- 宽胶囊去掉常驻的横向音量滑杆：改成悬停音量按钮时在按钮上方弹出竖直滑杆（portal 到 HUD 内，绕开胶囊的 `overflow: hidden`），点击按钮仍然是静音/取消静音
- 滑杆让出的空间给标题：宽胶囊标题可用宽度变大；标题溢出时 hover 会来回滚动（GSAP timeline），不再弹原生 `title` tooltip
- 设置面板右上角的关闭（隐藏皮肤）按钮移除；隐藏皮肤现在只能走 `Cmd/Ctrl+Alt+B` 或命令面板
- 面板底部删除绿色状态点、「本地服务已连接/断开」、「测试声音」按钮
- 删除测试音相关逻辑：`/api/test-tone.wav|mp3`、`src/server/tone.ts`、Web Audio 振荡器、`canPlayType`/`MediaSource` 探测和对应日志

## 0.6.0

- 毛玻璃统一：迷你胶囊、宽胶囊、设置面板、登录弹窗都改用同一套 `--bili-glass-bg`（当前主题 `editorWidget` 背景色 72% + `blur(20px) saturate(1.25)`），不再是接近不透明的底色
- 拖动小屏框时面板进一步“透视”：模糊降到 7px、中心几乎透明，能直接看清背后被模糊的画面
- 新增「弹幕」开关（清晰度左侧、小屏设置旁边）：打开后按 `cid` 拉取整段弹幕，播放时把到时间的弹幕逐条打印到「Bilibili 皮肤」输出面板；拖动进度条/跳集不会补发历史弹幕
- 输出面板整理：时间改为本地 `HH:mm:ss` 并加分类标签 `[启动]` / `[皮肤]` / `[播放]` / `[弹幕]` / `[客户端]` / `[错误]`；客户端 `info` 级媒体事件只写日志文件，不再刷屏

## 0.5.2

- 拖动小屏框时，设置面板中间会“开个洞”：中心逐渐透明、向外回到面板底色，配合 `backdrop-filter` 能看到一点背后被毛玻璃模糊的画面（松手即恢复）
- 小屏设置页的高度锁定为切换前配置页的高度，不再把设置面板撑高/缩矮
- 配置页和小屏设置之间加了进场动效（淡入 + 轻微上移）
- 小屏设置入口按钮在打开时高亮（`aria-pressed` 主题色底）
- 移除小屏设置右上角的关闭按钮和底部「拖到边界会自动停住」提示行
- 小屏视频重新遵守「隐藏播放模式」：不再因为开着设置面板就常驻显示

## 0.5.1

- 「小屏」模式可用：视频变成编辑区里的一块小窗口，按视频宽高比锁定，可拖动位置、拖左下角缩放（右上角锚定）
- 选择小屏后，清晰度左侧出现「小屏设置」按钮：点击把设置面板分割线以下的区域切成编辑区缩略图，再点一次或按 X 退出
- 缩略图按编辑器实际宽高等比缩放，画出顶部的标签栏/面包屑和右侧代码地图禁入区（黄/红色块），小窗拖到边界会自动停住，进不去这两块区域
- 小屏位置写入 `bilibiliPlayer.miniRect`（归一化 0-1 比例），窗口缩放后自动按比例还原，宽高比始终不变
- 拖动/缩放时实时更新真实视频在编辑区里的位置

## 0.5.0

- 视频不再用 `object-fit` 铺满编辑区，也不再靠 `mix-blend-mode` 混掉黑边：改为按画面宽高比给 `<video>` 设宽高（宽度铺满编辑区，高度 = 宽度 ÷ 宽高比；放不下时按高度回缩），横向居中、顶部让出面包屑高度，视频以外的区域直接露出编辑器背景色
- 显示方式只保留「完整」和「小屏」；`cover` / `contain` / `fill` 统一迁移为「完整」，小屏逻辑暂未实现（选择后仍按完整显示并给出提示）
- 新增「移除黑边」开关（`bilibiliPlayer.cropBars`，默认开启）：扩展宿主用 ffmpeg 的 `cropdetect` 在视频里抽 5 段画面投票，得到画面真实宽高比后按内容比例排布，片源自带的黑边被裁到可视区外；关闭或探测失败时按视频原始比例显示
- 移除 `<video>` 上残留的 `mix-blend-mode: screen`、`object-fit` 变量和 `scale(1.02)`

## 0.4.23

- 设置面板首次加载时，标题/头像/时间/清晰度/选集/用户区域显示 skeleton，减少“未加载视频”占位造成的跳动
- 视频使用 `mix-blend-mode: screen` 与编辑器背景混合，源视频里烘焙的黑边会融入 `--vscode-editor-background`，不再显示纯黑
- 鼠标点击 HUD 按钮后不再残留 focus 边框（键盘 Tab 仍保留 focus-visible）

## 0.4.22

- 展开回宽胶囊时不再把其余内容藏起来：标题、音量、设置、关闭、收起按钮随胶囊宽度增长从右往左逐步揭开，避免动画结束后整块内容突然跳出

## 0.4.21

- 展开动画改为：点击 MoreHoriz 后图标立即变成播放/暂停按钮，随胶囊宽度增长从右往左移动，同时逆时针转 360°，宽度长完后再显示其余内容
- `object-fit: contain` / 铺不满时的黑边改为编辑器背景色（视频元素和视频层都使用 `--vscode-editor-background`），不再是黑色

## 0.4.20

- 宽胶囊按钮顺序改为：设置（最左）→ 关闭（中间）→ ChevronRight（最右）
- 宽胶囊新增静音按钮 + 52px 音量滑杆；标题相应收窄，截断时才挂原生 `title` tooltip
- 从迷你展开回宽胶囊时，MoreHoriz 图标在右侧反向旋转 760ms，宽度长完后再显示内容

## 0.4.19

- 宽胶囊在设置按钮左侧新增 `ChevronRight20Filled` 按钮，点击收起到迷你胶囊
- 移除“鼠标移开宽胶囊自动变迷你”的逻辑；宽/迷你现在完全由按钮控制（迷你里的 MoreHoriz 展开，宽胶囊里的 ChevronRight 收起）
- 使用 `@ricons/fluent` 的 `ChevronRight20Filled`，与图标名一致

## 0.4.18

- 加载视频/切换画质时，迷你胶囊的 MoreHoriz 图标、宽胶囊播放按钮、设置面板播放按钮统一显示 spinner
- spinner 覆盖 `loading` 和 `audioPreparing`（音轨转码/加载）两个阶段，音轨就绪后自动恢复播放图标

## 0.4.17

- 提示信息全部改走 **sonner**（不再放进设置面板，避免撑高面板）：加载视频/准备音轨用带 spinner 的 loading toast，错误 toast 自带「重试」，普通提示、自动播放拦截提示分别用 info/warning
- 修复音频已经出声但“正在准备音轨”一直不消失：新增 `audioReady`，音频 `canplay`/`playing`/`error` 时立即关闭 loading toast
- 设置面板删除 error/notice/audioBlocked 三个 alert 区块，面板高度更稳定
- sonner 的 CSS 由 esbuild 以文本方式打进 `skin.js`，不额外依赖运行时样式文件

## 0.4.16

- 设置面板收起/展开不再用 `scale` 压扁内容：改为只动画面板高度，内容保持原始布局，超出部分由 `overflow:hidden` 裁掉
- 展开时从胶囊高度向上长高，内容渐显；收起时高度缩到胶囊高度，内容渐隐

## 0.4.15

- 迷你胶囊的 MoreHoriz 按钮保持原来的圆形按钮样式（`bili-play-btn`），只替换图标和点击逻辑，不再使用透明方形图标按钮

## 0.4.14

- 迷你胶囊的按钮改为 MoreHoriz 三点图标（Tabler `Dots`），**点击**才展开为宽胶囊，悬停不再自动展开
- 宽胶囊只在鼠标停留时保持；移开 HUD 后自动收成迷你
- 宽胶囊 → 迷你胶囊的宽度动画从 460ms 放慢到 760ms，三点图标同步转一圈
- 修复从迷你展开时鼠标正好落在右侧 X 上导致误触隐藏的问题（展开后 400ms 内忽略 X）

## 0.4.13

- 胶囊里的播放/暂停按钮移到标题左侧
- 宽胶囊 → 迷你胶囊改为右侧固定、宽度从左侧收缩，时长 460ms（原 180ms）；播放图标同步转一整圈，展开时反向转回
- 面板 → 胶囊的收起动画从 300ms 放慢到 500ms，内容模糊/淡出同步延长

## 0.4.12

- 新增「隐藏播放模式」设置（HUD 内 shadcn Switch）：关闭时视频始终按用户设置显示；开启后只有鼠标停在 HUD 上才应用透明度/模糊/暗化，移开时 `opacity=0`、`dim=1`（暗化 100%）
- 收起胶囊改为两种状态：悬停时是 400px 宽条（与展开面板同宽），移开后收缩成只保留播放/暂停按钮的迷你胶囊；播放键固定在最右侧，展开时不会从鼠标下移走
- 视频透明度/模糊/暗化增加 220ms 过渡，悬停切换不突兀
- 面板内新增 Switch 行，设置持久化到 `bilibiliPlayer.hiddenMode`

## 0.4.11

- 视频层右侧收窄到代码地图（minimap）左缘：读取 `.minimap` 的实际 `getBoundingClientRect()`，取贴着编辑器右缘的最右侧 minimap，把它从 `editorBounds.width` 里扣掉，避免视频盖住代码地图
- 兼容 minimap 关闭（宽度为 0 时跳过）、minimap 在左侧、分屏等配置；仍由 1s 轮询 + ResizeObserver 跟随布局变化

## 0.4.10

- 修复音画同步反馈环：`syncAudio` 之前每次 `canplay` 都强制写 `audio.currentTime`，触发 `seek -> canplay -> seek` 死循环，几秒内产生 3 万多次事件并把渲染进程拖死（日志里 `audio canplay` / `audio playing` 刷屏，随后 VS Code 窗口崩溃）
- 现在只在漂移超过 300ms 且距上次 seek 超过 1s 时对齐，并跳过 `audio.seeking` 状态
- 音频 `play()` 增加 pending 锁，避免同一时刻重复播放
- 媒体事件日志按类型 1s 节流；`client.log` 超过 5MB 时自动轮转到 `.old`
- 声音已验证可用：AAC→MP3 转码后 `<audio>` 能正常解码（`audioBytes` 持续增长），`测试声音` 不再是唯一出声路径

## 0.4.9

- 定位到无声根因：VS Code 自带的 `libffmpeg.dylib` **没有 AAC 解码器**（只有 mp3 / flac / vorbis / pcm），B 站音轨无论是 mp4 内嵌 AAC 还是独立 m4s 都会报 `DEMUXER_ERROR_NO_SUPPORTED_STREAMS`；WAV 测试音能正常解码
- 音频改由扩展宿主转码：`ffmpeg`（优先，AAC→MP3 192k）或 macOS 自带 `afconvert`（兜底，AAC→32kHz 单声道 WAV），再交给 `<audio>` 播放
- `/api/audio/transcoded` 按 m4s 路径缓存转码结果，支持 Range/拖动；缓存保留最近 8 个文件
- 原生 720P 也使用转码音轨，video 始终静音，避免 AAC 内嵌音轨无声
- 「测试声音」增加 MP3/WAV 探测和 `canPlayType` / `MediaSource.isTypeSupported` 日志，用来确认 workbench 的解码能力
- 移除 0.4.8 的 fetch→Blob 音轨路径（问题不是网络，是 AAC 解码）

## 0.4.8

- 独立音轨改为 `fetch -> Blob -> <audio src="blob:...">`：workbench 里 `<audio>` 直接请求 `http://127.0.0.1` 会被静默拦截（`error 4` 且 message 为空），而同一 URL 用 CORS `fetch` 正常，因此先把音轨字节抓下来再播放，并保留多个 CDN 备选源
- 原生 720P 不再挂独立音轨，直接使用 mp4 内嵌 AAC；播放 4 秒后若 `webkitAudioDecodedByteCount` 仍为 0，自动切换到独立音轨
- 「测试声音」改用 Web Audio `AudioContext` 振荡器（不经过 CSP/media-src，也不依赖网络），同时用 `<audio>` 拉本地 `/api/test-tone.wav` 验证媒体链路
- 新增渲染进程日志：媒体事件、未捕获异常、`play()/fetch` 失败都会 POST 到 `/api/client-log`，写入扩展 globalStorage 的 `client.log` 并输出到「Bilibili 皮肤」输出通道
- `/api/diagnostics` 增加最近 600 条历史（`?history=1`），方便回看播放/暂停/切源时间线
- CSP `media-src` 增加 `data:`（Web Audio 不需要，但保留给后续音频测试）

## 0.4.7

- 音轨改走本地代理 `/api/audio`：扩展宿主补 Referer/UA、把 `application/octet-stream` 规范成 `audio/mp4`、转发 Range；解决 VS Code 里 `<audio>` 直接请求 B 站 m4s 的 `MEDIA_ERR_SRC_NOT_SUPPORTED`
- 原生 720P 也获取一条 DASH 音轨，video 静音、独立 audio 出声；外置音轨失败时自动退回 video 内嵌音轨
- CSP `media-src` 增加 `http://127.0.0.1:*`
- 新增 HUD「测试声音」按钮（0.8s 440Hz WAV），用于区分 workbench 媒体输出问题
- 0.4.6 的 DASH 失败自动回退 720P / 暂停提示修复保留

## 0.4.6

- 修复 DASH 音轨在 VS Code 中 `MEDIA_ERR_SRC_NOT_SUPPORTED`（诊断显示 audio.error=4）导致无声：audio 增加 `no-referrer`、改为 1px 可视隐藏元素、音轨失败时依次尝试 `audioBackupUrls`，全部失败自动回退 720P 原生 mp4（音轨在 video 内）
- 忽略暂停导致的 `AbortError`，不再弹出“声音被阻止”黄色提示
- 移除“点播放键先解锁音轨”的特殊分支，恢复播放键始终可暂停
- 诊断上报增加 audio.error.message / networkState

## 0.4.5

- 增加 `/api/diagnostics` 本地诊断端点，HUD 每 2s 上报真实媒体状态（video/audio 的 muted/volume/paused/readyState/error、音画 drift、外部 media）
- 增加自动播放解锁：用户点击画面/按键时在真实手势里重新 `play()` 独立音轨并取消静音；被拦截时 HUD 显示提示
- 修复 DASH 音轨被自动播放策略挡住时“有画面没声音”的场景

## 0.4.4

- 修复音频生命周期关键 bug：切换清晰度/切回原生时，`load()` 先暂停旧音轨，但 250ms 同步循环又把它 `play()` 回来；随后 React 卸载旧 `<audio>`，它会变成 detached element 继续出声，导致“音画完全不同步 + 暂停还在响”
- `load()` 现在立即暂停并卸载旧音轨、标记 `audioSwitching`、用请求序号防止旧响应覆盖新音轨；切换完成后才挂载/播放新音轨
- 隐藏皮肤时不再卸载 `<video>/<audio>`，而是保持挂载、`display:none` 并暂停，避免卸载后的幽灵音频
- 实测 DASH→原生切换后旧 audio `paused=true`，DOM 中只剩 0 个音轨，不再出现第二条音轨

## 0.4.3

- 按钮/播放键/滑杆改用 VS Code 活动栏徽章配色：`activityBarBadge.background` / `activityBarBadge.foreground`（Dracula `#FF79C6` / `#F8F8F2`），滑杆增加同色已填充进度
- 音频元素按 `audioSrc` 重新挂载并强制 `load()`，避免切换清晰度/选集后复用旧 `<audio>` 导致播放上一段音轨
- 持续扫描并暂停/静音其它 B 站 DOM 媒体（旧 bilibilihelper 后台视频等），避免出现第二条音轨

## 0.4.2

- 音画同步：独立音轨每 250ms 校准一次，漂移 >120ms 立即 seek；暂停/拖动/缓冲时同时暂停 audio，修复“暂停了声音还在放”
- 切清晰度/切回原生 mp4 时停掉旧 audio；旧版 bilibilihelper 注入的背景 media 也会被暂停并静音
- 主题细节：边框改用编辑器输入框的细边框（`input.border`/`dropdown.border`），按钮、播放键、滑杆改用主题的鲜艳强调色（`focusBorder`），不再用 Dracula 偏灰的 `button.background`

## 0.4.1

- 修复主题变量作用域：VS Code 把 `--vscode-*` 定义在 `.monaco-workbench` 上，之前 HUD/视频层/Radix Portal 挂在 `body`，实际一直用回退色；现在全部挂到 workbench 内部，Portal 也移入 HUD，Dracula 等主题的颜色会真正生效
- 播放/暂停、`loadedmetadata`、`play` 时重新应用 `muted`/`volume`，修复自动播放阶段被浏览器静音后一直无声；音量滑杆固定 64px，不再挤占清晰度/铺满控件，并持久化静音状态
- 已重新同步 workbench 校验和；若仍看到「Code 安装似乎损坏」，需要完全退出并重新打开 VS Code（主进程会缓存启动时的校验结果，仅 Reload Window 不一定刷新）

## 0.4.0

- HUD 全量跟随当前 VS Code 主题：面板、按钮、输入框、下拉、滑杆、提示、弹窗均使用 `--vscode-*` 颜色变量，切换主题实时生效；只有「大会员」标签保留 B 站粉
- 暗化改为叠加当前编辑器背景色，100% 时完全回到原编辑区颜色（浅色主题不再变黑）
- 修复编辑区吸顶滚动（sticky scroll）在顶部盖出一条不透明横带的问题；滚动到方法内部时不再遮挡视频
- 收起/展开改为「内容模糊 → 尺寸过渡 → 取消模糊」的 morph 动画，面板从胶囊矩形长出/缩回
- 播放失败的重试按钮、刷新二维码等改用 shadcn/ui 风格 Button；错误/提示框使用主题校验色
- 修复登录二维码未水平居中的问题

## 0.3.0

- 1080P/1080P+：qnl > 720P 时自动请求 DASH，视频轨 + 独立 AAC 音轨同步播放；720P 及以下继续用 mp4 durl
- 清晰度选择失败时显示“已回落”提示，不再静默跳回 720P
- 视频层只铺编辑器内容区域，随侧边栏/终端/聊天栏大小变化；HUD 同步贴到编辑区右下角
- 非编辑区恢复原生不透明背景，不再透出视频
- 放宽 media-src 到 `https:` 以支持 B 站 DASH 的多个 CDN 域名

## 0.2.2

- 修复 VS Code `require-trusted-types-for 'script'` 下 HUD 空白：移除 Radix Select Viewport 注入的 `<style dangerouslySetInnerHTML>`，改用普通滚动容器
- 修复重载时输出通道已关闭导致「应用皮肤」中断；`visible` 在注入前先置为 true
- 皮肤版本变化后自动重新显示一次，避免升级后停在隐藏状态

## 0.2.1

- HUD 只连接带 `apiVersion >= 2` 的本地服务，避免多窗口升级期间连到旧版扩展而崩溃
- `episodes` 等新字段做兼容性判空

## 0.2.0

- HUD 图标全部替换为 xicons（Tabler），移除 emoji/字符图标
- 清晰度/铺满方式/选集下拉改用 shadcn/ui 风格 Radix Select
- HUD 收起/展开、登录弹窗、面板进出使用 GSAP 动画
- 登录/退出后自动刷新 playurl，清晰度列表即时更新；新增手动刷新清晰度按钮
- 支持多 P 视频与 B 站合集/season 的上一集/下一集/选集切换

## 0.1.1

- 包管理切换到 pnpm（移除 package-lock.json，新增 pnpm-lock.yaml）
- 新增扩展图标与 HUD 头像 logo（`src/asset/logo.png` 裁剪为 128/96px）
- 新增 `pnpm run vsix` 打包命令
- 补充“compile 后为什么没效果”的说明
- 修复 F5 无法启动扩展宿主：移除 `preLaunchTask`（macOS GUI 的 PATH 找不到 pnpm）

## 0.1.0

- 工作台注入：视频层注入 `workbench.html`，透明编辑区/侧边栏，视频在代码下方
- 直连 B 站 CDN（mp4 durl），`<video>` 播放，支持播放/暂停/进度/音量/清晰度
- 本地 HTTP API（127.0.0.1:17321–17330，token 校验）代理 B 站接口
- 扫码登录，Cookie 存 `SecretStorage`
- React + Tailwind HUD：透明度/模糊/暗化/铺满/换视频/收起/隐藏
- 安全模式 Webview 播放器
- 备份、还原、CSP 恢复、`product.json` 校验和修复（无填充 base64）
- 兼容并自动隐藏旧的手动后台视频注入

## 0.0.1

- 初始化 TypeScript + esbuild 扩展脚手架
- 安全模式：内嵌 B 站官方播放器（Webview）
- BV 号 / av 号 / 视频链接解析
- 状态栏入口与快捷键
