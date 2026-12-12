export function initSegmented(state, onChange) {
  document.querySelectorAll(".segmented[data-key]").forEach((group) => {
    const key = group.dataset.key;
    const buttons = group.querySelectorAll("button");
    const sync = () =>
      buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.value === String(state[key]))));
    buttons.forEach((b) =>
      b.addEventListener("click", () => {
        if (state[key] === b.dataset.value) return;
        state[key] = b.dataset.value;
        sync();
        onChange(key);
      }),
    );
    sync();
  });
}

