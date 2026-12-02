/*
 * 汽水音乐 · dsp 广告位分流
 * 2026-12-02 22:36
 *
 * 背景：/luna/ads/dsp/retrieve 同时承载开屏和激励广告，
 *      无脑清空 ad_launch_list 会把「免费听时长」一起打死。
 *
 * 判据（两者都满足才清空）：
 *   1) 内容像开屏：条目带 splash_interaction 或 brand_creative_detail
 *   2) 不在激励流程中：距上次 /luna/advert/incentive/retrieve 超过 60 秒
 *
 * 任何异常一律放行，不修改响应。
 */

(function () {
  var url = $request.url || "";
  var now = Date.now();
  var KEY = "qishui_incentive_ts";

  function finish(o) { $done(o || {}); }

  // 激励流程入口：记录时间戳，响应不动
  if (url.indexOf("/luna/advert/incentive/retrieve") >= 0) {
    try { $prefs.setValueForKey(String(now), KEY); } catch (e) {}
    return finish();
  }

  // 其他请求不管
  if (url.indexOf("/luna/ads/dsp/retrieve") < 0) return finish();

  var obj;
  try { obj = JSON.parse($response.body); } catch (e) { return finish(); }
  if (!obj || !Array.isArray(obj.ad_launch_list)) return finish();

  var last = 0;
  try { last = Number($prefs.valueForKey(KEY)) || 0; } catch (e) {}
  var inIncentive = last > 0 && (now - last) < 60000;

  var isSplash = obj.ad_launch_list.some(function (it) {
    var ii = (it && it.interaction_info) || {};
    var ci = (it && it.creative_info) || {};
    return ii.splash_interaction != null || !!ci.brand_creative_detail;
  });

  // 不是开屏，或正处于激励流程中 —— 原样放行
  if (!isSplash || inIncentive) return finish();

  obj.ad_launch_list = [];
  return finish({ body: JSON.stringify(obj) });
})();
