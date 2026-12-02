# 汽水音乐 · Quantumult X 重写方案

> 目标 App：汽水音乐 iOS **21.9.0**（`com.luna.music`）
> 基线：上游 `ddgksf2013/Rewrite` 的 `QiShuiMusicAds.conf` V1.0.6（2025-09-26）
> 抓包：`2026-11-29-030834`，2410 条请求，采集时全部重写规则关闭
> 规则在 `qishui.conf`，本目录暂无脚本（jq 够用）

## 引用地址

```
https://raw.githubusercontent.com/YonFei/QuanX/main/qishui/qishui.conf
```

启用前**关掉上游那份引用**，两份同时加载会规则冲突。

## 三个目标的结论

| 目标 | 结论 | 依据 |
| --- | --- | --- |
| 恢复「我的」页「免费听时长」 | ✅ 已定位原因 | `/luna/ads/config` 被上游 `/luna/ads` 前缀误杀，该接口返回 `reward_config`（30分钟/30分钟/1天畅听） |
| 去掉底部「福利」Tab | ✅ 已定位开关 | `conf.qishui.com/service/settings/v3/` → `video_live_tab_config.tabs` 里的 `commerce` |
| 开屏广告 | ✅ 已处理 | `splash/launch/retrieve` 的 `launches[]`，清空即可，不用牺牲 `reward_config` |
| 看视频「直接跳过」 | ⛔ 已搁置 | 真实广告的 `nbf` 签名改不动；备用素材这条路要用 `ad.zijieapi.com`，一进 MITM 全 App 崩 |

## 一、免费听时长为什么用不了

上游这条是**前缀匹配**：

```
\/luna\/ads url reject-200      → 命中 /luna/ads/config
```

而 `/luna/ads/config`（抓包 6 次）返回的正是这功能的总配置：

- `reward_config` → `ad_unit_configs[1].rewarded_scene_detail.reward_content`
  = `[{30分钟},{30分钟},{1天VIP畅听}]`，即卡片上那三格
- `splash_config`、`ad_unit_configs`、`video_live_tab_config` 相关开关

配置被 reject 成空 body，客户端拿不到三档奖励定义，功能自然瘫掉。
`qishui.conf` 里已改成只打 `/luna/ads/dsp` 和裸 `/luna/ads`（带 `(\?|$)` 锚点）。

## 二、福利 Tab 的真身

`conf.qishui.com/service/settings/v3/` 是 App 的全局设置（约 51KB JSON）：

```
data.settings.video_live_tab_config.tabs = ["discover","listen_video","song","commerce","mine"]
data.settings.coin_tab_text_config = "福利"
```

「福利」就是这个 `commerce` tab，只是显示名被 `coin_tab_text_config` 改写成了「福利」。
`qishui.conf` 文末那条 jq 从 `tabs` 里摘掉 `commerce` 即可，默认注释、验证后再开。

## 三、为什么「跳过广告」不可行

`/luna/advert/incentive/done` 的请求体里带 `post_done_extra.time_token`，这个 token
**不是看完广告才生成的**，而是在请求广告时（`ad.zijieapi.com/api/ad/v1/inspire/`）
就已经签好、随响应一起下发：

```
header:  { iat: T, nbf: T + N - 1, payload_b64: {"effective_inspire_time": N} }
payload: 广告要求观看 N 秒
```

实测三次完全吻合：

| 广告请求 | effective_inspire_time | token nbf−iat |
| --- | --- | --- |
| 46599 | 20 | 19 |
| 46631 | 35 | 34 |
| 46819 | 20 | 19 |

也就是说，「有没有看广告」被压缩成了「现在有没有到 nbf」，而 nbf 在广告开始前就被
广告服务端签死。改写能碰到的只有客户端那一侧：

- 改 `effective_inspire_time` → 只影响倒计时，token 里的 nbf 不变 → 提前提交会被判未生效
- 改 `time_token` → ECDSA 签名校验失败
- 改 `launch_duration` → 客户端自报，但改不动 nbf
- 靠 `inspire_preload` 提前签 → preload 响应里 `post_done_extra` 没有 token，
  且 `reward_config.preload = false`

唯一没被证伪的缝隙是**重放旧 token**（header 里没有用户标识），成败取决于服务端是否
按 `req_id` / token 去重，属于赌实现缺陷，不作为方案推荐。

## 四、备用素材路径（验证中）

真实广告走不通，但 `/luna/advert/incentive/retrieve` 里还躺着 4 条**汽水自建的备用素材**：

```
launch_id        6820333d59967a1afb0392e2c74fefd1.mp4
launch_duration  30          ← 明文秒数
video_list[].url p6-luna.douyinpic.com/...   ← 自家图床
md5_check        4f3f377124b14406ba0821160f6f5e1a
```

整个响应里**没有 `time_token`、没有 `post_done_extra`**。对比真实广告那条路（token 签好名带
`nbf`），这条路没有任何签名凭证，服务端只能信客户端上报的 `launch_duration`。

所以验证思路是：`reject-dict` 掉 `ad.zijieapi.com/api/ad/v1/inspire/` 的填充 → App 退回自建
素材 → 抓 `/incentive/done` 请求体看还有没有 `time_token`。

- 没有 → 服务端信客户端，可用 `jsonjq` 把 `launch_duration` 改成 1 秒
- 有 → 备用素材也被签名包着，这条路作废

`qishui.conf` 第 3 步里第一条已启用、第二条停用，等这次抓包结果。

## 变更记录

- 2026-12-02 建目录；修正 `/luna/ads` 前缀误杀；定位福利 Tab 开关；确认激励视频不可跳过
- 2026-12-02 追加第 3 步：启用 `inspire` 填充拦截，验证备用素材路径
