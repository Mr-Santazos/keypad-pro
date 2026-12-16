# Keypad Pro

Configurador web para el Keypad Pro (RP2040, 12 teclas y 2 encoders con pulsación).
Permite crear y editar perfiles de macros y enviarlos al keypad por el puerto serie
desde el navegador (Web Serial).

## Uso

1. Abre la página en **Chrome o Edge de escritorio** (Web Serial no existe en Firefox
   ni Safari). Tiene que servirse por `https` o desde `localhost`.
2. Elige el perfil arriba (Perfil 1-5 o Ratón), haz clic en una tecla o encoder y
   asígnale una combinación: grabándola con tu teclado, eligiéndola en la lista o
   con una acción multimedia.
3. Pulsa **Conectar**, elige el puerto del keypad y en el keypad entra en
   **Menú → Update**. Después pulsa **Enviar perfil** (unos 20-25 s por perfil).

La web arranca con los perfiles del firmware (`profiles/`). El perfil **Altium**
(Perfil 2, `profile1.json`) está protegido: se puede editar, pero no renombrar,
vaciar ni sobrescribir al importar, y «Restaurar original» lo devuelve a la versión
del firmware.

Los perfiles se guardan en el navegador y se pueden exportar o importar como
`profileN.json` / `mouse.json`, con el mismo formato que la carpeta `data/` del firmware.

Las acciones multimedia (volumen, reproducir…) son teclas multimedia reales y
necesitan el firmware v2 (ver la tabla de códigos en `docs/formato.md`). Ya no hace falta
el script `Media.ahk`; los atajos antiguos Ctrl+Shift+F1…F12 aparecen marcados
como «(Media.ahk)».

## Instalar como aplicación

En Chrome o Edge aparece el botón **⤓ Instalar** arriba a la derecha. La app se abre
en su propia ventana, funciona sin conexión y mantiene el acceso al puerto serie.
El botón no se muestra si ya está instalada o si el navegador no lo permite.

## Probar en local

```sh
python3 -m http.server 8000
# y abre http://localhost:8000
```

## Desarrollo

Sin dependencias ni compilación (HTML, CSS y módulos JS). Pruebas:

```sh
npm test
```

- [docs/formato.md](docs/formato.md): formato del JSON y protocolo serie del firmware.
- `src/keycodes.js`: códigos de tecla y etiquetas legibles.
- `src/profile.js`: modelo del perfil y conversión al JSON del firmware.
- `src/serial.js`, `src/serial-panel.js`: conexión Web Serial y envío.
- `src/app.js`, `src/styles.css`: interfaz.
