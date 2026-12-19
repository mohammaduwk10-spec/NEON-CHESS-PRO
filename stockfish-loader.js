
/*
 NEON CHESS PRO
 Stockfish 19 Split WASM Loader
 تحميل الأجزاء وتجميعها مع حفظ أوامر المحرك أثناء التحميل.
*/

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

  let engineLoaded = false;
  const pendingCommands = [];

  // استقبال أوامر اللعبة حتى يكتمل تحميل المحرك
  self.addEventListener("message", function (event) {
    if (!engineLoaded) {
      pendingCommands.push(event.data);
    }
  });

  async function loadEngine() {
    try {
      const baseURL = new URL("./", self.location.href);

      // تحميل الأجزاء الخمسة
      const chunks = await Promise.all(
        PARTS.map(async function (filename) {
          const url = new URL(filename, baseURL);
          const response = await fetch(url);

          if (!response.ok) {
            throw new Error(
              "فشل تحميل " + filename +
              " - HTTP " + response.status
            );
          }

          return new Uint8Array(
            await response.arrayBuffer()
          );
        })
      );

      // حساب الحجم الإجمالي
      const totalSize = chunks.reduce(
        (sum, chunk) => sum + chunk.length,
        0
      );

      if (totalSize !== EXPECTED_SIZE) {
        throw new Error(
          "حجم المحرك غير صحيح: " + totalSize
        );
      }

      // تجميع الأجزاء
      const wasm = new Uint8Array(totalSize);
      let offset = 0;

      for (const chunk of chunks) {
        wasm.set(chunk, offset);
        offset += chunk.length;
      }

      // التأكد من أن الملف WASM سليم
      if (
        wasm[0] !== 0 ||
        wasm[1] !== 97 ||
        wasm[2] !== 115 ||
        wasm[3] !== 109
      ) {
        throw new Error("توقيع WASM غير صحيح");
      }

      // اعتراض طلب Stockfish لملف WASM
      const originalFetch = self.fetch.bind(self);

      self.fetch = async function (input, options) {
        const address =
          typeof input === "string"
            ? input
            : input.url;

        const url = new URL(address, baseURL);

        if (url.pathname.endsWith("/stockfish.wasm")) {
          return new Response(wasm, {
            status: 200,
            headers: {
              "Content-Type": "application/wasm",
              "Content-Length": String(wasm.length)
            }
          });
        }

        return originalFetch(input, options);
      };

      // تشغيل محرك Stockfish
      importScripts(
        new URL("./stockfish-19-single.js", baseURL).href
      );

      if (typeof self.onmessage !== "function") {
        throw new Error("تعذر تهيئة استقبال أوامر Stockfish");
      }

      // إعلان جاهزية استقبال الأوامر
      engineLoaded = true;

      // إعادة إرسال الأوامر التي وصلت أثناء التحميل
      while (pendingCommands.length > 0) {
        const command = pendingCommands.shift();

        self.onmessage({
          data: command
        });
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
