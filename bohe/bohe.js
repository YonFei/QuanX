/***************************************************************
 * 薄荷健康 · Quantumult X 净化脚本
 *
 * 适配版本：薄荷健康 iOS 15.11.1（com.boohee.food）
 * 抓包时间：2026-11-17（冷启动抓包）
 * 脚本作者：YonFei
 * 说明：改动遵循"能删字段就删字段、删了怕崩就清内容"，
 *      每个删除项都留了 delete / blank 两种模式可切换。
 *
 * 处理清单（按 URL 分流）：
 *   1. 记录页推荐流        meta-interface/v2/index
 *   2. 记录页上周小结卡    meta-interface/v2/index（同一个响应）
 *   3. 全站弹窗            *sensorsdata.cn/api/v2/sfo/user_popup_configs
 *   4. tab 悬浮气泡        meta-interface/v1/index/page_float_bubbles
 *   5. 气泡与红点          meta-interface/v1/index/bubble_list
 *   6. 我的页会员卡        app-interface/v1/user/index
 *   7. 广场运营位（可选）  meta-interface/v1/index/plaza
 ***************************************************************/

const version = 'V1.1.0';

/**
 * 开关：改 true / false 即可，不需要动下面的逻辑
 */
const OPT = {
  // 记录页下半部分：大家都在看 + 瀑布流 + "更多友友动态/更多减重好物"
  indexFeed: true,

  // 记录页顶部运营 banner
  // 抓包里返回 3 条，但界面上实际看不到（banner_pos 可能对应别的页面），保持关闭
  indexBanner: false,

  // 记录页"上周小结"卡 —— 就是截图里那张：
  //   「28」圆环 + "看看哪些习惯在帮你变好?" + 日期 11.09-11.15 + 查看按钮
  // 对应字段 data.summary（date = 11.09-11.15，total_score = 28），文案是客户端本地写死的
  indexSummary: true,
  // 'delete' 整块消失（默认，符合需求）；万一白屏或崩，改成 'blank' 只清内容
  summaryMode: 'delete',

  // 记录页"算热量 / 16:8轻断食 / 科学用药"三张模板卡
  // 经截图确认这就不是"习惯"栏，跟需求无关，保持关闭
  indexTemplate: false,

  // 全站弹窗（广告弹窗、会员催办弹窗，共 31 条弹窗计划）
  popup: true,

  // 各个 tab 上的悬浮广告气泡
  floatBubble: true,

  // tab 气泡数据与红点
  bubbleList: true,

  // 我的页会员催办卡片
  mineVip: true,
  // 'delete' 整块消失（默认，符合需求）；'blank' 保留卡片轮廓只清内容
  mineVipMode: 'delete',

  // 广场顶部三条运营 banner（广场 tab 保留时才需要）
  plazaBanner: false
};

/*********************** 工具 ***********************/

