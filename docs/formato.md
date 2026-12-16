# Formato del perfil y protocolo serie

Resumen de cómo el firmware `Keypad_Pro_Micro_RP2040` lee los perfiles, sacado de
`filesystem.h`, `keypad.h`, `encoder.h` y `menu.h`. El código de la web que lo
implementa está en [`src/profile.js`](../src/profile.js) y [`src/keycodes.js`](../src/keycodes.js).

## Distribución física

```
              Teclas
            0 -- 1 -- 2
            3 -- 4 -- 5
  Enc 0     6 -- 7 -- 8     Enc 1
            9 -- 10 - 11
```

El índice de `key[]` sigue este orden (fila a fila, de izquierda a derecha).
`encoder[0]` es el de la izquierda y `encoder[1]` el de la derecha.

## Perfiles

| `number` | Archivo en la flash | En la web |
|---|---|---|
| 0–4 | `profile0.json` … `profile4.json` | Perfil 1 … Perfil 5 |
| 5 | `mouse.json` | Ratón |

`name` se copia a `char name[20]`: **máximo 19 caracteres ASCII**.

## Campos de cada tecla (`key[i]`)

| Campo | Uso |
|---|---|
| `cmd_enabled[4]` | Qué posiciones de `cmds` se pulsan. |
| `cmds[4]` | Códigos de tecla (ver abajo). Al pulsar la tecla física se hace `Keyboard.press()` de todas las posiciones habilitadas a la vez, y se sueltan al levantarla. Por eso una tecla es **una combinación de hasta 4 teclas simultáneas** (p. ej. Ctrl + C), no una secuencia. |
| `color[3]` | RGB del LED bajo la tecla. |
| `pressed`, `press_key` | Estado interno. La web siempre envía `false`. |
| `comment` | Solo informativo (índice). |

## Campos de cada encoder (`encoder[i]`)

| Campo | Uso |
|---|---|
| `switch_cmd_enabled[4]` / `switch_cmds[4]` | Combinación al pulsar el encoder. |
| `clockwise_cmd_enabled[4]` / `clockwise_cmds[4]` | Combinación al girar a la derecha (se pulsa y suelta en cada paso). |
| `counterclockwise_cmd_enabled[4]` / `counterclockwise_cmds[4]` | Combinación al girar a la izquierda. |
| `color[4][3]` | RGB de los 4 LEDs del encoder. |
| `numCmd[3]`, `pressed`, `press_key` | El firmware los lee pero no los usa. La web envía `false`. |

### Limitaciones del firmware actual (no se van a cambiar por ahora)

- **Pulsar el encoder 0 (izquierdo) abre el menú del keypad**, así que su
  `switch_cmds` nunca se envía al PC. La web lo mostrará como no disponible.
- Los encoders solo envían sus combinaciones cuando el keypad está en la pantalla
  de reposo; dentro del menú sirven para navegar.

## Nombres descriptivos (solo en la web)

La web añade campos opcionales con un nombre para cada acción, p. ej. "Copiar":
`label` en cada tecla y `switch_label`, `clockwise_label`, `counterclockwise_label`
en cada encoder (máx. 24 caracteres). El firmware no los lee. Se guardan en el
navegador y en los JSON exportados, pero **no se envían al keypad** para no alargar
el envío ni ocupar más memoria del `StaticJsonDocument`.

## Códigos de tecla (`cmds`)

Cada valor es el byte que recibe `Keyboard.press()` de Arduino:

- `0`: nada.
- `128–135`: modificadores (Ctrl, Shift, Alt, Win, izquierdos y derechos).
- `176–218`: Intro, Esc, Retroceso, Tab, flechas, Inicio/Fin, Re/Av Pág, Insert, Supr, Bloq Mayús, F1–F12.
- `32–126`: caracteres ASCII.

Arduino traduce los caracteres a la **posición** de la tecla en un teclado US, y es
el PC quien decide qué carácter sale según su distribución. Por eso la web:

- Solo ofrece letras, números y los símbolos que no llevan Shift, y para un símbolo
  con Shift se combina Shift + la tecla base.
- Tiene un selector de distribución del PC (español por defecto) para que las
  etiquetas coincidan con lo que realmente se escribe. Por ejemplo, el código `59`
  (`;` en US) aparece como **ñ** en un PC en español.

### Multimedia

Desde el firmware v2 los códigos **14 a 25** de `cmds` están reservados para teclas
multimedia reales (HID Consumer Control). `pressCmd()` en `keypad.h` los envía con
`Keyboard.consumerPress()` y no hace falta ningún script en el PC:

| Código | Acción | Código | Acción |
|---|---|---|---|
| 14 | Reproducir / Pausa | 20 | Bajar volumen |
| 15 | Detener | 21 | Navegador: Inicio |
| 16 | Pista anterior | 22 | Navegador: Buscar |
| 17 | Pista siguiente | 23 | Navegador: Favoritos |
| 18 | Silenciar | 24 | Navegador: Recargar |
| 19 | Subir volumen | 25 | Navegador: Detener |

Con el firmware antiguo no había teclas multimedia: el script `Media.ahk` convertía
**Ctrl + Shift + F1…F12** en esas acciones. La web sigue reconociendo esos atajos en
perfiles viejos y los marca como «(Media.ahk)» para que se puedan cambiar.

## Envío por puerto serie

- Velocidad: **115200 baudios** (en USB CDC no afecta, pero se usa el mismo valor).
- En el keypad: Menú → **Update**. Al entrar, el firmware escribe `@` por el puerto
  serie; la web puede usarlo para indicar que el keypad está listo.
- La web envía el perfil como **JSON compacto, de una vez y sin salto de línea**.
  El firmware lee caracteres mientras haya datos (`delay(10)` entre cada uno) y los
  pasa a `StaticJsonDocument<8192>`. Un perfil compacto ocupa unos 2,3 KB, así que la
  lectura tarda del orden de **20–25 segundos**; la web lo mostrará con una barra
  de espera.
- Respuestas:
  - Éxito: una línea `#` seguida de `Datos guardados en profileN.json`.
  - Error de formato: `deserializeJson() failed: …`.
  - Error de escritura: `Error al abrir profileN.json para escritura`.
- El keypad sigue en modo Update tras guardar, así que se pueden enviar varios
  perfiles seguidos. Se sale pulsando el encoder 0.
