(() => {
  const MAX_N = 20000;
  const YIELD_EVERY = 250;

  function validateN(raw) {
    const s = String(raw ?? "").trim();
    if (!s) throw new Error("n ni kiriting.");
    if (!/^\d+$/.test(s)) throw new Error("Faqat butun, manfiy bo‘lmagan son kiriting.");
    const n = Number(s);
    if (!Number.isSafeInteger(n)) throw new Error("Son noto‘g‘ri.");
    if (n > MAX_N) throw new Error(`n ${MAX_N} dan katta bo‘lmasin.`);
    return n;
  }

  function nextTick() {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  async function factorialBigInt(n, { signal, onProgress } = {}) {
    if (n === 0 || n === 1) {
      onProgress?.(1, n, n);
      return 1n;
    }

    let acc = 1n;
    for (let i = 2; i <= n; i++) {
      if (signal?.aborted) throw new DOMException("Bekor qilindi", "AbortError");
      acc *= BigInt(i);

      if (i % YIELD_EVERY === 0 || i === n) {
        onProgress?.(i / n, i, n);
        await nextTick();
      }
    }
    return acc;
  }

  window.Factorial = { MAX_N, validateN, factorialBigInt };
})();

