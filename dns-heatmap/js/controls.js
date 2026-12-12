import { METRICS } from "./metrics.js";

export function initControls(state, onChange) {
  const metricSelect = document.getElementById("metric-select");
  metricSelect.innerHTML = Object.entries(METRICS)
    .map(([key, m]) => `<option value="${key}">${m.label}</option>`)
    .join("");
  metricSelect.value = state.metric;
  metricSelect.addEventListener("change", () => {
    state.metric = metricSelect.value;
    onChange();
  });

  document.querySelectorAll(".segmented").forEach((group) => {
    const key = group.dataset.key;
    const buttons = group.querySelectorAll("button");
    const sync = () =>
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === String(state[key]))));
    buttons.forEach((b) =>
      b.addEventListener("click", () => {
        state[key] = key === "res" ? Number(b.dataset.value) : b.dataset.value;
        sync();
        onChange();
      }),
    );
    sync();
  });
}
