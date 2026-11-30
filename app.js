/* global echarts */
(function () {
  "use strict";

  var STATIC = !!window.STATIC_MODE;
  var DATA_URL = STATIC ? "data.json" : "/api/data";

  var state = {
    data: null,
    tenor: "10",          // "2" | "5" | "10" | "30"
    years: 0,             // 0 = all
    chart: null,
  };

  var $ = function (id) { return document.getElementById(id); };

  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }

  function setStatus(text, kind) {
    $("statusText").textContent = text;
    var dot = $("dot");
    dot.className = "dot" + (kind ? " " + kind : "");
  }

  function fmt2(v) {
    return v == null ? "–" : v.toFixed(2) + "%";
  }
  function fmtS(v) {
    if (v == null) return "–";
    return (v > 0 ? "+" : "") + v.toFixed(2) + "%";
  }
  function fmtEx(s) {
    if (!s || s.v == null) return "–";
    return s.v.toFixed(2) + "%（" + s.d.slice(0, 7) + "）";
  }
  function fmtEx2(hi, lo) {
    return fmtEx(hi) + " / " + fmtEx(lo);
  }

  function cnArr() { return state.data["cn" + state.tenor]; }
  function usArr() { return state.data["us" + state.tenor]; }
  function spArr() { return state.data["spread" + state.tenor]; }

  function lastValid(arr) {
    for (var i = arr.length - 1; i >= 0; i--) {
      if (arr[i] != null) return i;
    }
    return -1;
  }

  function buildOption() {
    var d = state.data;
    var cn = cnArr(), us = usArr(), sp = spArr();
    var tLabel = state.tenor + "年";

    var eps = (d.inversions && d.inversions[state.tenor]) || [];
    var marks = eps.slice().sort(function (a, b) { return a.depth - b.depth; })
      .slice(0, 8).map(function (e) {
        return {
          coord: [d.dates.indexOf(e.date), e.depth],
          value: e.date.slice(0, 7),
        };
      });

    return {
      animation: false,
      grid: { left: 58, right: 66, top: 34, bottom: 74 },
      legend: {
        top: 2, left: 6, itemWidth: 18, itemHeight: 3, icon: "rect",
        textStyle: { fontSize: 12, color: "#444" },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "cross", label: { backgroundColor: "#555" } },
        backgroundColor: "rgba(255,255,255,.97)",
        borderColor: "#ddd",
        textStyle: { color: "#222", fontSize: 12 },
        formatter: function (ps) {
          if (!ps || !ps.length) return "";
          var i = ps[0].dataIndex;
          var h = '<div style="font-weight:600;margin-bottom:4px">' + d.dates[i] + "</div>";
          if (cn[i] != null) h += '<div style="color:#c0392b">● 中国' + tLabel + " &nbsp;" + fmt2(cn[i]) + "</div>";
          if (us[i] != null) h += '<div style="color:#1f6feb">● 美国' + tLabel + " &nbsp;" + fmt2(us[i]) + "</div>";
          if (sp[i] != null) h += '<div style="color:#7b2d8e">● 中美利差 &nbsp;' + fmtS(sp[i]) + "</div>";
          var sl = [];
          if (d.cn102 && d.cn102[i] != null) sl.push("中国10-2 " + fmtS(d.cn102[i]));
          if (d.us102 && d.us102[i] != null) sl.push("美国10-2 " + fmtS(d.us102[i]));
          if (sl.length) h += '<div style="color:#999;margin-top:4px">' + sl.join("&nbsp;｜&nbsp;") + "</div>";
          return h;
        },
      },
      xAxis: {
        type: "category",
        data: d.dates,
        boundaryGap: false,
        axisLine: { lineStyle: { color: "#ccc" } },
        axisTick: { show: false },
        axisLabel: {
          color: "#777", fontSize: 11,
          formatter: function (v) {
            var y = v.slice(0, 4), m = v.slice(5, 7);
            return m === "01" ? y : "";
          },
        },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: "#777", fontSize: 11, formatter: "{value}%" },
        splitLine: { lineStyle: { color: "#ececec" } },
        axisLine: { show: false },
      },
      dataZoom: [
        { type: "inside", start: 0, end: 100, zoomOnMouseWheel: true, moveOnMouseMove: true },
        { type: "slider", height: 18, bottom: 10, borderColor: "#e2e2e2",
          fillerColor: "rgba(123,45,142,.10)", handleStyle: { color: "#7b2d8e" },
          textStyle: { color: "#888", fontSize: 10 } },
      ],
      series: [
        {
          name: "中国" + tLabel + "国债",
          type: "line", data: cn, showSymbol: false, sampling: "lttb",
          lineStyle: { width: 1.6, color: "#c0392b" },
          itemStyle: { color: "#c0392b" }, emphasis: { disabled: true },
        },
        {
          name: "美国" + tLabel + "国债",
          type: "line", data: us, showSymbol: false, sampling: "lttb",
          lineStyle: { width: 1.6, color: "#1f6feb" },
          itemStyle: { color: "#1f6feb" }, emphasis: { disabled: true },
        },
        {
          name: "中美利差（中国−美国）",
          type: "line", data: sp, showSymbol: false, sampling: "lttb",
          lineStyle: { width: 1.2, color: "#7b2d8e", type: "dashed" },
          itemStyle: { color: "#7b2d8e" }, emphasis: { disabled: true },
          markPoint: {
            symbol: "circle", symbolSize: 15,
            itemStyle: { color: "rgba(255,255,255,0)", borderColor: "#e03131", borderWidth: 2 },
            label: {
              show: true, position: "top", distance: 4,
              formatter: function (p) { return p.value; },
              color: "#c92a2a", fontSize: 10, fontWeight: 600,
            },
            data: marks,
          },
        },
      ],
    };
  }

  function render() {
    if (!state.chart) {
      state.chart = echarts.init($("chart"), null, { renderer: "canvas" });
      state.chart.on("dblclick", function () { setRange(0); });
    }
    var prev = null;
    try {
      var o = state.chart.getOption();
      if (o && o.dataZoom && o.dataZoom[0] && o.dataZoom[0].start != null) {
        prev = { start: o.dataZoom[0].start, end: o.dataZoom[0].end };
      }
    } catch (e) { /* first render */ }
    state.chart.setOption(buildOption(), true);
    if (prev) {
      state.chart.dispatchAction({ type: "dataZoom", start: prev.start, end: prev.end });
    } else {
      applyZoom();
    }
  }

  function applyZoom() {
    var d = state.data;
    var n = d.dates.length;
    var start = 0;
    if (state.years > 0) {
      var end0 = new Date(d.dates[n - 1]);
      var y = end0.getFullYear() - state.years;
      var iso = y + "-" + String(end0.getMonth() + 1).padStart(2, "0") + "-" + String(end0.getDate()).padStart(2, "0");
      for (var i = 0; i < n; i++) {
        if (d.dates[i] >= iso) { start = i; break; }
      }
    }
    state.chart.dispatchAction({ type: "dataZoom", startValue: start, endValue: n - 1 });
  }

  function setRange(years) {
    state.years = years;
    document.querySelectorAll("#range button").forEach(function (b) {
      b.classList.toggle("on", parseInt(b.dataset.y, 10) === years);
    });
    if (state.data) applyZoom();
  }

  function zoomTo(dateStr) {
    var d = state.data;
    var i = d.dates.indexOf(dateStr);
    if (i < 0) return;
    var n = d.dates.length;
    var span = Math.round(252 * 1.5); // ~1.5 years
    var start = Math.max(0, i - span), end = Math.min(n - 1, i + span);
    state.years = -1;
    document.querySelectorAll("#range button").forEach(function (b) { b.classList.remove("on"); });
    state.chart.dispatchAction({ type: "dataZoom", startValue: start, endValue: end });
  }

  function renderStats() {
    var d = state.data, t = state.tenor, m = d.meta;
    var cn = cnArr(), us = usArr(), sp = spArr();
    var iSp = lastValid(sp);
    var cnL = m.cn_last[t], usL = m.us_last[t];

    $("mDate").textContent = (cnL && cnL.d ? cnL.d : "–") + " / " + (usL && usL.d ? usL.d : "–");
    $("mCn").textContent = (cnL && cnL.v != null) ? cnL.v.toFixed(2) + "%" : "–";
    $("mUs").textContent = (usL && usL.v != null) ? usL.v.toFixed(2) + "%" : "–";
    $("mSp").textContent = iSp >= 0 ? fmtS(sp[iSp]) : "–";
    var sl1 = m.cn10_2_last, sl2 = m.us10_2_last;
    $("mSlope").textContent = "中 " + fmtS(sl1 && sl1.v) + " ｜ 美 " + fmtS(sl2 && sl2.v);

    var st = d.stats[t];
    $("mCnEx").textContent = fmtEx2(st.cn_max, st.cn_min);
    $("mUsEx").textContent = fmtEx2(st.us_max, st.us_min);
    $("mSpEx").textContent = fmtEx2(st.sp_max, st.sp_min);

    var eps = (d.inversions[t] || []).slice().sort(function (a, b) {
      return a.date < b.date ? 1 : -1;
    }).slice(0, 8);
    $("nInv").textContent = (d.inversions[t] || []).length;
    var box = $("invlist");
    box.innerHTML = "";
    eps.forEach(function (e) {
      var row = document.createElement("div");
      row.className = "cross";
      row.innerHTML = "<span><b>" + e.date.slice(0, 7) + "</b> 至 " + e.end.slice(0, 7) +
        "</span><span>最深 " + fmtS(e.depth) + "</span>";
      row.title = "点击放大到该时段";
      row.onclick = function () { zoomTo(e.date); };
      box.appendChild(row);
    });
    if ((d.inversions[t] || []).length > 8) {
      var more = document.createElement("div");
      more.className = "foot";
      more.style.padding = "6px 8px";
      more.textContent = "仅显示最近 8 段，其余可通过缩放查看";
      box.appendChild(more);
    }
  }

  function renderFoot() {
    var m = state.data.meta || {};
    $("sub").textContent = "到期收益率(单位：%) ｜ 中国=中债 · 美国=美联储 ｜ 红圈：中美利差倒挂最深点 ｜ 数据截至 " +
      (m.dates ? m.dates[1] : "–");
    $("foot").innerHTML =
      "最后更新：" + (m.generated_at || "–") + "<br>" +
      "数据源：" + (m.source_cn || "") + " · " + (m.source_us || "") + "<br>" +
      "经" + (m.via || "") + " ｜ " + (m.n || "–") + " 个交易日<br>" +
      (m.note || "");
    if (STATIC) $("foot").innerHTML += "<br>静态部署：页面为构建时的数据快照";
  }

  function loadData() {
    return fetch(DATA_URL, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        state.data = d;
        renderStats();
        renderFoot();
        render();
        setStatus("数据就绪 · " + ((d.meta || {}).generated_at || ""), "");
      });
  }

  function init() {
    document.querySelectorAll("#tenor button").forEach(function (b) {
      b.onclick = function () {
        state.tenor = b.dataset.t;
        document.querySelectorAll("#tenor button").forEach(function (x) {
          x.classList.toggle("on", x === b);
        });
        renderStats();
        render();
      };
    });
    document.querySelectorAll("#range button").forEach(function (b) {
      b.onclick = function () { setRange(parseInt(b.dataset.y, 10)); };
    });
    window.addEventListener("resize", function () { if (state.chart) state.chart.resize(); });
    loadData().catch(function () { setStatus("加载失败", "err"); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
