/*
 * 汽水音乐 · dsp 广告位分流
 * 2026-12-02 23:12
 *
 * 抓包证据（2026-12-02-213928）：
 *   23:00:18 dsp/retrieve        ← 冷启动开屏
 *   23:00:19 incentive/retrieve  ← 用户点「免费听时长」
 *   23:00:21 dsp/retrieve        ← 激励流程自己再要一次
 *   两次响应结构完全相同，只能靠时序区分。
 *
 * 策略：只清「5 分钟内第一次」的 dsp 调用（即冷启动开屏），后续调用原样放行。
 * 安全：任何异常都回写原始 body，绝不返回空。
 */

(function () {
  var url = $request.url || "";
  if (url.indexOf("/luna/ads/dsp/retrieve") < 0) return $done({});

  var raw = $response.body || "";
  var now = Date.now();
  var KEY = "qishui_dsp_ts";
  var last = 0;

  try { last = Number($prefs.valueForKey(KEY)) || 0; } catch (e) {}
  try { $prefs.setValueForKey(String(now), KEY); } catch (e) {}

  function pass() { return $done({ body: raw }); }

  // 5 分钟内调过 dsp → 不是冷启动 → 放行
  if (last > 0 && now - last < 300000) return pass();

  var obj;
  try { obj = JSON.parse(raw); } catch (e) { return pass(); }
  if (!obj || !Array.isArray(obj.ad_launch_list)) return pass();

  obj.ad_launch_list = [];
  return $done({ body: JSON.stringify(obj) });
})();
