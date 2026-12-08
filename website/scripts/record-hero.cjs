// cspell:words gifsicle palettegen lavfi paletteuse Consolas Menlo
/**
 * Records the README's hero animation (docs/media/hero.gif): the logo, a few
 * typed lines on why to use the map, a demo of the regions example, the code
 * behind it, and the logo again with how to install it.
 *
 * Needs Playwright (set PLAYWRIGHT to its path if it is not installed here),
 * ffmpeg and gifsicle, and the site running at http://localhost:3124:
 *
 *   yarn workspace website start --port 3124 --no-open
 *   node website/scripts/record-hero.cjs /tmp/hero/raw
 *   node website/scripts/record-hero.cjs --resample /tmp/hero/raw /tmp/hero/seq
 *   ffmpeg -framerate 15 -i /tmp/hero/seq/s%05d.png \
 *     -vf "palettegen=max_colors=64:stats_mode=full" /tmp/hero/pal.png
 *   ffmpeg -framerate 15 -i /tmp/hero/seq/s%05d.png -i /tmp/hero/pal.png \
 *     -lavfi "paletteuse=dither=none" /tmp/hero/raw.gif
 *   gifsicle -O3 /tmp/hero/raw.gif -o docs/media/hero.gif
 *
 * The page is captured with the DevTools screencast (every painted frame,
 * with its time), then resampled to 15 frames per second.
 */
/* eslint-disable */
if (process.argv[2] === "--resample") {
  const fs = require("fs"),
    path = require("path");
  const [, , , IN, OUT, FPS = "15"] = process.argv;
  const t = JSON.parse(fs.readFileSync(path.join(IN, "times.json")));
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT);
  let j = 0,
    n = 0;
  for (let x = t[0]; x <= t[t.length - 1]; x += 1 / +FPS) {
    while (j + 1 < t.length && t[j + 1] <= x) j++;
    fs.copyFileSync(
      path.join(IN, `f${String(j).padStart(5, "0")}.png`),
      path.join(OUT, `s${String(n++).padStart(5, "0")}.png`),
    );
  }
  // Hold the last frame 4 s longer before the GIF loops to the start.
  const last = path.join(OUT, `s${String(n - 1).padStart(5, "0")}.png`);
  for (let k = 0; k < 4 * +FPS; k++)
    fs.copyFileSync(
      last,
      path.join(OUT, `s${String(n++).padStart(5, "0")}.png`),
    );
  console.log("frames", n);
  return;
}
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const fs = require("fs");
const path = require("path");

