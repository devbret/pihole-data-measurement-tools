import { renderBarList, renderColumns, renderKpis } from "./charts.js";
import { ALL_CLIENTS } from "./config.js";
import { els } from "./dom.js";
import { esc, fmtCompact, fmtDay, fmtDayLong, fmtDuration, fmtHour, fmtInt, fmtNum, fmtPct } from "./format.js";
import { selectDomain } from "./selection.js";
import {
  boundaryDomains,
  clientBreakdown,
  durationBuckets,
  hourOfDay,
  peakOf,
  sessionsForClient,
  sessionsPerDay,
  summarizeSessions,
  topDomainAppearances,
  topTransitions,
  weekdayCounts,
} from "./stats.js";

let renderedKey = null;

export function invalidateOverview() {
  renderedKey = null;
}

export function renderOverview(ctx, onClientChange) {
  if (els.overview.hidden || !els.overview.clientWidth) return;
  const client = els.clientSelect.value;
  if (renderedKey === client) return;
  renderedKey = client;

  const scopeLabel = client === ALL_CLIENTS ? "All clients" : client;
  els.ovScope.textContent = scopeLabel;

  const list = sessionsForClient(ctx.sessions, client);
  const sum = summarizeSessions(list);

  if (!sum) {
    renderKpis(els.ovKpis, [{ label: "Sessions", value: "0", wide: true }]);
    [els.ovDaily, els.ovHours, els.ovWeekdays, els.ovDurations].forEach((el) => renderColumns(el, []));
    [els.ovDailyCaption, els.ovHoursCaption, els.ovWeekdaysCaption, els.ovDurationsCaption].forEach(
      (el) => (el.textContent = "")
    );
    renderBarList(els.ovTopDomains, []);
    renderBarList(els.ovTopTransitions, []);
    renderBarList(els.ovEntry, []);
    renderBarList(els.ovExit, []);
  } else {
    const daily = sessionsPerDay(list);
    const hours = hourOfDay(list);
    const weekdays = weekdayCounts(list);
    const durations = durationBuckets(list);
    const busiestDay = peakOf(daily);
    const peakHour = peakOf(hours);
    const peakWeekday = peakOf(weekdays);
    const activeDays = daily.filter((d) => d.value > 0).length;

    renderKpis(els.ovKpis, [
      { label: "Sessions", value: fmtInt(sum.count), sub: `${fmtNum(sum.count / Math.max(1, activeDays))} per active day` },
      { label: "Queries in sessions", value: fmtCompact(sum.queries), sub: `${fmtInt(sum.queriesPerSession)} per session`, title: fmtInt(sum.queries) },
      { label: "Median duration", value: fmtDuration(sum.medianDuration), sub: `mean ${fmtDuration(sum.meanDuration)}` },
      { label: "Median steps", value: fmtInt(sum.medianSteps), sub: `mean ${fmtNum(sum.meanSteps)} distinct hops` },
      { label: "Unique domains", value: fmtInt(sum.uniqueDomains), sub: `${fmtInt(sum.clients)} client${sum.clients === 1 ? "" : "s"}` },
      { label: "Time in sessions", value: fmtDuration(sum.totalDuration), sub: `${activeDays} of ${daily.length} days active` },
      {
        label: "Longest session",
        value: fmtDuration(sum.longest.duration_sec),
        sub: `${sum.longest.client} · ${fmtDay(sum.longest._start)}`,
      },
      {
        label: "Most steps",
        value: fmtInt(sum.deepest.domains.length),
        sub: `${sum.deepest.client} · ${fmtDay(sum.deepest._start)}`,
      },
    ]);

    renderColumns(els.ovDaily, daily, {
      height: 80,
      tickEvery: Math.max(1, Math.ceil(daily.length / 6)),
      highlight: (d) => d.key === busiestDay.key,
      titleFormat: (d) => `${fmtDayLong(d.date)}: ${d.value} session${d.value === 1 ? "" : "s"}`,
    });
    els.ovDailyCaption.innerHTML = `Busiest: <b>${fmtDayLong(busiestDay.date)}</b> with <b>${busiestDay.value}</b> sessions`;

    renderColumns(els.ovHours, hours, {
      tickEvery: 6,
      tickFormat: (d) => `${d.hour}h`,
      highlight: (d) => d.key === peakHour.key,
      titleFormat: (d) => `${fmtHour(d.hour)}: ${d.value} sessions started`,
    });
    els.ovHoursCaption.innerHTML = `Peak at <b>${fmtHour(peakHour.hour)}</b> (${fmtPct(peakHour.value / sum.count, 0)})`;

    renderColumns(els.ovWeekdays, weekdays, {
      tickFormat: (d) => d.label[0],
      highlight: (d) => d.key === peakWeekday.key,
    });
    els.ovWeekdaysCaption.innerHTML = `Most on <b>${peakWeekday.label}</b> (${fmtPct(peakWeekday.value / sum.count, 0)})`;

    renderColumns(els.ovDurations, durations, {
      height: 76,
      color: "#34d399",
      accent: "#fbbf24",
      highlight: (d) => d.key === peakOf(durations).key,
      titleFormat: (d) => `${d.label}: ${d.value} sessions (${fmtPct(d.value / sum.count)})`,
    });
    const under5 = list.filter((s) => (s.duration_sec || 0) < 300).length;
    const over1h = list.filter((s) => (s.duration_sec || 0) >= 3600).length;
    els.ovDurationsCaption.innerHTML = `<b>${fmtPct(under5 / sum.count, 0)}</b> under 5 minutes · <b>${fmtPct(
      over1h / sum.count,
      0
    )}</b> over an hour`;

    renderBarList(
      els.ovTopDomains,
      topDomainAppearances(list, 10).map((d) => ({
        key: d.domain,
        label: d.domain,
        value: d.value,
        display: fmtInt(d.value),
        sub: fmtPct(d.coverage, 0),
        title: `${d.domain}\n${d.value} steps across ${d.sessions} sessions (${fmtPct(d.coverage)} of sessions)`,
      })),
      { onClick: (dom) => selectDomain(ctx, dom) }
    );

    renderBarList(
      els.ovTopTransitions,
      topTransitions(ctx, client, 8).map((r) => {
        const a = ctx.nodeIndex.byId.get(r.s)?.domain ?? r.s;
        const b = ctx.nodeIndex.byId.get(r.t)?.domain ?? r.t;
        return {
          key: a,
          label: `${a} → ${b}`,
          html: `<span>${esc(a)}</span><span class="arrow">→</span><span>${esc(b)}</span>`,
          value: r.value,
          display: fmtInt(r.value),
          sub: fmtPct(r.p, 0),
          color: "linear-gradient(90deg, #a78bfa, #7dd3fc)",
          title: `${a} → ${b}\n${r.value} times · ${fmtPct(r.p)} of transitions leaving ${a}`,
        };
      }),
      { onClick: (dom) => selectDomain(ctx, dom), emptyText: "No transitions for this client." }
    );

    const boundaryItems = (rows, color) =>
      rows.map((d) => ({
        key: d.domain,
        label: d.domain,
        value: d.value,
        display: fmtPct(d.share, 0),
        color,
        title: `${d.domain}\n${d.value} sessions (${fmtPct(d.share)})`,
      }));
    renderBarList(els.ovEntry, boundaryItems(boundaryDomains(list, "entry"), "#34d399"), {
      onClick: (dom) => selectDomain(ctx, dom),
    });
    renderBarList(els.ovExit, boundaryItems(boundaryDomains(list, "exit"), "#fb7185"), {
      onClick: (dom) => selectDomain(ctx, dom),
    });
  }

  const totalSessions = ctx.sessions.length;
  renderBarList(
    els.ovClients,
    clientBreakdown(ctx.sessions).map((c) => ({
      key: c.client,
      label: c.client,
      value: c.sessions,
      display: `${fmtInt(c.sessions)}`,
      sub: `${fmtPct(c.sessions / totalSessions, 0)} · ${fmtCompact(c.queries)} q`,
      title: `${c.client}\n${c.sessions} sessions · ${fmtInt(c.queries)} queries · ${fmtDuration(c.duration)} total`,
      dim: client !== ALL_CLIENTS && c.client !== client,
    })),
    {
      activeKey: client === ALL_CLIENTS ? null : client,
      onClick: (key) => onClientChange(key === client ? ALL_CLIENTS : key),
    }
  );
}

