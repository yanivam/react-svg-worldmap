// cspell:words gifsicle palettegen lavfi paletteuse Consolas Menlo
/**
 * Records the README's hero animation (docs/media/hero.gif): the regions
 * example with captions typed above it.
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
  console.log("frames", n);
  return;
}
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const fs = require("fs");
const path = require("path");
const OUT = process.argv[2];
const W = 800,
  CAP = 64,
  H = CAP + 400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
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
    html, body, main, .worldmap__wrapper, .worldmap__figure-container { overflow: hidden !important; background: #000 !important; }
    [aria-label="Map zoom controls"] button { background: #111 !important; color: #ddd6fe !important; border-color: #3b3054 !important; }
    main { margin: 0 !important; padding: 0 !important; width: ${W}px !important; max-width: none !important; }
    .worldmap__wrapper, .worldmap__figure-container { margin: 0 !important; padding: 0 !important; }
    #cap { height: ${CAP}px; box-sizing: border-box; padding: 0 22px; display: flex; align-items: center;
      font: 400 19px/1.3 "SF Mono", Menlo, Consolas, monospace; letter-spacing: -0.2px; color: #ddd6fe; background: #000; white-space: nowrap; }
    #cap b { color: #c4b5fd; font-weight: 700; }
    *:focus, *:focus-visible { outline: none !important; }
    #caret { display: inline-block; width: 2px; height: 24px; background: #c4b5fd; margin-left: 2px; vertical-align: -4px; }
  `,
  });
  await page.evaluate(() => {
    const cap = document.createElement("div");
    cap.id = "cap";
    cap.innerHTML = '<span id="txt"></span><span id="caret"></span>';
    const w = document.querySelector(".worldmap__wrapper");
    w.parentNode.insertBefore(cap, w);
    window.scrollTo(0, 0);
    let on = true;
    setInterval(() => {
      on = !on;
      document.getElementById("caret").style.opacity = on ? 1 : 0;
    }, 500);
    // Typewriter: plain text, with the part before ':' in bold.
    window.typeCap = (text, ms = 65) =>
      new Promise((resolve) => {
        const el = document.getElementById("txt");
        let i = 0;
        const head = text.indexOf(":");
        const render = (n) => {
          const t = text.slice(0, n);
          el.innerHTML =
            head > 0 && n > 0
              ? "<b>" +
                t.slice(0, Math.min(n, head + 1)) +
                "</b>" +
                t.slice(head + 1)
              : t;
        };
        const step = () => {
          i++;
          render(i);
          if (i < text.length) setTimeout(step, ms);
          else resolve();
        };
        step();
      });
    window.eraseCap = () =>
      new Promise((resolve) => {
        document.getElementById("txt").textContent = "";
        setTimeout(resolve, 150);
      });
  });
  await sleep(1500);
  const svgBox = await page
    .locator("svg:has(> g[data-map-layer])")
    .first()
    .boundingBox();
  console.error("svg", JSON.stringify(svgBox));
  const pinBox = async (label) => {
    const l = page.locator(`[aria-label*="${label}"]`).first();
    const bb = await l.boundingBox();
    return [bb.x + bb.width / 2, bb.y + bb.height / 2];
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
  await cdp.send("Page.startScreencast", {
    format: "png",
    everyNthFrame: 1,
    maxWidth: W,
    maxHeight: H,
  });
  const mark = (name) =>
    frames.length && console.error(name, frames[frames.length - 1].t);

  const say = async (text, hold) => {
    await page.evaluate(() => window.eraseCap());
    await page.evaluate((t) => window.typeCap(t), text);
    await sleep(hold);
  };
  const wheel = async (x, y, steps, dy = -20, gap = 70) => {
    await page.mouse.move(x, y);
    await page.keyboard.down("Control");
    for (let i = 0; i < steps; i++) {
      await page.mouse.wheel(0, dy);
      await sleep(gap);
    }
    await page.keyboard.up("Control");
  };
  const drag = async ([x0, y0], [x1, y1], n = 30) => {
    await page.mouse.move(x0, y0);
    await page.mouse.down();
    for (let i = 1; i <= n; i++) {
      await page.mouse.move(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
      await sleep(30);
    }
    await page.mouse.up();
  };

  const blur = () =>
    page.evaluate(
      () => document.activeElement && document.activeElement.blur(),
    );
  const hover = async ([x, y]) => {
    for (let i = 5; i >= 0; i--) {
      await page.mouse.move(x + i * 6, y + i * 3);
      await sleep(40);
    }
  };
  await sleep(500);
  await say("react-svg-worldmap: a world map for React, drawn as SVG", 1100);
  await say("Open source and free: MIT licensed, no API key, no limits", 1100);
  await say("Equal Earth: every country at its true relative size", 1100);
  await say("Open map data: Natural Earth, in the public domain", 1100);
  await say("Tiny and self-contained: under 200 kB, no map service", 1100);
  await say("Finer detail when you want it: zoom in...", 100);
  const iowa = await pinBox("Iowa");
  await wheel(iowa[0], iowa[1], 20);
  await sleep(300);
  const iowa2 = await pinBox("Iowa");
  await drag([iowa2[0] + 25, iowa2[1] + 45], [W / 2 + 65, CAP + 235], 24);
  await blur();
  await say("...states and provinces load as you zoom, or ahead of time", 300);
  const va = await pinBox("N. Virginia");
  await wheel(va[0] - 60, va[1] - 10, 14);
  await sleep(900);
  await say("Names of countries, states, seas and lakes, and pins", 200);
  const va2 = await pinBox("N. Virginia");
  await hover(va2);
  await sleep(2000);
  await page.mouse.move(W - 150, CAP + 20);
  await blur();
  await say('All of it in one prop: preset="v3"', 200);
  await wheel(W / 2, CAP + 200, 36, 20, 55);
  await blur();
  await sleep(300);
  await say("npm install react-svg-worldmap", 2200);
  mark("end");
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
