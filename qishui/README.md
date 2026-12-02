# 汽水音乐 · Quantumult X 重写

> App：汽水音乐 iOS 21.9.0
> 基线：上游 `ddgksf2013` QiShuiMusicAds.conf V1.0.6
> 抓包：`2026-11-29-030834`（2410 条，采集时全部规则关闭）

引用地址：

```
https://raw.githubusercontent.com/YonFei/QuanX/main/qishui/qishui.conf
```

启用前关掉上游那份引用。改完先 push 再更新，GitHub raw 约 5 分钟缓存。

## 结论

| 目标 | 结果 |
| --- | --- |
| 播放页 / 商城 / 搜索广告 | ✅ 已拦 |
| 我的页「免费听时长」 | ✅ 可用（关键是放行 `/luna/ads/config`） |
| 开屏广告 | 🟡 22:25 试拦 `ads/dsp`（清 `ad_launch_list`，保持 JSON 合法）；splash 两条已确认会打断激励，不再用 |
| 底部「福利」Tab | ❌ 放弃：tab 列表在 `conf.qishui.com`，该域一进 MITM 全 App 网络错误 |
| 跳过激励视频 | ❌ 不可行：门槛是广告服务端签在 `time_token` 里的 `nbf`，改不动 |

## 三个踩过的坑

1. **上游 `\/luna\/ads` 是前缀匹配**，会把 `/luna/ads/config` 一起 reject。而该接口返回
   `reward_config`（30 分钟 / 30 分钟 / 1 天畅听），被误杀后「免费听时长」整条链路失效。
   改成 `\/luna\/ads(\?|$)` 加锚点。

2. **`/luna/advert/splash/*` 和 `/luna/ads/dsp` 不能拦**。清空 `launches` 后开屏确实消失，
   但激励广告的展示状态被卡住，点「免费听时长」没反应。开屏和领时长只能二选一。

3. **`/luna/me` 里的 `reward_ad_banner` 在 21.9.0 不存在**。上游那条 `del()` 一直是空操作，
   真正的入口是 `me_tab_banners.banner_list=["reward_ad"]` 和 `me_tab_banners.ads_banner`。

## 变更记录

- 22:36 dsp 分流改用脚本（`qishui.js`）：命中开屏特征且距激励入口 >60s 才清空，否则放行
- 22:26 版本号挂到 `hostname` 末尾（`v20261202-2226.qxv.com`），便于在 MITM 列表核对是否更新
- 22:31 确认 dsp 是开屏/激励共用位：清空即两边一起失效
- 22:25 试拦 dsp 开屏：`.ad_launch_list = []`（不用 reject，保持 JSON 合法），其余不变
- 22:14 撤回开屏复测，回到 10 条可用版
- 22:10 复测开屏（仅 splash 两条）→ 失败：开屏仍在、领时长失效
- 22:07 conf 精简到 10 条规则
- 21:46 确认 `/luna/ads` 前缀误杀 `ads/config`，加锚点修复「免费听时长」
- 18:20 回滚 MITM 新增域名（`conf.qishui.com` 一进就全 App 网络错误）
