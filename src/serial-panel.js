import { KeypadSerial, isSupported, estimateMs } from './serial.js';
import { serializeForDevice, validateProfile, PROFILE_SLOTS } from './profile.js';

const h = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

/**
 * Panel de conexión y envío.
 * @param {HTMLElement} root
 * @param {{ getProfile: () => object, getAllProfiles: () => object[] }} api
 */
export function initSerialPanel(root, { getProfile, getAllProfiles }) {
  root.replaceChildren();
  const title = h('h2', null, 'Enviar al keypad');
  root.append(title);

  if (!isSupported()) {
    root.append(h('p', 'errors',
      'Este navegador no permite usar el puerto serie. Abre la página en Chrome o Edge de escritorio ' +
      '(y desde https o localhost).'));
    return;
  }

  const serial = new KeypadSerial();
  let ready = false;
  let busy = false;

  const steps = h('ol', 'steps');
  steps.innerHTML =
    '<li>Conecta el keypad por USB y pulsa <b>Conectar</b>.</li>' +
    '<li>En el keypad entra en <b>Menú → Update</b>.</li>' +
    '<li>Pulsa <b>Enviar perfil</b>. Tarda unos 20-25 segundos por perfil.</li>';

  const status = h('p', 'status');
  const btnConnect = h('button', 'btn primary', 'Conectar');
  const btnSend = h('button', 'btn primary', 'Enviar perfil');
  const btnSendAll = h('button', 'btn', 'Enviar los 6 perfiles');
  const progress = h('progress', 'progress');
  progress.hidden = true;
  const progressText = h('span', 'muted');
  const log = h('pre', 'log');
  const logBox = h('details', 'log-box');
  logBox.append(h('summary', null, 'Mensajes del keypad'), log);

  const row = h('div', 'row');
  row.append(btnConnect, btnSend, btnSendAll);
  const progRow = h('div', 'row');
  progRow.append(progress, progressText);
  root.append(steps, row, status, progRow, logBox);

  const setStatus = (text, kind = '') => {
    status.textContent = text;
    status.className = `status ${kind}`;
  };
  const appendLog = (line, kind = 'in') => {
    const span = h('span', `log-${kind}`, line + '\n');
    log.append(span);
    log.scrollTop = log.scrollHeight;
  };
  const refresh = () => {
    btnConnect.textContent = serial.connected ? 'Desconectar' : 'Conectar';
    btnConnect.disabled = busy;
    btnSend.disabled = !serial.connected || busy;
    btnSendAll.disabled = !serial.connected || busy;
  };

  serial.addEventListener('log', (e) => appendLog(e.detail.line, e.detail.kind));
  serial.addEventListener('ready', () => {
    ready = true;
    setStatus('El keypad está en modo Update y listo para recibir.', 'ok');
  });
  serial.addEventListener('status', (e) => {
    ready = false;
    if (e.detail.connected) setStatus('Conectado. Entra en Menú → Update en el keypad.', '');
    else setStatus('Desconectado.', '');
    refresh();
  });

  btnConnect.onclick = async () => {
    try {
      if (serial.connected) await serial.disconnect();
      else await serial.connect();
    } catch (err) {
      if (err.name !== 'NotFoundError') setStatus(`No se pudo conectar: ${err.message}`, 'error');
    }
    refresh();
  };

  // Barra de progreso basada en el tiempo que tarda el firmware en leer.
  let timer = null;
  const startProgress = (ms, label) => {
    const t0 = performance.now();
    progress.hidden = false;
    progress.max = ms;
    clearInterval(timer);
    timer = setInterval(() => {
      const elapsed = performance.now() - t0;
      progress.value = Math.min(elapsed, ms);
      const left = Math.max(0, Math.ceil((ms - elapsed) / 1000));
      progressText.textContent = left > 0 ? `${label}: quedan ~${left} s` : `${label}: esperando confirmación…`;
    }, 250);
  };
  const stopProgress = () => {
    clearInterval(timer);
    progress.hidden = true;
    progressText.textContent = '';
  };

  async function sendOne(p) {
    const errors = validateProfile(p);
    if (errors.length) throw new Error(`"${p.name}": ${errors.join(' ')}`);
    const text = serializeForDevice(p);
    startProgress(estimateMs(text), `Enviando "${p.name}"`);
    try {
      return await serial.sendProfile(text);
    } finally {
      stopProgress();
    }
  }

  async function run(profiles) {
    if (!ready) appendLog('Aviso: no se ha visto la señal de Update (@). Si el envío falla, entra en Menú → Update y repite.', 'error');
    busy = true;
    refresh();
    try {
      for (const p of profiles) {
        const file = await sendOne(p);
        setStatus(`"${p.name}" guardado en ${file}.`, 'ok');
      }
      if (profiles.length > 1) setStatus(`Los ${profiles.length} perfiles se han guardado.`, 'ok');
    } catch (err) {
      setStatus(err.message, 'error');
    } finally {
      busy = false;
      refresh();
    }
  }

  btnSend.onclick = () => run([getProfile()]);
  btnSendAll.onclick = () => {
    const all = getAllProfiles();
    const secs = Math.round(all.reduce((t, p) => t + estimateMs(serializeForDevice(p)), 0) / 1000);
    if (confirm(`Se enviarán los ${all.length} perfiles (${PROFILE_SLOTS.map((s) => s.label).join(', ')}). Tardará unos ${secs} segundos. ¿Continuar?`)) run(all);
  };

  setStatus('Sin conectar.');
  refresh();
}
