// Conexión con el keypad por Web Serial (Chrome / Edge de escritorio).
//
// Protocolo del firmware (ver docs/formato.md):
//  - Al entrar en Menú → Update escribe "@".
//  - Recibe el perfil como JSON compacto, todo de una vez.
//  - Responde "#" + "Datos guardados en …" si va bien, o un mensaje de error.

export const BAUD_RATE = 115200;
export const MS_PER_CHAR = 10; // delay(10) por carácter en recibirJsonPorUART()

export const isSupported = () => typeof navigator !== 'undefined' && 'serial' in navigator;

/** Interpreta una línea recibida del keypad. */
export function classifyLine(line) {
  const t = line.trim();
  if (t === '@') return { type: 'ready' };
  if (t === '#') return { type: 'saved-marker' };
  if (/^Datos guardados en /.test(t)) return { type: 'saved', file: t.replace('Datos guardados en ', '') };
  if (/deserializeJson\(\) failed/.test(t)) return { type: 'error', message: `El keypad no entendió el JSON (${t.split(':').slice(1).join(':').trim()}).` };
  if (/^Error al abrir .* para escritura/.test(t)) return { type: 'error', message: `El keypad no pudo guardar en la memoria: ${t}` };
  return { type: 'log' };
}

/** Tiempo estimado (ms) que tarda el firmware en leer un texto. */
export const estimateMs = (text) => text.length * MS_PER_CHAR;

export class KeypadSerial extends EventTarget {
  port = null;
  reader = null;
  #closing = false;
  #buffer = '';
  #waiters = [];

  get connected() {
    return !!this.port;
  }

  async connect() {
    const port = await navigator.serial.requestPort();
    await port.open({ baudRate: BAUD_RATE });
    this.port = port;
    this.#closing = false;
    navigator.serial.addEventListener('disconnect', this.#onDisconnect);
    this.#readLoop();
    this.#emit('status', { connected: true });
  }

  async disconnect() {
    if (!this.port) return;
    this.#closing = true;
    try { await this.reader?.cancel(); } catch { /* ya cerrado */ }
    try { await this.port.close(); } catch { /* ya cerrado */ }
    this.#cleanup();
  }

  #onDisconnect = (ev) => {
    if (ev.target === this.port || ev.port === this.port) this.#cleanup();
  };

  #cleanup() {
    navigator.serial.removeEventListener('disconnect', this.#onDisconnect);
    this.port = null;
    this.reader = null;
    this.#waiters.splice(0).forEach((w) => w.reject(new Error('Se ha desconectado el keypad.')));
    this.#emit('status', { connected: false });
  }

  async #readLoop() {
    const decoder = new TextDecoder();
    while (this.port?.readable && !this.#closing) {
      this.reader = this.port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await this.reader.read();
          if (done) break;
          this.#onData(decoder.decode(value, { stream: true }));
        }
      } catch (err) {
        if (!this.#closing) this.#emit('log', { line: `⚠ Error de lectura: ${err.message}`, kind: 'error' });
      } finally {
        this.reader.releaseLock();
      }
    }
  }

  #onData(text) {
    this.#buffer += text;
    let idx;
    while ((idx = this.#buffer.search(/\r?\n/)) >= 0) {
      const line = this.#buffer.slice(0, idx);
      this.#buffer = this.#buffer.slice(this.#buffer[idx] === '\r' ? idx + 2 : idx + 1);
      this.#onLine(line);
    }
  }

  #onLine(line) {
    const info = classifyLine(line);
    this.#emit('log', { line, kind: info.type === 'error' ? 'error' : 'in' });
    if (info.type === 'ready') this.#emit('ready', {});
    if (info.type === 'saved' || info.type === 'error') {
      const w = this.#waiters.shift();
      if (w) (info.type === 'saved' ? w.resolve(info.file) : w.reject(new Error(info.message)));
    }
  }

  /**
   * Envía un perfil (texto JSON compacto) y espera la confirmación del keypad.
   * Devuelve el nombre del archivo guardado.
   */
  async sendProfile(text, { timeoutMs = estimateMs(text) * 2 + 15000 } = {}) {
    if (!this.port?.writable) throw new Error('No hay ningún keypad conectado.');
    const result = new Promise((resolve, reject) => {
      const w = { resolve, reject };
      this.#waiters.push(w);
      setTimeout(() => {
        const i = this.#waiters.indexOf(w);
        if (i >= 0) {
          this.#waiters.splice(i, 1);
          reject(new Error('El keypad no ha respondido. ¿Está en Menú → Update?'));
        }
      }, timeoutMs);
    });
    const writer = this.port.writable.getWriter();
    try {
      // Todo de una vez: el firmware deja de leer en cuanto el búfer se queda vacío.
      await writer.write(new TextEncoder().encode(text));
    } finally {
      writer.releaseLock();
    }
    this.#emit('log', { line: `→ ${text.length} caracteres enviados`, kind: 'out' });
    return result;
  }

  #emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
  }
}
