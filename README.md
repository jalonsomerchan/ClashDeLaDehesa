# Clash de la Dehesa

Juego de cartas contra IA en español. Requiere Node 24, npm y un navegador con WebGL. El progreso se almacena en IndexedDB por dispositivo y origen. Borrar los datos del sitio elimina la campaña y los mazos.

## Desarrollo

```sh
npm ci
npm run dev
```

El libro abre el tutorial. Arrastra una carta o tócala y luego toca la zona de despliegue. El entrenamiento dispone de todas las arenas y cartas y tiene mazo independiente. La campaña abre una arena cada cinco niveles superados y concede cartas al superar los niveles indicados en la colección. Repetir un nivel no avanza la ruta. Ganar una partida rápida o de campaña concede trofeos.

## Comprobaciones

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run preview
```

Playwright usa la compilación de producción del directorio dist. Comprueba ratón, pantalla táctil emulada, edición del mazo y arranque sin red tras instalar el service worker. Para actualizar la PWA cierra todas las pestañas de la versión anterior tras descargar la nueva. No se fuerza la recarga de una partida.

## Código

- src/data.ts define cifras, cartas, progresión, perfiles y rivales. Los identificadores son índices persistentes del atlas. Conserva su orden al cambiar el catálogo.
- src/engine.ts ejecuta Game.step a 30 Hz sobre un campo de 400 × 600. El jugador ocupa el lado 0. Para reproducir una partida conserva ambos mazos y la lista ordenada de comandos por paso.
- src/ai.ts emite los mismos comandos que la interfaz. Las decisiones dependen del reloj de simulación.
- src/render.ts controla PixiJS y los efectos. Los atlas de public usan celdas de 192 píxeles. Las animaciones se calculan sobre los sprites en tiempo de ejecución.
- src/store.ts contiene Zustand, Dexie y Howler. App.tsx y Battle.tsx gestionan menús, entradas y presentación.
- Para un comportamiento de carta nuevo, implementa su efecto en el motor y añade pruebas. Los parámetros de los comportamientos existentes están en data.ts.

## GitHub Pages

Configura el repositorio de destino con GitHub Actions como fuente de Pages. Selecciona el dominio personalizado clashdeladehesa.alon.one en Pages y dirige el CNAME DNS de clashdeladehesa al host de Pages de la cuenta propietaria (nombre-de-cuenta.github.io). Activa HTTPS al emitirse el certificado. El dominio requiere servir la aplicación en la raíz.

Al subir master, .github/workflows/pages.yml ejecuta las pruebas, construye la PWA y publica dist. El archivo public/CNAME se incluye en la salida. No hay servidor de juego, telemetría ni dependencias de red en tiempo de ejecución.
