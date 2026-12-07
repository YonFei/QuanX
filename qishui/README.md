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
| 我的页「免费听时长」 | ⛔ 当前版本不可用（换来开屏关闭）；把 dsp 那一行注释掉即可恢复 |
| 开屏广告 | ✅ 已关闭（清空 `dsp` 的 `ad_launch_list`）；代价是上面这条领取功能 |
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

4. **`tnc*-*.zijieapi.com` 与 `/get_domains` 不能拦**（2026-12-07 移除）。TnC 是字节全系 App
   共用的域名调度服务，主机名完全相同，只靠 `aid` 区分业务（汽水 8478、抖音 1128）。原规则
   只按「主机 + 路径」匹配，会把抖音的调度请求一并 reject-200；抖音拿到 200 空 body 后
   无域名可择优、回退兜底域名并反复重试，表现为首帧慢、滑动和播放卡顿。这条对去广告零收益，
   已连同 hostname 通配一起删掉。

## 两个版本互斥，按需切换

**当前 = 关开屏版**（默认）。想换成“有开屏但能领时长”，把 conf 里这一行前面加 `;` 注释掉：

```
^https:\/\/[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+){1,3}\/luna\/ads\/dsp\/retrieve url jsonjq-response-body '.ad_launch_list = []'
```

反过来想再关开屏，去掉 `;` 就行。两种状态都验证过，不会把 App 搞挂。

## 变更记录

- 12-07 09:30 移除 `tnc*-*.zijieapi.com` 与 `get_domains` reject（误伤抖音 aid=1128 的域名调度），规则 11 → 10 条
- 23:26 撤回 dsp 脚本分流，定案为 10 条稳定版（开屏保留、免费听时长可用）
- 23:12 新抓包证实激励流程自己会再调一次 dsp（间隔 2~3s），改用时序判断：只清 5 分钟内第一次调用
- 22:41 撤回脚本方案，回到 10 条稳定版（有开屏 + 能领）
- 22:38 脚本版失败：有开屏 + 点不开（`$done({})` 疑似清空了激励接口响应体）
- 22:36 dsp 分流改用脚本（`qishui.js`），按开屏特征 + 激励时间窗判断
- 22:26 版本号挂到 `hostname` 末尾，便于在 MITM 列表核对是否更新
- 22:31 确认 dsp 是开屏/激励共用位：清空即两边一起失效
- 22:25 试拦 dsp 开屏：`.ad_launch_list = []`（不用 reject，保持 JSON 合法），其余不变
- 22:14 撤回开屏复测，回到 10 条可用版
- 22:10 复测开屏（仅 splash 两条）→ 失败：开屏仍在、领时长失效
- 22:07 conf 精简到 10 条规则
- 21:46 确认 `/luna/ads` 前缀误杀 `ads/config`，加锚点修复「免费听时长」
- 18:20 回滚 MITM 新增域名（`conf.qishui.com` 一进就全 App 网络错误）
