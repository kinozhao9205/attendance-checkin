/* 内外勤判定（纯前端，无需改后端）
 *
 * 规则：
 *  - 办公室（乌兹别克斯坦塔什干 AVTECH）500 米内  => 内勤
 *  - 乌兹别克斯坦境内、但办公室 500 米外          => 外勤
 *  - 乌兹别克斯坦境外                              => 异地（不按乌兹内外勤规则）
 *
 * 办公室坐标来自 Yandex 地图：
 *   https://yandex.com/maps/org/avtech/3609228866/
 *   Tashkent, Yakkasaray District, Abdulla Qahhor St, 49A
 *   lat 41.276571, lng 69.263558
 *
 * 用法：引入本文件后调用 WorkType.classify(lat, lng) 返回 {code, label}
 * 也可在 URL 带 ?office=lat,lng&radius=500 临时覆盖（方便管理员校准）。
 */
(function (global) {
  'use strict';

  var OFFICE = { lat: 41.276571, lng: 69.263558 };
  var RADIUS_M = 500;

  // URL 参数覆盖（可选，便于现场校准圆心/半径）
  try {
    var q = new URLSearchParams(location.search);
    var o = q.get('office');
    if (o) {
      var parts = o.split(',');
      if (parts.length === 2 && isFinite(+parts[0]) && isFinite(+parts[1])) {
        OFFICE = { lat: +parts[0], lng: +parts[1] };
      }
    }
    if (q.get('radius') && isFinite(+q.get('radius')) && +q.get('radius') > 0) {
      RADIUS_M = +q.get('radius');
    }
  } catch (e) {}

  // 乌兹别克斯坦近似外接矩形（含飞地/边界余量）
  var UZ_BOX = { latMin: 37.0, latMax: 45.5, lngMin: 55.5, lngMax: 73.5 };

  function inUzbekistan(lat, lng) {
    return lat >= UZ_BOX.latMin && lat <= UZ_BOX.latMax &&
           lng >= UZ_BOX.lngMin && lng <= UZ_BOX.lngMax;
  }

  // Haversine 距离（米）
  function distanceM(lat1, lng1, lat2, lng2) {
    var R = 6371000, toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad, dLng = (lng2 - lng1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
            Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  var LABELS = {
    zh: { office: '内勤', field: '外勤', away: '异地' },
    en: { office: 'On-site', field: 'Field', away: 'Out of area' },
    uz: { office: 'Ofisda', field: 'Sayohat', away: 'Hududdan tashqari' }
  };

  function lang() {
    try {
      var l = (global.__LANG || (typeof currentLang !== 'undefined' ? currentLang : 'zh')) || 'zh';
      return String(l).toLowerCase().indexOf('uz') === 0 ? 'uz'
           : String(l).toLowerCase().indexOf('en') === 0 ? 'en' : 'zh';
    } catch (e) { return 'zh'; }
  }

  /**
   * 判定工作类型
   * @returns {{code:string, label:string, distance_m:number|null, in_uz:boolean}}
   *   code: 'office' | 'field' | 'away' | 'unknown'
   */
  function classify(lat, lng) {
    if (lat == null || lng == null || !isFinite(lat) || !isFinite(lng)) {
      return { code: 'unknown', label: LABELS[lang()].away, distance_m: null, in_uz: false };
    }
    var d = distanceM(OFFICE.lat, OFFICE.lng, lat, lng);
    var uz = inUzbekistan(lat, lng);
    var code, label;
    if (d <= RADIUS_M) { code = 'office'; label = LABELS[lang()].office; }
    else if (uz) { code = 'field'; label = LABELS[lang()].field; }
    else { code = 'away'; label = LABELS[lang()].away; }
    return { code: code, label: label, distance_m: Math.round(d), in_uz: uz };
  }

  global.WorkType = {
    classify: classify,
    distanceM: distanceM,
    inUzbekistan: inUzbekistan,
    OFFICE: OFFICE,
    RADIUS_M: RADIUS_M,
    LABELS: LABELS
  };
})(window);
