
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

  const NativeXHR = self.XMLHttpRequest;
  const nativeFetch = self.fetch.bind(self);

  self.addEventListener("message", function (event) {
    if (!engineLoaded) {
      pendingCommands.push(event.data);
    }
  });

  async function loadEngine() {
    try {
      const baseURL = new URL("./", self.location.href);

      const chunks = await Promise.all(
        PARTS.map(async function (filename) {
          const response = await nativeFetch(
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
        (sum, chunk) => sum + chunk.length,
        0
      );

      if (totalSize !== EXPECTED_SIZE) {
        throw new Error(
          "حجم WASM غير صحيح: " + totalSize
        );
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
        throw new Error("توقيع WASM غير صحيح");
      }

      const wasmBuffer = wasm.buffer;

      // اعتراض fetch
      self.fetch = async function (input, options) {
        const address =
          typeof input === "string"
            ? input
            : input instanceof Request
              ? input.url
              : String(input);

        const url = new URL(address, baseURL);

        if (url.pathname.toLowerCase().endsWith(".wasm")) {
          return new Response(wasmBuffer.slice(0), {
            status: 200,
            headers: {
              "Content-Type": "application/wasm",
              "Content-Length": String(wasm.length)
            }
          });
        }

        return nativeFetch(input, options);
      };

      // اعتراض XMLHttpRequest المتزامن المستخدم بواسطة Stockfish
      self.XMLHttpRequest = class extends NativeXHR {
        constructor() {
          super();
          this._neonWasmRequest = false;
        }

        open(method, url, async, user, password) {
          const address = new URL(
            String(url),
            baseURL
          );

          this._neonWasmRequest =
            address.pathname.toLowerCase().endsWith(".wasm");

          if (this._neonWasmRequest) {
            this._neonAsync = async !== false;
            this._neonMethod = method;
            this._neonURL = address.href;
            this._neonResponseType = "";
            this._neonResponse = null;
            this._neonStatus = 0;
            this._neonReadyState = 1;
            return;
          }

          return super.open(method, url, async, user, password);
        }

        send(body) {
          if (!this._neonWasmRequest) {
            return super.send(body);
          }

          this._neonResponse = wasmBuffer.slice(0);
          this._neonStatus = 200;
          this._neonReadyState = 4;

          if (this.onreadystatechange) {
            this.onreadystatechange();
          }

          if (this.onload) {
            this.onload();
          }

          this.dispatchEvent(new Event("readystatechange"));
          this.dispatchEvent(new Event("load"));
          this.dispatchEvent(new Event("loadend"));
        }

        get readyState() {
          return this._neonWasmRequest
            ? this._neonReadyState
            : super.readyState;
        }

        get status() {
          return this._neonWasmRequest
            ? this._neonStatus
            : super.status;
        }

        get statusText() {
          return this._neonWasmRequest
            ? "OK"
            : super.statusText;
        }

        get response() {
          return this._neonWasmRequest
            ? this._neonResponse
            : super.response;
        }

        get responseText() {
          return this._neonWasmRequest
            ? ""
            : super.responseText;
        }

        get responseURL() {
          return this._neonWasmRequest
            ? this._neonURL
            : super.responseURL;
        }

        get responseXML() {
          return this._neonWasmRequest
            ? null
            : super.responseXML;
        }

        set responseType(value) {
          if (this._neonWasmRequest) {
            this._neonResponseType = value;
          } else {
            super.responseType = value;
          }
        }

        get responseType() {
          return this._neonWasmRequest
            ? this._neonResponseType
            : super.responseType;
        }

        getAllResponseHeaders() {
          if (this._neonWasmRequest) {
            return (
              "content-type: application/wasm\r\n" +
              "content-length: " + wasm.length + "\r\n"
            );
          }

          return super.getAllResponseHeaders();
        }

        getResponseHeader(name) {
          if (this._neonWasmRequest) {
            const key = String(name).toLowerCase();

            if (key === "content-type") {
              return "application/wasm";
            }

            if (key === "content-length") {
              return String(wasm.length);
            }

            return null;
          }

          return super.getResponseHeader(name);
        }

        abort() {
          if (this._neonWasmRequest) {
            this._neonReadyState = 0;
            return;
          }

          return super.abort();
        }
      };

      importScripts(
        new URL("./stockfish-19-single.js", baseURL).href
      );

      if (typeof self.onmessage !== "function") {
        throw new Error(
          "Stockfish لم يجهز استقبال الأوامر"
        );
      }

      engineLoaded = true;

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
