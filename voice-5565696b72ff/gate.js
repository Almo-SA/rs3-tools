const KEY = "almoVoice.ownSample.v1";
const gate = document.getElementById("gate");
const area = document.getElementById("app-area");
const statusEl = document.getElementById("gate-status");

async function openApp() {
    gate.hidden = true;
    area.hidden = false;
    await import("./onnx-streaming.js?v=1");
    window.startVoiceApp();
}

async function decrypt(code) {
    const r = await fetch("voice.enc", { cache: "no-store" });
    if (!r.ok) throw new Error("The voice file could not be loaded.");
    const buf = new Uint8Array(await r.arrayBuffer());
    const magic = new TextDecoder().decode(buf.subarray(0, 4));
    if (magic !== "ALV1") throw new Error("Unknown file format.");
    const salt = buf.subarray(4, 20), iv = buf.subarray(20, 32), ct = buf.subarray(32);
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(code.trim()), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct));
}

function toB64(u8) {
    let s = "";
    for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return btoa(s);
}

let have = false;
try { have = !!localStorage.getItem(KEY); } catch (e) { have = false; }

if (have) {
    openApp();
} else {
    document.getElementById("gate-form").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const btn = document.getElementById("gate-btn");
        const code = document.getElementById("gate-code").value;
        if (!code.trim()) return;
        btn.disabled = true;
        statusEl.className = "status";
        statusEl.textContent = "Checking...";
        try {
            let wav;
            try { wav = await decrypt(code); } catch (e) {
                if (e && e.name === "OperationError") throw new Error("Wrong code.");
                throw e;
            }
            try { localStorage.setItem(KEY, toB64(wav)); } catch (e) { throw new Error("This browser blocks saving on the device (private mode?)."); }
            document.getElementById("gate-code").value = "";
            await openApp();
        } catch (err) {
            statusEl.className = "status status-error";
            statusEl.textContent = err.message;
            btn.disabled = false;
        }
    });
}
