import { DATA_FILE, DAYS } from "./config.js";

export async function loadData() {
  const raw = await d3.json(DATA_FILE);
  const occ = raw.meta.day_occurrences;
  const totalDays = d3.sum(DAYS, (d) => occ[d] || 0);

  const resolutions = {};
  for (const [res, block] of Object.entries(raw.resolutions)) {
    resolutions[res] = {
      cells: new Map(block.cells.map((c) => [`${c.day}|${c.time_slot}`, c])),
      slots: new Map(block.slots.map((s) => [s.time_slot, s])),
    };
  }

  return {
    meta: raw.meta,
    occ,
    totalDays,
    days: new Map(raw.days.map((d) => [d.day, d])),
    resolutions,
  };
}
