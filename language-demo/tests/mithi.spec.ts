import { test, expect } from "@playwright/test";
import samples from "../lib/voice/samples.json";

test.beforeEach(async ({page}) => {
  await page.addInitScript(() => {
    Object.assign(window, { nativeReads: 0 });
    Object.defineProperty(window, "speechSynthesis", {
      get() {
        Reflect.set(window, "nativeReads", Reflect.get(window, "nativeReads") + 1);
        throw Error("Browser speech must not be used");
      }
    });
  });
});
test.afterEach(async ({page}) => {
  expect(await page.evaluate(() => Reflect.get(window, "nativeReads"))).toBe(0);
});

test("a Mithi failure shows an error and retry uses the same speaker", async ({page}) => {
  await page.route("**/mithi/worker.mjs", route => route.abort());
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style", /font-size/);
  const voice = page.locator(".fields select").first();
  await voice.selectOption("satvik");
  await page.locator("textarea").fill("Check this line.");
  await page.locator(".primary").click();
  await expect(page.locator(".problem")).toBeVisible();
  await expect(voice).toHaveValue("satvik");
  await page.unroute("**/mithi/worker.mjs");
  await page.locator(".player > button").click();
  await expect(page.locator(".wave.playing")).toBeVisible({timeout:60000});
  await expect(voice).toHaveValue("satvik");
  await page.locator(".actions button").last().click();
});

test("every recorded voice plays the exact localized sample without loading the model", async ({page}) => {
  test.setTimeout(60000);
  const requests: string[] = [];
  page.on("request", r => requests.push(new URL(r.url()).pathname));
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style", /font-size/);
  await expect(page.locator(".language option")).toHaveCount(11);
  expect(Object.keys(samples)).toHaveLength(11);
  for (const [lang,text] of Object.entries(samples)) {
    await page.locator(".language select").selectOption(lang);
    await expect(page.locator("textarea")).toHaveValue(text);
    for (const speaker of ["charvi","satvik"]) {
      await page.locator(".fields select").first().selectOption(speaker);
      await page.locator(".primary").click();
      await expect(page.locator(".wave.playing")).toBeVisible();
      expect(requests).toContain("/audio/" + lang + "-" + speaker + ".wav");
      await page.locator(".actions button").last().click();
    }
  }
  expect(requests.some(url => url.startsWith("/mithi/"))).toBe(false);
});

test("custom text uses Mithi locally in every language", async ({ page }) => {
  test.setTimeout(150000);
  const external: string[] = [];
  const modelRequests: string[] = [];
  await page.context().route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname !== "127.0.0.1") {
      external.push(url.host);
      return route.abort();
    }
    if (url.pathname.includes("/mithi/")) modelRequests.push(url.pathname);
    return route.continue();
  });
  await page.addInitScript(() => {
    const audio = { seconds: 0, energy: 0, samples: 0 };
    Object.assign(window, { audio });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function(...args) {
      if (this.buffer) {
        const data = this.buffer.getChannelData(0);
        for (const value of data) audio.energy += value * value;
        audio.samples += data.length;
        audio.seconds += this.buffer.duration;
      }
      return start.apply(this, args);
    };
  });
  await page.goto("/test/language");
  await expect(page.locator("html")).toHaveAttribute("style", /font-size/);
  const language = page.locator(".language select");
  const voice = page.locator(".fields select").first();
  const play = page.locator(".primary");
  const field = page.locator("textarea");
  await expect(voice.locator("option")).toHaveCount(2);
  await voice.selectOption("satvik");
  await field.fill("Cancel this reading.");
  await play.click();
  await field.fill("Hello, welcome to Marga.");
  await expect(page.locator(".actions button")).toHaveCount(1);
  const lines = {
    en: "Welcome to Marga.", hi: "मुझे मदद चाहिए।", ml: "നമസ്കാരം കേരളം.",
    ta: "வணக்கம் நண்பரே.", te: "నమస్కారం అండి.", kn: "ನಮಸ್ಕಾರ ಸ್ನೇಹಿತರೆ.",
    bn: "নমস্কার বন্ধুরা।", mr: "नमस्कार मित्रांनो.", gu: "નમસ્તે મિત્રો.",
    pa: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ।", or: "ନମସ୍କାର ବନ୍ଧୁ।",
  };
  for (const [lang, line] of Object.entries(lines)) {
    await language.selectOption(lang);
    await expect(voice).toHaveValue("satvik");
    await field.fill(line);
    const before = Date.now();
    await play.click();
    await expect(page.locator(".wave.playing")).toBeVisible({timeout:60000});
    const latency = Date.now() - before;
    if (lang === "en") {
      await play.click();
      await expect(play).toHaveText("Resume");
      await play.click();
    }
    await expect(page.locator(".actions button")).toHaveCount(1, {timeout: 30000});
    await expect(page.locator(".problem")).toHaveCount(0);
    const stats = await page.evaluate(() => {
      const audio = Reflect.get(window, "audio");
      const result = { seconds: audio.seconds, rms: Math.sqrt(audio.energy / audio.samples) };
      audio.seconds = audio.samples = audio.energy = 0;
      return result;
    });
    console.log({lang, latency, ...stats});
    expect(stats.seconds).toBeGreaterThan(0.25);
    expect(stats.rms).toBeGreaterThan(0.001);
    if (lang === "en") {
      await play.click();
      await expect(page.locator(".wave.playing")).toBeVisible({timeout:3000});
      await expect.poll(() => page.evaluate(() => Reflect.get(window, "audio").seconds)).toBe(stats.seconds);
      await page.locator(".actions button").last().click();
      await page.evaluate(() => Object.assign(Reflect.get(window, "audio"), {seconds:0, samples:0, energy:0}));
    }
  }
  expect(modelRequests.filter(path => path.endsWith("decoder.onnx.gz"))).toHaveLength(1);
  expect(modelRequests.some(path => path.endsWith("mithi_en.zip"))).toBe(true);
  expect(external).toEqual([]);
});
