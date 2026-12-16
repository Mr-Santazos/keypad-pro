# Keypad Pro

Configurador web para el Keypad Pro (RP2040, 12 teclas y 2 encoders con pulsación).
Permite crear y editar perfiles de macros y enviarlos al keypad por el puerto serie
desde el navegador (Web Serial, Chrome o Edge).

## Estado

1. ✅ Formato del perfil y tabla de teclas: [docs/formato.md](docs/formato.md), `src/`
2. ⏳ Interfaz visual del keypad y editor de perfiles
3. ⏳ Conexión Web Serial y envío del perfil

## Desarrollo

Sin dependencias ni compilación. Para las pruebas:

```sh
npm test
```
