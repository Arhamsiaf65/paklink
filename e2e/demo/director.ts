import fs from "node:fs";
import path from "node:path";
import type { Browser, BrowserContext, Locator, Page } from "@playwright/test";
import { NARRATION, type NarrationId } from "./narration";

export const VIDEO_SIZE = { width: 1280, height: 720 } as const;

// Silence between one line ending and the next starting, so the voice-over can breathe.
const LINE_GAP_MS = 450;

interface OverlayState {
  chapter: string;
  caption: string;
}

/** A stretch of one page's recording that appears in the final cut. */
export interface Shot {
  page: string;
  /** Milliseconds from the start of that page's recording. */
  startMs: number;
  endMs: number;
  videoPath?: string;
}

export interface Cue {
  id: NarrationId;
  text: string;
  shot: number;
  /** Milliseconds from the start of the shot. */
  offsetMs: number;
  durationMs: number;
}

export interface Timeline {
  size: typeof VIDEO_SIZE;
  shots: Shot[];
  cues: Cue[];
}

interface Camera {
  name: string;
  context: BrowserContext;
  page: Page;
  recordingStartedAt: number;
}

/**
 * Runs in every document of every recorded page: draws the caption bar, the chapter chip and
 * a visible cursor (Playwright's videos show none), and redraws them after each navigation.
 */
function installOverlay() {
  type State = { chapter: string; caption: string };
  const win = window as unknown as {
    __demoState?: () => Promise<State>;
    __demoRender?: (state: State) => void;
  };

  const root = document.createElement("div");
  root.id = "__demo_overlay";
  root.innerHTML = `
    <style>
      #__demo_overlay { position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;
        font-family: Inter, "Segoe UI", system-ui, sans-serif; }
      #__demo_chapter { position: absolute; top: 18px; left: 18px; padding: 7px 14px; border-radius: 999px;
        background: #0A8379; color: #fff; font-size: 14px; font-weight: 700; letter-spacing: .02em;
        box-shadow: 0 6px 18px rgba(13,27,48,.25); }
      #__demo_caption { position: absolute; left: 50%; bottom: 34px; transform: translateX(-50%);
        max-width: 1040px; width: max-content; padding: 14px 24px; border-radius: 14px;
        background: rgba(13,27,48,.9); color: #EAF2F7; font-size: 22px; line-height: 1.4; font-weight: 500;
        text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,.35); }
      #__demo_caption:empty, #__demo_chapter:empty { display: none; }
      #__demo_cursor { position: absolute; width: 20px; height: 20px; margin: -10px 0 0 -10px; border-radius: 50%;
        background: rgba(63,208,191,.9); border: 2px solid #fff; box-shadow: 0 2px 8px rgba(0,0,0,.4);
        transform: translate(-100px, -100px); transition: transform 40ms linear; }
      .__demo_ripple { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%;
        border: 3px solid #3FD0BF; animation: __demo_ripple .5s ease-out forwards; }
      @keyframes __demo_ripple { from { opacity: 1; transform: scale(.4); } to { opacity: 0; transform: scale(1.4); } }
      nextjs-portal { display: none !important; }
      /* React Query's dev-only devtools button (a palm-tree badge) sits bottom-right on every page; keep it out of the film. */
      .tsqd-parent-container, .tsqd-open-btn-container { display: none !important; }
    </style>
    <div id="__demo_chapter"></div>
    <div id="__demo_caption"></div>
    <div id="__demo_cursor"></div>`;

  const cursor = () => root.querySelector<HTMLElement>("#__demo_cursor")!;
  win.__demoRender = ({ chapter, caption }) => {
    root.querySelector("#__demo_chapter")!.textContent = chapter;
    root.querySelector("#__demo_caption")!.textContent = caption;
  };

  // Frameworks may replace <body> children while hydrating, so keep the overlay attached.
  const attach = () => {
    if (!root.isConnected && document.body) document.body.appendChild(root);
  };
  setInterval(attach, 250);
  document.addEventListener("DOMContentLoaded", async () => {
    attach();
    if (win.__demoState) win.__demoRender?.(await win.__demoState());
  });

  window.addEventListener("mousemove", (event) => {
    cursor().style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
  }, true);
  window.addEventListener("mousedown", (event) => {
    const ripple = document.createElement("div");
    ripple.className = "__demo_ripple";
    ripple.style.left = `${event.clientX}px`;
    ripple.style.top = `${event.clientY}px`;
    root.appendChild(ripple);
    setTimeout(() => ripple.remove(), 600);
  }, true);
}

/**
 * Records several browser pages and edits them into one story: `cut` switches which page is
 * on screen, `say` shows a caption and holds the shot for as long as its narration lasts.
 */
export class Director {
  private readonly cameras = new Map<Page, Camera>();
  private readonly shots: (Shot & { camera: Camera })[] = [];
  private readonly cues: Cue[] = [];
  private readonly state: OverlayState = { chapter: "", caption: "" };
  private current: Camera | null = null;