function isObj(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

// 把对象里的字符串字段清空，保留字段本身和类型
function blankStrings(obj) {
  let changed = false;
  if (!isObj(obj)) return false;
  Object.keys(obj).forEach(function (k) {
    const v = obj[k];
    if (typeof v === 'string' && v !== '') {
      obj[k] = '';
      changed = true;
    }
  });
  return changed;
}

// 上周小结卡：清空到"看起来是空卡"的状态，作为 delete 失败时的兜底
function blankSummary(s) {
  let changed = false;
  const strKeys = ['date', 'link_url', 'member_link', 'summary_text', 'summary_value', 'summary_unit', 'icon'];
  strKeys.forEach(function (k) {
    if (typeof s[k] === 'string' && s[k] !== '') {
      s[k] = '';
      changed = true;
    }
  });
  if (s.total_score !== 0) { s.total_score = 0; changed = true; }
  if (s.show_days !== 0) { s.show_days = 0; changed = true; }
  if (s.has_gen !== false) { s.has_gen = false; changed = true; }
  if (s.state !== false) { s.state = false; changed = true; }
  return changed;
}

/*********************** 1. 记录页 ***********************/

function handleRecordIndex(json) {
  const d = json.data;
  if (!isObj(d)) return false;
  let changed = false;

  // 推荐流：recom_cards 是"大家都在看"瀑布流本体（20 条），
  // recom_btns 是底部的"更多友友动态 / 更多减重好物"两个按钮。
  if (OPT.indexFeed) {
    if (Array.isArray(d.recom_cards) && d.recom_cards.length) {
      d.recom_cards = [];
      changed = true;
    }
    if (Array.isArray(d.recom_btns) && d.recom_btns.length) {
      d.recom_btns = [];
      changed = true;
    }
    if (Array.isArray(d.articles) && d.articles.length) {
      d.articles = [];
      changed = true;
    }
  }

  // 顶部运营 banner
  if (OPT.indexBanner && Array.isArray(d.banners) && d.banners.length) {
    d.banners = [];
    changed = true;
  }

  // 上周小结卡（"看看哪些习惯在帮你变好?"）
  if (OPT.indexSummary && isObj(d.summary)) {
    if (OPT.summaryMode === 'delete') {
      // 整块移除：客户端拿不到 summary 就不会建这张卡
      delete d.summary;
      changed = true;
    } else if (blankSummary(d.summary)) {
      changed = true;
    }
  }

  // 模板卡（"看看哪些习惯在帮你变好"候选项）
  if (OPT.indexTemplate && Array.isArray(d.lite_templates) && d.lite_templates.length) {
    d.lite_templates = [];
    changed = true;
  }

  return changed;
}

/*********************** 2. 全站弹窗 ***********************/

function handlePopupConfig(json) {
  if (!OPT.popup) return false;
  // popup_plans 里是全部弹窗计划：限时活动、会员催办、商品推荐…
  // 清空后 SDK 拉不到任何计划，自然不会再弹。
  if (Array.isArray(json.popup_plans) && json.popup_plans.length) {
    json.popup_plans = [];
    return true;
  }
  return false;
}

/*********************** 3. tab 悬浮气泡 ***********************/

function handleFloatBubbles(json) {
  const d = json.data;
  if (!isObj(d)) return false;

  // 已知位置：record(记录) discover(广场) mine(我的) shop(商店) wlcenter(减重中心)
  const slots = ['record', 'discover', 'mine', 'shop', 'wlcenter'];
  let changed = false;

  slots.forEach(function (k) {
    const b = d[k];
    if (!isObj(b)) return;
    if (b.title || b.pic_url || b.jump_url) {
      b.title = '';
      b.pic_url = '';
      b.jump_url = '';
      changed = true;
    }
  });
  return changed;
}

/*********************** 4. 气泡与红点 ***********************/

function handleBubbleList(json) {
  const d = json.data;
  if (!isObj(d)) return false;
  let changed = false;

  if (isObj(d.bubbles) && Object.keys(d.bubbles).length) {
    d.bubbles = {};
    changed = true;
  }
  if (isObj(d.dots)) {
    Object.keys(d.dots).forEach(function (k) {
      if (d.dots[k] !== false) {
        d.dots[k] = false;
        changed = true;
      }
    });
  }
  return changed;
}

/*********************** 5. 我的页会员催办 ***********************/

function handleMineIndex(json) {
  if (!OPT.mineVip) return false;
  const d = json.data;
  if (!isObj(d)) return false;
  const mc = d.member_center;
  if (!isObj(mc)) return false;

  // 整块消失：我的页那张"会员已过期，年卡立减10元"卡片由 member_center 构建，
  // 拿不到就不再渲染。
  if (OPT.mineVipMode === 'delete') {
    delete d.member_center;
    return true;
  }

  // 兜底：只清内容、保留轮廓。App 万一不做空判断也不会崩。
  let changed = false;
  changed = blankStrings(mc) || changed;

  if (Array.isArray(mc.scroll_cards) && mc.scroll_cards.length) {
    mc.scroll_cards = [];
    changed = true;
  }
  if (isObj(mc.left_side_card) && blankStrings(mc.left_side_card)) changed = true;
  if (isObj(mc.right_side_card) && blankStrings(mc.right_side_card)) changed = true;
  if (isObj(mc.banner) && blankStrings(mc.banner)) changed = true;

  return changed;
}

/*********************** 6. 广场运营位 ***********************/

function handlePlaza(json) {
  if (!OPT.plazaBanner) return false;
  const d = json.data;
  if (!isObj(d)) return false;
  let changed = false;

  if (Array.isArray(d.recommend_ads) && d.recommend_ads.length) {
    d.recommend_ads = [];
    changed = true;
  }
  if (isObj(d.free_tail) && d.free_tail.display) {
    d.free_tail.display = false;
    changed = true;
  }
  return changed;
}

/*********************** 路由 ***********************/

const ROUTES = [
  { test: /meta-interface\/v2\/index(\?|$)/, handler: handleRecordIndex },
  { test: /sfo\/user_popup_configs(\?|$)/, handler: handlePopupConfig },
  { test: /index\/page_float_bubbles(\?|$)/, handler: handleFloatBubbles },
  { test: /index\/bubble_list(\?|$)/, handler: handleBubbleList },
  { test: /app-interface\/v1\/user\/index(\?|$)/, handler: handleMineIndex },
  { test: /meta-interface\/v1\/index\/plaza(\?|$)/, handler: handlePlaza }
];

function main() {
  const url = ($request && $request.url) || '';
  const body = $response && $response.body;

  // 没有响应体、或不是字符串（二进制）→ 原样放行
  if (!body || typeof body !== 'string') {
    return $done({});
  }

  let json;
  try {
    json = JSON.parse(body);
  } catch (e) {
    console.log('bohe: 响应不是 JSON，放行 ' + url);
    return $done({});
  }

  // 业务错误码不处理，避免和服务端状态打架
  if (json && json.code !== undefined && String(json.code) !== '0') {
    return $done({});
  }

  let changed = false;
  for (let i = 0; i < ROUTES.length; i++) {
    if (!ROUTES[i].test.test(url)) continue;
    try {
      if (ROUTES[i].handler(json)) changed = true;
    } catch (e) {
      // 单条规则出错不影响其它接口
      console.log('bohe: ' + url + ' 处理失败 ' + e);
      return $done({});
    }
    break;
  }

  if (!changed) return $done({});
  $done({ body: JSON.stringify(json) });
}

main();
