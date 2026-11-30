/* global echarts */
(function () {
  "use strict";

  var STATIC = !!window.STATIC_MODE;
  var DATA_URL = STATIC ? "data.json" : "/api/data";

  var TENORS = ["2", "5", "10", "30"];
  var T_COLORS = { "2": "#e8590c", "5": "#7b2d8e", "10": "#c0392b", "30": "#1f6feb" };

  var state = {
    data: null,
    mode: "compare",      // compare(四利差同图) | single(单年期：中/美/利差)
    tenor: "10",          // 单年期模式使用
    years: 0,             // 0 = all
    chart: null,
  };

  var $ = function (id) { return document.getElementById(id); };

  function setStatus(text, kind) {
    $("statusText").textContent = text;
    var dot = $("dot");
    dot.className = "dot" + (kind ? " " + kind : "");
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
  function shortDate(d) {
    return d ? d.slice(0, 7) : "–";
  }

  function lastValid(arr) {
    for (var i = arr.length - 1; i >= 0; i--) {
      if (arr[i] != null) return i;
    }
    return -1;
  }

  function kvRow(box, label, value, cls) {
    var r = document.createElement("div");
    r.className = "kv";
    r.innerHTML = '<span class="k">' + label + '</span><span class="v ' + (cls || "") + '">' + value + "</span>";
    box.appendChild(r);
  }

  function topDeepest(eps, n) {
    return eps.slice().sort(function (a, b) { return a.depth - b.depth; }).slice(0, n);
  }

  function markSeries(eps, showLabel) {
    var d = state.data;
    return {
      symbol: "circle", symbolSize: 15,
      itemStyle: { color: "rgba(255,255,255,0)", borderColor: "#e03131", borderWidth: 2 },
      label: showLabel ? {
        show: true, position: "top", distance: 4,
        formatter: function (p) { return p.value; },
        color: "#c92a2a", fontSize: 10, fontWeight: 600,
      } : { show: false },
      data: eps.map(function (e) {
        return { coord: [d.dates.indexOf(e.date), e.depth], value: e.date.slice(0, 7) };
      }),
    };
  }

  function buildOption() {
    var d = state.data;
    var series = [];

    if (state.mode === "compare") {
      TENORS.forEach(function (t, idx) {
        var eps = topDeepest((d.inversions && d.inversions[t]) || [], 5);
        series.push({
          name: "利差·" + t + "年",
          type: "line", data: d["spread" + t], showSymbol: false, sampling: "lttb",
          lineStyle: { width: t === "10" ? 1.8 : 1.3, color: T_COLORS[t] },
          itemStyle: { color: T_COLORS[t] }, emphasis: { disabled: true },
          markPoint: markSeries(eps, t === "10"),
        });
        if (idx === 0) {
          series[0].markLine = {
            silent: true, symbol: "none",
            lineStyle: { color: "#9aa0a6", type: "dashed", width: 1 },
            label: { show: false },
            data: [{ yAxis: 0 }],
          };
        }
      });
    } else {
      var t = state.tenor, tLabel = t + "年";
      var cn = d["cn" + t], us = d["us" + t], sp = d["spread" + t];
      var eps = topDeepest((d.inversions && d.inversions[t]) || [], 8);
      series.push({
        name: "中国" + tLabel + "国债",
        type: "line", data: cn, showSymbol: false, sampling: "lttb",
        lineStyle: { width: 1.6, color: "#c0392b" },
        itemStyle: { color: "#c0392b" }, emphasis: { disabled: true },
      });
      series.push({
        name: "美国" + tLabel + "国债",
        type: "line", data: us, showSymbol: false, sampling: "lttb",
        lineStyle: { width: 1.6, color: "#1f6feb" },
        itemStyle: { color: "#1f6feb" }, emphasis: { disabled: true },
      });
      series.push({
        name: "中美利差（中国−美国）",
        type: "line", data: sp, showSymbol: false, sampling: "lttb",
        lineStyle: { width: 1.2, color: "#7b2d8e", type: "dashed" },
        itemStyle: { color: "#7b2d8e" }, emphasis: { disabled: true },
        markPoint: markSeries(eps, true),
        markLine: {
          silent: true, symbol: "none",
          lineStyle: { color: "#9aa0a6", type: "dashed", width: 1 },
          label: { show: false },
          data: [{ yAxis: 0 }],
        },
      });
    }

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
          if (state.mode === "compare") {
            TENORS.forEach(function (t) {
              var v = d["spread" + t][i];
              if (v != null) {
                h += '<div style="color:' + T_COLORS[t] + '">● 利差·' + t + "年 &nbsp;" + fmtS(v) + "</div>";
              }
            });
          } else {
            var t = state.tenor, tLabel = t + "年";
            if (d["cn" + t][i] != null) h += '<div style="color:#c0392b">● 中国' + tLabel + " &nbsp;" + d["cn" + t][i].toFixed(2) + "%</div>";
            if (d["us" + t][i] != null) h += '<div style="color:#1f6feb">● 美国' + tLabel + " &nbsp;" + d["us" + t][i].toFixed(2) + "%</div>";
            if (d["spread" + t][i] != null) h += '<div style="color:#7b2d8e">● 中美利差 &nbsp;' + fmtS(d["spread" + t][i]) + "</div>";
            var sl = [];
            if (d.cn102 && d.cn102[i] != null) sl.push("中国10-2 " + fmtS(d.cn102[i]));
            if (d.us102 && d.us102[i] != null) sl.push("美国10-2 " + fmtS(d.us102[i]));
            if (sl.length) h += '<div style="color:#999;margin-top:4px">' + sl.join("&nbsp;｜&nbsp;") + "</div>";
          }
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
      series: series,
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

  function renderLatest() {
    var d = state.data, m = d.meta;
    var box = $("latestBox");
    box.innerHTML = "";
    if (state.mode === "compare") {
      $("latestTitle").textContent = "最新（中美利差）";
      kvRow(box, "日期（中/美）", (m.cn_last["2"].d || "–") + " / " + (m.us_last["2"].d || "–"));
      TENORS.forEach(function (t) {
        var i = lastValid(d["spread" + t]);
        kvRow(box, "利差·" + t + "年", i >= 0 ? fmtS(d["spread" + t][i]) : "–", "c" + t);
      });
    } else {
      var t = state.tenor, tLabel = t + "年";
      $("latestTitle").textContent = "最新（" + tLabel + "）";
      var cnL = m.cn_last[t], usL = m.us_last[t];
      var i = lastValid(d["spread" + t]);
      kvRow(box, "日期（中/美）", (cnL && cnL.d ? cnL.d : "–") + " / " + (usL && usL.d ? usL.d : "–"));
      kvRow(box, "中国国债", cnL && cnL.v != null ? cnL.v.toFixed(2) + "%" : "–", "cn");
      kvRow(box, "美国国债", usL && usL.v != null ? usL.v.toFixed(2) + "%" : "–", "us");
      kvRow(box, "中美利差", i >= 0 ? fmtS(d["spread" + t][i]) : "–", "sp");
      kvRow(box, "期限利差 10-2", "中 " + fmtS(m.cn10_2_last && m.cn10_2_last.v) + " ｜ 美 " + fmtS(m.us10_2_last && m.us10_2_last.v));
    }
  }

  function renderExtremes() {
    var d = state.data;
    var box = $("exBox");
    box.innerHTML = "";
    if (state.mode === "compare") {
      $("exTitle").textContent = "历史极值（各年期利差）";
      TENORS.forEach(function (t) {
        var st = d.stats[t];
        kvRow(box, "利差·" + t + "年", fmtEx2(st.sp_max, st.sp_min), "c" + t);
      });
    } else {
      var t = state.tenor;
      $("exTitle").textContent = "历史极值（" + t + "年）";
      var st = d.stats[t];
      kvRow(box, "中国最高/最低", fmtEx2(st.cn_max, st.cn_min), "cn");
      kvRow(box, "美国最高/最低", fmtEx2(st.us_max, st.us_min), "us");
      kvRow(box, "利差最高/最低", fmtEx2(st.sp_max, st.sp_min), "sp");
    }
  }

  function renderInversions() {
    var d = state.data;
    var list = [];
    if (state.mode === "compare") {
      TENORS.forEach(function (t) {
        (d.inversions[t] || []).forEach(function (e) {
          list.push({ t: t, e: e });
        });
      });
    } else {
      (d.inversions[state.tenor] || []).forEach(function (e) {
        list.push({ t: state.tenor, e: e });
      });
    }
    $("nInv").textContent = list.length;
    var box = $("invlist");
    box.innerHTML = "";
    list.sort(function (a, b) { return a.e.date < b.e.date ? 1 : -1; })
      .slice(0, 8).forEach(function (it) {
        var row = document.createElement("div");
        row.className = "cross";
        row.innerHTML = "<span><b>" + (state.mode === "compare" ? it.t + "年 " : "") +
          it.e.date.slice(0, 7) + "</b> 至 " + it.e.end.slice(0, 7) +
          "</span><span>最深 " + fmtS(it.e.depth) + "</span>";
        row.title = "点击放大到该时段";
        row.onclick = function () { zoomTo(it.e.date); };
        box.appendChild(row);
      });
    if (list.length > 8) {
      var more = document.createElement("div");
      more.className = "foot";
      more.style.padding = "6px 8px";
      more.textContent = "仅显示最近 8 段，其余可通过缩放查看";
      box.appendChild(more);
    }
  }

  function renderStats() {
    renderLatest();
    renderExtremes();
    renderInversions();
  }

  function renderSub() {
    var m = state.data.meta || {};
    var to = m.dates ? m.dates[1] : "–";
    $("sub").textContent = state.mode === "compare"
      ? "中美利差（中国−美国，负数=倒挂）2/5/10/30年对比 ｜ 红圈：各年期倒挂最深点 ｜ 数据截至 " + to
      : "到期收益率(单位：%) ｜ 中国=中债 · 美国=美联储 ｜ 红圈：中美利差倒挂最深点 ｜ 数据截至 " + to;
  }

  function renderFoot() {
    var m = state.data.meta || {};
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
        renderSub();
        renderFoot();
        render();
        setStatus("数据就绪 · " + ((d.meta || {}).generated_at || ""), "");
      });
  }

  function init() {
    $("mode").onclick = function () {
      state.mode = state.mode === "compare" ? "single" : "compare";
      $("mode").textContent = "模式：" + (state.mode === "compare" ? "利差对比" : "单年期");
      $("tenor").classList.toggle("dim", state.mode === "compare");
      renderStats();
      renderSub();
      render();
    };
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
