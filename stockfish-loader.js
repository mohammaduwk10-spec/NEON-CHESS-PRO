
(function () {
  "use strict";

  const PARTS = [
    "stockfish-part-00.bin",
    "stockfish-part-01.bin",
    "stockfish-part-02.bin",
    "stockfish-part-03.bin",
    "stockfish-part-04.bin"
  ];

  const EXPECTED_SIZE = 99169054;
  const pendingCommands = [];
  let engineLoaded = false;

  // مهم: تعريف معالج الرسائل قبل تحميل Stockfish
  self.onmessage = function (event) {
    pendingCommands.push(event.data);
  };

  async function loadEngine() {
    try {
      const baseURL = new URL("./", self.location.href);

      const chunks = await Promise.all(
        PARTS.map(async function (filename) {
          const response = await fetch(
            new URL(filename, baseURL)
          );

          if (!response.ok) {
            throw new Error(
              "فشل تحميل " + filename +
              " HTTP " + response.status
            );
          }

          return new Uint8Array(
            await response.arrayBuffer()
          );
        })
      );

      const totalSize = chunks.reduce(
        (sum, chunk) => sum + chunk.length, 0
      );

      if (totalSize !== EXPECTED_SIZE) {
        throw new Error("حجم WASM غير صحيح: " + totalSize);
      }

      const wasm = new Uint8Array(totalSize);
      let offset = 0;

      for (const chunk of chunks) {
        wasm.set(chunk, offset);
        offset += chunk.length;
      }

      if (
        wasm[0] !== 0 ||
        wasm[1] !== 97 ||
        wasm[2] !== 115 ||
        wasm[3] !== 109
      ) {
        throw new Error("ملف WASM تالف أو غير صحيح");
      }

      const originalFetch = self.fetch.bind(self);

      self.fetch = async function (input, options) {
        const address =
          typeof input === "string" ? input : input.url;

        const url = new URL(address, baseURL);

        if (url.pathname.endsWith("/stockfish.wasm")) {
          return new Response(wasm, {
            status: 200,
            headers: {
              "Content-Type": "application/wasm"
            }
          });
        }

        return originalFetch(input, options);
      };

      // تشغيل Stockfish بعد تجهيز Worker
      importScripts(
        new URL("./stockfish-19-single.js", baseURL).href
      );

      if (typeof self.onmessage !== "function") {
        throw new Error("Stockfish لم يجهز استقبال الأوامر");
      }

      engineLoaded = true;

      // إعادة إرسال الأوامر التي وصلت أثناء التحميل
      const commands = pendingCommands.splice(0);

      for (const command of commands) {
        self.onmessage({ data: command });
      }

    } catch (error) {
      self.postMessage(
        "NEON_ENGINE_ERROR: " +
        (error.message || String(error))
      );
    }
  }

  loadEngine();
})();
