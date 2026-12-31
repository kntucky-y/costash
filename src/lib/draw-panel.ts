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
  const connector = find<SVGSVGElement>("[data-connector]");
  const path = find<SVGPathElement>("[data-connector] path");

  const money = (value: number) => formatMoney(value, year.currency);
  const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dot = (number: number) => find<SVGCircleElement>(`[data-number="${number}"]`);

  let shownTotal = describeYear(year).saved;
  let busy = false;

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
    save.hidden = !view.shown || view.shown.saved;
    undo.hidden = !view.shown?.saved;
    draw.hidden = view.nextDay === null;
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

  draw.addEventListener("click", async () => {
    if (busy) return;
    const day = year.draws.length + 1;
    const used = new Set(year.draws.map((entry) => entry.number));
    const left = Array.from({ length: year.totalDays }, (_, index) => index + 1).filter(
      (number) => !used.has(number),
    );
    // shortcut: picks in the browser for the design preview, replace with the draw_number action.
    const number = left[Math.floor(Math.random() * left.length)];
    if (number === undefined) return;

    busy = true;
    placeConnector(undefined);
    amount.classList.remove("text-muted");
    if (!isStill()) {
      let lastSwap = -1;
      await play(FLICK_MS, (progress) => {
        // Swaps slow down as the draw settles.
        const swap = Math.floor((1 - (1 - progress) ** 2) * 14);
        if (swap === lastSwap) return;
        lastSwap = swap;
        amount.textContent = money(Math.ceil(Math.random() * year.totalDays));
      });
    }

    year.draws.push({ day, number, saved: false });
    render(true);
    const landed = dot(number);
    landed.dataset.state = "drawn";
    landed.dataset.landed = "";
    connector.dataset.drawing = "";
    connector.addEventListener("animationend", () => delete connector.dataset.drawing, {
      once: true,
    });
    find("[data-announce]").textContent = `Day ${day}: ${money(number)}`;
    save.focus();
    busy = false;
  });

  function setSaved(saved: boolean) {
    const last = year.draws.at(-1);
    if (busy || !last) return;
    last.saved = saved;
    dot(last.number).dataset.state = saved ? "saved" : "drawn";
    const view = render(true);
    countTo(view.saved);
    find("[data-announce]").textContent = `${money(view.saved)} saved. ${view.note}`;
    if (!saved) save.focus();
    else if (draw.hidden) undo.focus();
    else draw.focus();
  }

  save.addEventListener("click", () => setSaved(true));
  undo.addEventListener("click", () => setSaved(false));

  // Runs once at the start too, which draws the line for a number already on screen.
  let keepLast = false;
  new ResizeObserver(() => {
    if (!busy) placeConnector(describeYear(year, keepLast).shown?.number);
    keepLast = true;
  }).observe(panel);
}
