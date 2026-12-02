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
| 开屏广告 | ❌ 放弃：与激励广告共用展示状态，拦了「免费听时长」点击无反应 |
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

- 2026-12-02 按抓包校正规则，精简到 10 条