  constructor(
    private readonly browser: Browser,
    private readonly outputDir: string,
    private readonly durationsMs: Record<NarrationId, number>,
    /** What each line actually says; the recorder may rewrite lines (e.g. with measured scores). */
    private readonly texts: Record<NarrationId, string> = NARRATION,
  ) {}

  async camera(name: string, baseURL?: string): Promise<Page> {
    const context = await this.browser.newContext({
      baseURL,
      viewport: VIDEO_SIZE,
      recordVideo: { dir: path.join(this.outputDir, "raw"), size: VIDEO_SIZE },
    });
    await context.exposeBinding("__demoState", () => this.state);
    await context.addInitScript(installOverlay);
    const page = await context.newPage();
    this.cameras.set(page, { name, context, page, recordingStartedAt: Date.now() });
    return page;
  }

  /** Puts `page` on screen from now on. */
  async cut(page: Page) {
    const camera = this.cameras.get(page);
    if (!camera) throw new Error("cut() needs a page created by camera()");
    this.endShot();
    this.current = camera;
    this.shots.push({ camera, page: camera.name, startMs: Date.now() - camera.recordingStartedAt, endMs: 0 });
    await this.render();
  }

  async chapter(title: string) {
    this.state.chapter = title;
    this.state.caption = "";
    await this.render();
  }

  /** Shows the line, runs `action` while it is spoken, then waits for the line to finish. */
  async say(id: NarrationId, action?: () => Promise<void>) {
    const camera = this.requireCurrent();
    const durationMs = this.durationsMs[id];
    if (!durationMs) throw new Error(`No narration audio for "${id}". Run "npm run demo:video".`);

    this.state.caption = this.texts[id];
    await this.render();
    const startedAt = Date.now();
    const shot = this.shots.length - 1;
    this.cues.push({
      id,
      text: this.texts[id],
      shot,
      offsetMs: startedAt - camera.recordingStartedAt - this.shots[shot].startMs,
      durationMs,
    });

    if (action) await action();
    // An action may have cut to another page; hold on whichever page is now on screen.
    const remaining = durationMs + LINE_GAP_MS - (Date.now() - startedAt);
    if (remaining > 0) await this.requireCurrent().page.waitForTimeout(remaining);
  }

  /** Moves the visible cursor to the element before clicking it, like a person would. */
  async click(locator: Locator) {
    await this.pointAt(locator);
    await locator.click();
  }

  /** Like `click`, but dispatches the click itself: for a floating button the page keeps re-laying-out around. */
  async clickDirect(locator: Locator) {
    await this.pointAt(locator);
    await locator.evaluate((element) => (element as HTMLElement).click());
  }

  async type(locator: Locator, text: string) {
    await this.click(locator);
    await locator.pressSequentially(text, { delay: 40 });
  }

  async pointAt(locator: Locator) {
    await locator.waitFor({ state: "visible", timeout: 15_000 });
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    if (!box) return;
    await locator.page().mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
    await locator.page().waitForTimeout(180);
  }

  /**
   * Scrolls with an ease-in-out curve. The distance is driven by elapsed time (not a fixed step
   * count) so slow wheel round-trips cannot make it stutter, and each wheel tick is a small delta.
   */
  async scroll(page: Page, distance: number, durationMs = 2_000) {
    const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    await page.mouse.move(VIDEO_SIZE.width / 2, VIDEO_SIZE.height / 2);
    const startedAt = Date.now();
    let sent = 0;
    for (;;) {
      const progress = Math.min(1, (Date.now() - startedAt) / durationMs);
      const target = Math.round(distance * easeInOut(progress));
      if (target !== sent) {
        await page.mouse.wheel(0, target - sent);
        sent = target;
      }
      if (progress >= 1) return;
      await page.waitForTimeout(8);
    }
  }

  /** Closes every page (which finalises the videos) and writes the edit decision list. */
  async wrap(): Promise<Timeline> {
    this.endShot();
    for (const camera of this.cameras.values()) await camera.context.close();

    const shots: Shot[] = [];
    for (const { camera, ...shot } of this.shots) {
      shots.push({ ...shot, videoPath: await camera.page.video()?.path() });
    }
    const timeline: Timeline = { size: VIDEO_SIZE, shots, cues: this.cues };
    fs.writeFileSync(path.join(this.outputDir, "timeline.json"), JSON.stringify(timeline, null, 2));
    return timeline;
  }

  private endShot() {
    const last = this.shots.at(-1);
    if (last && last.endMs === 0) last.endMs = Date.now() - last.camera.recordingStartedAt;
  }

  private requireCurrent(): Camera {
    if (!this.current) throw new Error("Call cut() before narrating");
    return this.current;
  }

  private async render() {
    if (!this.current) return;
    await this.current.page
      .evaluate((state) => (window as unknown as { __demoRender?: (s: OverlayState) => void }).__demoRender?.(state), this.state)
      .catch(() => undefined); // mid-navigation; the new document draws it on DOMContentLoaded
  }
}