const OUT = process.argv[2];
const W = 800;
const H = 450;
const BAR = 50; // label bar above the map in the demo
const BG = "#0B0A12"; // the logo's background
const WHITE = "#F8F7FF";
const PURPLE = "#B9A1FF";
const LOGO = fs.readFileSync(
  path.join(__dirname, "../../docs/media/logo.svg"),
  "utf8",
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Typed lines: segments of [text, colour].
const lines = [
  [
    ["A world map for ", WHITE],
    ["React", PURPLE],
    [".", WHITE],
  ],
  [
    ["Open source. ", WHITE],
    ["Free", PURPLE],
    [". No limits.", WHITE],
  ],
  [
    ["Equal Earth", PURPLE],
    [". Open map data.", WHITE],
  ],
  [
    ["Under ", WHITE],
    ["90 kB", PURPLE],
    [" gzipped. Self-contained.", WHITE],
  ],
  [
    ["States and provinces", PURPLE],
    [", as you zoom.", WHITE],
  ],
];

// The demo's code, as [text, colour] tokens.
const K = "#C792EA"; // keyword
const S = "#C3E88D"; // string
const T = "#82AAFF"; // tag and function
const A = "#FFCB6B"; // attribute
const P = "#A6ACCD"; // plain
const code = [
  ["import ", K],
  ["WorldMap ", P],
  ["from ", K],
  ['"react-svg-worldmap"', S],
  [";\n", P],
  ["import ", K],
  ["{ createRegionsDetailProvider } ", P],
  ["from ", K],
  ['"react-svg-worldmap-regions"', S],
  [";\n\n", P],
  ["const ", K],
  ["regions = ", P],
  ["createRegionsDetailProvider", T],
  ["();\n\n", P],
  ["<", P],
  ["WorldMap\n", T],
  ["  title", A],
  ["=", P],
  ['"Cloud regions"\n', S],
  ["  data", A],
  ["={data}\n", P],
  ["  preset", A],
  ["=", P],
  ['"v3"\n', S],
  ["  detailProvider", A],
  ["={regions}\n", P],
  ["  pins", A],
  ["={cloudRegionPins}\n", P],
  ["/>", P],
];

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
  });
  await page.emulateMedia({
    colorScheme: "light",
    reducedMotion: "no-preference",
  });
  await page.goto("http://localhost:3124/react-svg-worldmap/examples/regions");
  await page.waitForSelector("svg g[data-map-layer]");
  await page.addStyleTag({
    content: `
    nav.navbar, footer, .theme-layout-navbar, [class^="intro"], [class^="legend"], [class^="code"], .worldmap__figure-caption { display: none !important; }
    html, body, main, .worldmap__wrapper, .worldmap__figure-container { overflow: hidden !important; background: ${BG} !important; }
    main { margin: 0 !important; padding: ${BAR}px 0 0 !important; width: ${W}px !important; max-width: none !important; }
    .worldmap__wrapper, .worldmap__figure-container { margin: 0 !important; padding: 0 !important; }
    [aria-label="Map zoom controls"] button { background: #14121F !important; color: ${PURPLE} !important; border-color: #2A2540 !important; }
    *:focus, *:focus-visible { outline: none !important; }
    #bar { position: fixed; top: 0; left: 0; width: ${W}px; height: ${BAR}px; display: flex; align-items: center; justify-content: center;
      font: 500 15px/1 "SF Mono", Menlo, Consolas, monospace; color: ${PURPLE}; letter-spacing: 0.5px; z-index: 5; }
    #stage { position: fixed; inset: 0; background: ${BG}; z-index: 10; display: flex; align-items: center; justify-content: center;
      flex-direction: column; transition: opacity 0.6s ease; }
    #stage .fade { transition: opacity 0.5s ease, transform 0.8s ease; }
    #logo svg { width: 760px; height: auto; display: block; }
    #line { font: 600 42px/1.2 Inter, -apple-system, "Helvetica Neue", Arial, sans-serif; letter-spacing: -0.8px; color: ${WHITE}; min-height: 48px; }
    #code { background: #14121F; border: 1px solid #2A2540; border-radius: 14px; padding: 22px 28px; width: 720px; box-sizing: border-box;
      font: 15px/1.6 "SF Mono", Menlo, Consolas, monospace; white-space: pre; color: ${P}; min-height: 300px; }
    #codeLabel { font: 500 15px/1 "SF Mono", Menlo, Consolas, monospace; color: ${PURPLE}; margin-bottom: 16px; letter-spacing: 0.5px; }
    #cta { margin-top: 18px; text-align: center; }
    #cta .cmd { display: inline-block; font: 500 20px/1 "SF Mono", Menlo, Consolas, monospace; color: ${PURPLE};
      border: 1px solid #3A3260; background: #14121F; border-radius: 10px; padding: 14px 22px; }
    #cta .url { margin-top: 18px; font: 500 17px/1 Inter, -apple-system, "Helvetica Neue", Arial, sans-serif; color: ${WHITE}; opacity: 0.85; }
    .caret { display: inline-block; width: 3px; height: 0.95em; background: ${PURPLE}; margin-left: 3px; vertical-align: -0.1em; }
  `,
  });
  await page.evaluate(
    ({ LOGO }) => {
      const bar = document.createElement("div");
      bar.id = "bar";
      document.body.appendChild(bar);
      const stage = document.createElement("div");
      stage.id = "stage";
      document.body.appendChild(stage);
      window.scrollTo(0, 0);
      let on = true;
      setInterval(() => {
        on = !on;
        document
          .querySelectorAll(".caret")
          .forEach((c) => (c.style.opacity = on ? 1 : 0));
      }, 450);
      const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
      // Types [text, colour] segments into el, then resolves.
      window.typeInto = (el, segments, ms, caret = true) =>
        new Promise((resolve) => {
          const total = segments.reduce((n, [t]) => n + t.length, 0);
          let n = 0;
          const render = () => {
            let left = n;
            let html = "";
            for (const [t, c] of segments) {
              if (left <= 0) break;
              html += `<span style="color:${c}">${esc(t.slice(0, left))}</span>`;
              left -= t.length;
            }
            el.innerHTML = html + (caret ? '<span class="caret"></span>' : "");
          };
          const step = () => {
            n++;
            render();
            if (n < total) setTimeout(step, ms);
            else resolve();
          };
          render();
          setTimeout(step, ms);
        });
      window.show = (html) => {
        stage.innerHTML = html;
      };
      window.LOGO = LOGO;
    },
    { LOGO },
  );
  await sleep(1500);
  const pinBox = async (label) => {
    const bb = await page
      .locator(`[aria-label*="${label}"]`)
      .first()
      .boundingBox();
    return [bb.x + bb.width / 2, bb.y + bb.height / 2];
  };
  const stage = (opacity) =>
    page.evaluate((o) => {
      const el = document.getElementById("stage");
      el.style.opacity = o;
      // Let the pointer reach the map while the stage is hidden.
      el.style.pointerEvents = o ? "auto" : "none";
    }, opacity);
  const fadeEl = (sel, o) =>
    page.evaluate(
      ([s, v]) => (document.querySelector(s).style.opacity = v),
      [sel, o],
    );
  const blur = () =>
    page.evaluate(
      () => document.activeElement && document.activeElement.blur(),
    );
  const wheel = async (x, y, steps, dy = -20, gap = 60) => {
    await page.mouse.move(x, y);
    await page.keyboard.down("Control");
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, dy);
      await sleep(gap);
    }
    await page.keyboard.up("Control");
  };
  const drag = async ([x0, y0], [x1, y1], n = 24) => {
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    for (let i = 1; i <= n; i++) {
      await page.mouse.move(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
      await sleep(30);
    }
    await page.mouse.up();
  };

  // Screencast every frame as PNG.
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on("Page.screencastFrame", async (f) => {
    frames.push({ t: f.metadata.timestamp, data: f.data });
    try {
      await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId });
    } catch {}
  });

  // 1. The logo, fading in.
  await page.evaluate(() =>
    window.show(
      `<div id="logo" class="fade" style="opacity:0;transform:scale(0.96)">${window.LOGO}</div>`,
    ),
  );
  await cdp.send("Page.startScreencast", {
    format: "png",
    everyNthFrame: 1,
    maxWidth: W,
    maxHeight: H,
  });
  await sleep(400);
  await page.evaluate(() => {
    const l = document.getElementById("logo");
    l.style.opacity = 1;
    l.style.transform = "scale(1)";
  });
  await sleep(2600);
  await fadeEl("#logo", 0);
  await sleep(600);

  // 2. Why: a few typed lines.
  for (const segments of lines) {
    await page.evaluate(() =>
      window.show('<div id="line" class="fade"></div>'),
    );
    await page.evaluate(
      (s) => window.typeInto(document.getElementById("line"), s, 55),
      segments,
    );
    await sleep(1100);
    await fadeEl("#line", 0);
    await sleep(450);
  }

  // 3. The map: zoom from the world into the United States and its states.
  await page.evaluate(
    () =>
      (document.getElementById("bar").textContent =
        "LIVE DEMO · ZOOM FROM THE WORLD TO ITS STATES"),
  );
  await stage(0);
  await sleep(1500);
  const iowa = await pinBox("Iowa");
  await wheel(iowa[0], iowa[1], 20);
  await sleep(250);
  const iowa2 = await pinBox("Iowa");
  await drag([iowa2[0] + 25, iowa2[1] + 45], [W / 2 + 65, BAR + 235]);
  await blur();
  await sleep(500);
  const va = await pinBox("N. Virginia");
  await wheel(va[0] - 60, va[1] - 10, 14);
  await sleep(1300);
  const va2 = await pinBox("N. Virginia");
  for (let i = 5; i >= 0; i--) {
    await page.mouse.move(va2[0] + i * 6, va2[1] + i * 3);
    await sleep(40);
  }
  await sleep(1800);
  await page.mouse.move(W - 150, BAR + 20);
  await blur();
  await wheel(W / 2, BAR + 200, 36, 20, 45);
  await blur();
  await sleep(900);

  // 4. The code behind it.
  await page.evaluate(() =>
    window.show(
      '<div class="fade"><div id="codeLabel">THE CODE</div><div id="code"></div></div>',
    ),
  );
  await stage(1);
  await sleep(600);
  await page.evaluate(
    (c) => window.typeInto(document.getElementById("code"), c, 16),
    code,
  );
  await sleep(2600);
  await fadeEl("#stage > div", 0);
  await sleep(600);

  // 5. The logo again, and how to start.
  await page.evaluate(() =>
    window.show(
      `<div id="logo" class="fade" style="opacity:0">${window.LOGO}</div>` +
        '<div id="cta" class="fade" style="opacity:0"><div class="cmd">npm install react-svg-worldmap</div>' +
        '<div class="url">Docs and examples: yanivam.github.io/react-svg-worldmap</div></div>',
    ),
  );
  await page.evaluate(
    () => (document.querySelector("#logo svg").style.width = "560px"),
  );
  await fadeEl("#logo", 1);
  await sleep(700);
  await fadeEl("#cta", 1);
  await sleep(3600);

  await cdp.send("Page.stopScreencast");
  await sleep(300);
  fs.mkdirSync(OUT, { recursive: true });
  frames.forEach((f, i) =>
    fs.writeFileSync(
      path.join(OUT, `f${String(i).padStart(5, "0")}.png`),
      Buffer.from(f.data, "base64"),
    ),
  );
  fs.writeFileSync(
    path.join(OUT, "times.json"),
    JSON.stringify(frames.map((f) => f.t)),
  );
  console.error(
    "frames",
    frames.length,
    "span",
    frames[frames.length - 1].t - frames[0].t,
  );
  await b.close();
})();
