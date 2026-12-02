/*
 * 汽水音乐 · dsp 广告位分流（2026-12-02 22:36 版）
 *
 * 已被 22:41 版配置弃用：qx 的 22:36 缓存仍引用本文件，
 * 保留仅为让旧缓存通过子资源校验，当前配置不再加载它。
 */

(function () {
  var url = $request.url || "";
  var now = Date.now();
  var KEY = "qishui_incentive_ts";

  function finish(o) { $done(o || {}); }

  if (url.indexOf("/luna/advert/incentive/retrieve") >= 0) {
    try { $prefs.setValueForKey(String(now), KEY); } catch (e) {}
    return finish();
  }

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

  if (!isSplash || inIncentive) return finish();

  obj.ad_launch_list = [];
  return finish({ body: JSON.stringify(obj) });
})();
