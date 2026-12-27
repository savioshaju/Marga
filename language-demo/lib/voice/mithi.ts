import type { Lang } from "../language";
import samples from "./samples.json";
import questions from "./questions.json";
import fixed from "./fixed.json";

export type Playback = "idle" | "starting" | "playing" | "paused" | "failed";
export function mithiVoices(lang: Lang) {
  return (["charvi", "satvik"] as const).map(speaker => ({
    speaker, lang,
    name: "Mithi Tiny · " + (speaker === "charvi" ? "Charvi" : "Satvik"),
  }));
}
type MithiVoice = ReturnType<typeof mithiVoices>[number];

type WorkerMessage =
  | { type: "progress" | "ready" }
  | { type: "error"; id?: number }
  | { type: "chunk"; id: number; audio: Float32Array }
  | { type: "done"; id: number };

// Fixed passages use the original model output. Everything else runs in one reusable worker.
export function createMithiReader(report: (state: Playback) => void) {
  let worker: Worker | undefined;
  let context: AudioContext | undefined;
  let sequence = 0;
  let paused = false;
  let generating = false;
  let ready = false;
  let timer: ReturnType<typeof setTimeout>;
  let pendingClip: AbortController | undefined;
  let previous: {key: string; parts: Float32Array[]} | undefined;

  // Waiting for the shared engine is independent of any specific play request.
  function watchPreparation(engine: Worker) {
    engine.onerror = engine.onmessageerror = disposeWorker;
    engine.onmessage = ({data}: MessageEvent<WorkerMessage>) => {
      if (data.type === "ready") ready = true;
      if (data.type === "error") disposeWorker();
    };
  }

  function prepare() {
    if (worker) return;
    try {
      const engine = worker = new Worker("/mithi/worker.mjs", {type: "module"});
      watchPreparation(engine);
      engine.postMessage({type: "init", base: "/mithi/", threads: 2});
    } catch { disposeWorker(); }
  }

  function stop(state: Playback = "idle") {
    sequence++;
    clearTimeout(timer);
    pendingClip?.abort();
    pendingClip = undefined;
    if (generating && ready) worker?.postMessage({type: "stop"});
    // Release playback callbacks, but keep the worker warm across edits and languages.
    if (worker) watchPreparation(worker);
    generating = paused = false;
    if (context) void context.close();
    context = undefined;
    if (state === "failed") disposeWorker();
    report(state);
  }

  function disposeWorker() {
    worker?.terminate();
    worker = undefined;
    ready = false;
  }

  function speak(text: string, voice: MithiVoice, rate: number) {
    stop();
    const id = sequence;
    const savedKey = Object.entries(fixed[voice.lang]).find(([,line])=>line===text)?.[0];
    const fail = () => { if (sequence === id) stop("failed"); };
    const watchdog = () => {
      clearTimeout(timer);
      timer = setTimeout(fail, 90000);
    };
    try {
      // Unlock audio during the user gesture, before waiting for model initialization.
      const ctx = context = new AudioContext();
      void ctx.resume().catch(fail);
      report("starting");
      watchdog();
      const key = JSON.stringify([voice.lang, voice.speaker, rate, text]);
      const parts: Float32Array[] = [];
      let samplesHeld = 0;
      let endTime = 0;
      let queued = 0;
      let started = false;
      function schedule(audio: Float32Array) {
        try {
          // The model streams mono PCM at 24 kHz. Schedule chunks back-to-back.
          const buffer = ctx.createBuffer(1, audio.length, 24000);
          buffer.getChannelData(0).set(audio);
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          source.onended = () => {
            queued--;
            if (sequence === id && !queued && !generating) stop();
          };
          queued++;
          const start = Math.max(ctx.currentTime, endTime);
          source.start(start);
          endTime = start + buffer.duration;
          if (!started) report("playing");
          started = true;
        } catch { fail(); }
      }

      function generate() {
        prepare();
        const engine = worker;
        if (!engine) return fail();
        generating = true;
        const request = () => engine.postMessage({
          type: "synth", id, text, lang: voice.lang, voice: voice.speaker, opts: {speed: rate}
        });
        engine.onerror = engine.onmessageerror = fail;
        engine.onmessage = ({data}: MessageEvent<WorkerMessage>) => {
          if (sequence !== id || ("id" in data && data.id != null && data.id !== id)) return;
          if (data.type === "error") return fail();
          if (data.type === "progress") return watchdog();
          if (data.type === "ready") {
            ready = true;
            return request();
          }
          if (data.type === "done") {
            generating = false;
            clearTimeout(timer);
            if (!started) return fail();
            if (parts.length) previous = {key, parts};
            if (!queued) stop();
          } else if (data.type === "chunk" && data.audio.length) {
            watchdog();
            // Keep one short reading in memory only for replay, capped at 60 seconds.
            samplesHeld += data.audio.length;
            if (samplesHeld <= 24000 * 60) parts.push(data.audio);
            else parts.length = 0;
            schedule(data.audio);
          }
        };
        if (ready) request();
      }

      if (previous?.key === key) {
        clearTimeout(timer);
        previous.parts.forEach(schedule);
      } else if (rate === 1 && (text === samples[voice.lang] ||
          (voice.speaker === "charvi" && (!!savedKey || text === questions[voice.lang])))) {
        const controller = pendingClip = new AbortController();
        const clip = savedKey ? voice.lang+"-"+savedKey : text === questions[voice.lang] ? `confirm-${voice.lang}` : `${voice.lang}-${voice.speaker}`;
        fetch(`/audio/${clip}.wav`, {signal:controller.signal})
          .then(async response => {
            if (!response.ok) throw Error("Sample unavailable");
            const bytes = await response.arrayBuffer();
            if (sequence !== id) return;
            // These generated WAVs always have a 44-byte header and float32 mono PCM.
            const header = new DataView(bytes);
            if (header.getUint16(20,true) !== 3 || header.getUint32(24,true) !== 24000 ||
                header.getUint32(40,true) !== bytes.byteLength - 44) throw Error("Invalid sample");
            clearTimeout(timer);
            const audio = new Float32Array(bytes, 44);
            previous = {key, parts:[audio]};
            schedule(audio);
          }).catch(() => { if (sequence === id) generate(); });
      } else generate();
    } catch { fail(); }
  }

  function toggle() {
    if (!context) return;
    const id = sequence;
    paused = !paused;
    void (paused ? context.suspend() : context.resume()).catch(() => {
      if (sequence === id) stop("failed");
    });
    report(paused ? "paused" : "playing");
  }

  return { prepare, speak, toggle, stop, clearReplay() { previous = undefined; },
    dispose() { stop(); disposeWorker(); } };
}
