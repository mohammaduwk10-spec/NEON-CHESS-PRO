
/* NEON CHESS PRO
   Stockfish 19 — Split WASM Loader
   يجمع الأجزاء الخمسة ويشغّل المحرك تلقائيًا.
*/

(async function () {
  const parts = [
    "stockfish-part-00.bin",
    "stockfish-part-01.bin",
    "stockfish-part-02.bin",
    "stockfish-part-03.bin",
    "stockfish-part-04.bin"
  ];

  try {
    const buffers = await Promise.all(
      parts.map(async (file) => {
        const response = await fetch("./" + file);

        if (!response.ok) {
          throw new Error("تعذر تحميل: " + file);
        }

        return new Uint8Array(await response.arrayBuffer());
      })
    );

    const totalSize = buffers.reduce(
      (total, buffer) => total + buffer.length,
      0
    );

    const wasm = new Uint8Array(totalSize);
    let offset = 0;

    for (const buffer of buffers) {
      wasm.set(buffer, offset);
      offset += buffer.length;
    }

    if (
      wasm.length !== 99169054 ||
      wasm[0] !== 0 ||
      wasm[1] !== 97 ||
      wasm[2] !== 115 ||
      wasm[3] !== 109
    ) {
      throw new Error("ملف WASM الناتج غير سليم");
    }

    const originalFetch = self.fetch.bind(self);

    self.fetch = function (input, options) {
      const address =
        typeof input === "string" ? input : input.url;

      const url = new URL(address, self.location.href);

      if (url.pathname.endsWith("/stockfish.wasm")) {
        return Promise.resolve(
          new Response(wasm, {
            status: 200,
            headers: {
              "Content-Type": "application/wasm"
            }
          })
        );
      }

      return originalFetch(input, options);
    };

    importScripts("./stockfish-19-single.js");

  } catch (error) {
    self.postMessage(
      "info string NEON_ENGINE_ERROR: " + error.message
    );
  }
})();
