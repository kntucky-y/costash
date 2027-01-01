import { actions, isActionError } from "astro:actions";
import { connect } from "./connector";
import { formatMoney } from "./money";
import { describeYear, type Year } from "./year";

const FLICK_MS = 700;
const COUNT_MS = 600;

/** Runs the Today screen: drawing, saving, undoing and the line to the coin. */
export function startPanel(panel: HTMLElement) {
  const year: Year = JSON.parse(panel.dataset.year ?? "");
  const find = <T extends Element = HTMLElement>(selector: string) => {
    const element = panel.querySelector<T>(selector);
    if (!element) throw new Error(`Missing ${selector}`);
    return element;
  };
  const amount = find("[data-amount]");
  const total = find("[data-total]");
  const save = find<HTMLButtonElement>("[data-save]");
  const draw = find<HTMLButtonElement>("[data-draw]");
  const undo = find<HTMLButtonElement>("[data-undo]");
  const error = find("[data-error]");
  const connector = find<SVGSVGElement>("[data-connector]");
  const path = find<SVGPathElement>("[data-connector] path");

  const money = (value: number) => formatMoney(value, year.currency);
  const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dot = (number: number) => find<SVGCircleElement>(`[data-number="${number}"]`);

  let shownTotal = describeYear(year).saved;
  let busy = false;
  const coin = describeYear(year).range;
  let connected = describeYear(year).shown?.number;
  /** What was on screen before a draw, to put back if it fails. */
  let before: { text: string; connected: number | undefined } | null = null;

  /** Calls `step` with progress from 0 to 1 on every frame until the time is up. */
  function play(duration: number, step: (progress: number) => void) {
    return new Promise<void>((resolve) => {
      const start = performance.now();
      const frame = (now: number) => {
        const progress = Math.min(1, Math.max(0, (now - start) / duration));
        step(progress);
        if (progress < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  function placeConnector(number: number | undefined) {
    connected = number;
    if (number === undefined) {
      path.removeAttribute("d");
      return;
    }
    const frame = panel.getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(amount);
    const from = text.getBoundingClientRect();
    const to = dot(number).getBoundingClientRect();
    const line = connect(
      { x: from.right - frame.left + 16, y: from.top + from.height / 2 - frame.top },
      { x: to.left + to.width / 2 - frame.left, y: to.top + to.height / 2 - frame.top },
    );
    path.setAttribute("d", line);
  }

  function render(keepLast: boolean) {
    const view = describeYear(year, keepLast);
    find("[data-heading]").textContent = view.heading;
    find("[data-note]").textContent = view.note;
    find("[data-left-over]").textContent = view.leftOver;
    amount.classList.remove("text-muted");
    if (view.shown) amount.textContent = money(view.shown.number);
    save.hidden = !view.shown || !!view.shown.savedAt;
    undo.hidden = !view.shown?.savedAt;
    draw.hidden = view.nextDay === null;
    find("[data-finished]").hidden = !view.finished;
    find("[data-recent]").hidden = view.recent.length === 0;
    for (const [index, row] of panel.querySelectorAll<HTMLElement>("[data-recent-row]").entries()) {
      const entry = view.recent[index];
      row.hidden = !entry;
      const [date, value] = row.children;
      if (date) date.textContent = entry?.date ?? "";
      if (value) value.textContent = entry?.amount ?? "";
    }
    draw.textContent = view.drawLabel;
    draw.classList.toggle("button-quiet", !save.hidden);
    placeConnector(view.shown?.number);
    return view;
  }

  function countTo(target: number) {
    const start = shownTotal;
    shownTotal = target;
    if (isStill()) {
      total.textContent = money(target);
      return;
    }
    play(COUNT_MS, (progress) => {
      if (shownTotal !== target) return; // A newer count has taken over.
      total.textContent = money(Math.round(start + (target - start) * (1 - (1 - progress) ** 3)));
    });
  }

  function flick() {
    if (isStill()) return;
    let lastSwap = -1;
    return play(FLICK_MS, (progress) => {
      // Swaps slow down as the draw settles.
      const swap = Math.floor((1 - (1 - progress) ** 2) * 14);
      if (swap === lastSwap) return;
      lastSwap = swap;
      amount.textContent = money(Math.ceil(Math.random() * (coin?.size ?? year.totalDays)));
    });
  }

  /** Runs one request at a time, with its button marked busy and any problem explained. */
  async function run(button: HTMLButtonElement, task: () => Promise<void>) {
    if (busy) return;
    busy = true;
    error.hidden = true;
    button.setAttribute("aria-busy", "true");
    try {
      await task();
    } catch (problem) {
      // Another tab or device got ahead, or the device was locked. The server knows the right state.
      if (
        isActionError(problem) &&
        ["CONFLICT", "NOT_FOUND", "UNAUTHORIZED"].includes(problem.code)
      ) {
        location.reload();
        return;
      }
      if (before) {
        amount.textContent = before.text;
        placeConnector(before.connected);
      }
      error.textContent = "That didn't go through. Check your connection and try again.";
      error.hidden = false;
    } finally {
      button.removeAttribute("aria-busy");
      busy = false;
      before = null;
    }
  }

  draw.addEventListener("click", () =>
    run(draw, async () => {
      const day = year.draws.length + 1;
      before = { text: amount.textContent, connected };
      placeConnector(undefined);
      amount.classList.remove("text-muted");
      const flicking = flick();
      const number = await actions.drawNumber
        .orThrow({ yearId: year.id, day })
        // Even a failed draw waits, so late flicks can't overwrite what's put back.
        .finally(() => flicking);

      year.draws.push({ day, number, savedAt: null });
      // The first number of the next range belongs on a new coin, which the server draws.
      if (describeYear(year).range?.firstDay !== coin?.firstDay) {
        location.reload();
        return;
      }
      render(true);
      const landed = dot(number);
      landed.dataset.state = "drawn";
      landed.dataset.landed = "";
      connector.dataset.drawing = "";
      connector.addEventListener("animationend", () => delete connector.dataset.drawing, {
        once: true,
      });
      find("[data-announce]").textContent =
        `Day ${day}: ${money(number)}. ${describeYear(year).note}`;
      save.focus();
    }),
  );

  const setSaved = (button: HTMLButtonElement, saved: boolean) =>
    run(button, async () => {
      const last = year.draws.at(-1);
      if (!last) return;
      await actions.setSaved.orThrow({ yearId: year.id, day: last.day, saved });
      last.savedAt = saved ? new Date().toISOString() : null;
      dot(last.number).dataset.state = saved ? "saved" : "drawn";
      const view = render(true);
      countTo(view.saved);
      find("[data-announce]").textContent = `${money(view.saved)} saved. ${view.note}`;
      if (!saved) save.focus();
      else if (draw.hidden) undo.focus();
      else draw.focus();
    });

  save.addEventListener("click", () => setSaved(save, true));
  undo.addEventListener("click", () => setSaved(undo, false));

  // Coming back to the page shows a new day, and what the other person did meanwhile.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !busy) location.reload();
  });

  // Runs once at the start too, which draws the line for a number already on screen.
  new ResizeObserver(() => {
    if (!busy) placeConnector(connected);
  }).observe(panel);
}
