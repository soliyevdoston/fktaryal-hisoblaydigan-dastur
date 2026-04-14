const FULL_RESULT_MAX_DIGITS = 20000;

const form = document.querySelector("#form");
const nInput = document.querySelector("#nInput");
const clearBtn = document.querySelector("#clearBtn");
const calcBtn = document.querySelector("#calcBtn");
const cancelBtn = document.querySelector("#cancelBtn");
const copyBtn = document.querySelector("#copyBtn");
const summaryToggle = document.querySelector("#summaryToggle");
const liveToggle = document.querySelector("#liveToggle");

const statusEl = document.querySelector("#status");
const progressTextEl = document.querySelector("#progressText");
const progressFillEl = document.querySelector("#progressFill");
const progressBarEl = document.querySelector(".progressBar");
const metaEl = document.querySelector("#meta");
const resultEl = document.querySelector("#result");

let activeController = null;
let lastResultText = "";

function setStatus(text, tone = "normal") {
  statusEl.textContent = text;
  statusEl.style.color = tone === "danger" ? "var(--danger)" : tone === "ok" ? "var(--ok)" : "";
}

function setProgress(pct, label = "") {
  const clamped = Math.max(0, Math.min(100, pct));
  progressFillEl.style.width = `${clamped}%`;
  progressTextEl.textContent = label;
  progressBarEl.setAttribute("aria-valuenow", String(Math.round(clamped)));
}

function resetOutput() {
  metaEl.textContent = "";
  resultEl.textContent = "";
  lastResultText = "";
  copyBtn.disabled = true;
}

function parseN() {
  try {
    const n = window.Factorial.validateN(nInput.value);
    return { ok: true, n };
  } catch (e) {
    return { ok: false, message: e?.message || "Xatolik" };
  }
}

function summarizeNumberString(s) {
  const digits = s.length;
  if (digits <= 80) return { digits, text: s, mode: "full" };
  const head = s.slice(0, 40);
  const tail = s.slice(-40);
  return { digits, text: `${head}\n...\n${tail}`, mode: "summary" };
}

async function copyToClipboard(text) {
  if (!text) return;
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "true");
  ta.style.position = "fixed";
  ta.style.top = "-1000px";
  ta.style.left = "-1000px";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand?.("copy");
  document.body.removeChild(ta);
  if (!ok) throw new Error("copy-failed");
}

function setBusy(isBusy) {
  calcBtn.disabled = isBusy;
  cancelBtn.disabled = !isBusy;
  clearBtn.disabled = isBusy;
  nInput.disabled = isBusy;
  summaryToggle.disabled = isBusy;
  liveToggle.disabled = isBusy;
}

function setError(isError) {
  nInput.classList.toggle("isError", isError);
}

function renderResult({ n, valueText, digits, mode, ms }) {
  metaEl.textContent = `n=${n} • ${digits.toLocaleString("uz-UZ")} ta raqam • ${ms.toLocaleString(
    "uz-UZ",
  )} ms`;
  resultEl.textContent = valueText;
  lastResultText = mode === "full" ? valueText : `n! (${n})\nRaqamlar soni: ${digits}\n\n${valueText}`;
  copyBtn.disabled = !lastResultText;
}

function setInitialUi() {
  setStatus("Tayyor");
  setProgress(0, "");
  resetOutput();
}

clearBtn.addEventListener("click", () => {
  if (activeController) return;
  nInput.value = "";
  setError(false);
  setInitialUi();
  nInput.focus();
});

cancelBtn.addEventListener("click", () => {
  if (!activeController) return;
  activeController.abort();
});

copyBtn.addEventListener("click", async () => {
  try {
    copyBtn.disabled = true;
    await copyToClipboard(lastResultText);
    setStatus("Nusxalandi", "ok");
    setTimeout(() => setStatus("Tayyor"), 900);
  } catch {
    setStatus("Nusxa olishda xatolik", "danger");
  } finally {
    copyBtn.disabled = !lastResultText;
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (activeController) return;

  setError(false);
  resetOutput();

  const parsed = parseN();
  if (!parsed.ok) {
    setError(true);
    setStatus(parsed.message, "danger");
    setProgress(0, "");
    return;
  }

  const { n } = parsed;
  const showLive = liveToggle.checked;
  const wantSummary = summaryToggle.checked;

  activeController = new AbortController();
  setBusy(true);
  setStatus("Hisoblanmoqda…");
  setProgress(0, showLive ? "0%" : "");

  const t0 = performance.now();

  try {
    const value = await window.Factorial.factorialBigInt(n, {
      signal: activeController.signal,
      onProgress: (p, i, totalN) => {
        if (!showLive) return;
        const pct = Math.round(p * 100);
        setProgress(pct, `${pct}% • ${i.toLocaleString("uz-UZ")} / ${totalN.toLocaleString("uz-UZ")}`);
      },
    });

    const s = value.toString();
    const ms = Math.max(0, Math.round(performance.now() - t0));

    const digits = s.length;
    const forceSummary = digits > FULL_RESULT_MAX_DIGITS;
    const mode = wantSummary || forceSummary ? "summary" : "full";

    if (mode === "full") {
      setProgress(100, "");
      setStatus("Tayyor", "ok");
      renderResult({ n, valueText: s, digits, mode, ms });
      return;
    }

    const summary = summarizeNumberString(s);
    const note = forceSummary
      ? `To‘liq natija juda katta (${digits.toLocaleString("uz-UZ")} ta raqam), qisqa ko‘rsatildi.`
      : "Qisqa ko‘rinish.";
    setProgress(100, "");
    setStatus("Tayyor", "ok");
    renderResult({ n, valueText: `${note}\n\n${summary.text}`, digits, mode: "summary", ms });
  } catch (err) {
    if (err?.name === "AbortError") {
      setStatus("Bekor qilindi", "danger");
      setProgress(0, "");
    } else {
      setStatus("Xatolik yuz berdi", "danger");
      setProgress(0, "");
    }
  } finally {
    activeController = null;
    setBusy(false);
  }
});

setInitialUi();
