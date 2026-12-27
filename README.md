<div align="center">
  <img src="./assets/logo.png" alt="HextechDraft Logo" width="220" />
  <h1>HextechDraft</h1>
  <p><strong>Asistente de escritorio en tiempo real para League of Legends</strong></p>
  <p>
    Draft Inteligente · Counters · Importación de Runas y Builds · Scouting Automático LCU · Asesor en Vivo · Overlay In-Game
  </p>
</div>

---

## Descarga para Windows

Descarga el instalador oficial `.exe` desde la sección de [**Releases**](../../releases/latest) (`HextechDraft-Setup-1.0.0.exe`), instálalo y ábrelo junto a League of Legends. No requiere claves ni configuración previa.

---

## Funcionalidades principales

- **Sincronización en vivo con League of Legends (LCU API):** detecta automáticamente cuando el cliente de LoL está abierto, lee tu posición asignada, aliados y rivales durante la selección de campeones y actualiza toda la interfaz al instante.
- **Catálogo oficial de Riot Data Dragon:** detecta automáticamente el último parche de League of Legends y carga todos los campeones, runas, fragmentos, hechizos de invocador y objetos con sus iconos oficiales en español.
- **Mi Champion Pool y Recomendador de Picks:** guarda tus campeones favoritos por posición (`Top`, `Jungla`, `Mid`, `ADC`, `Support`) para priorizar tus mejores picks en el Top 3 y recibir sugerencias de **Top 3 Bans** para proteger tu pool.
- **Estrategia de línea y Guía de habilidades:** muestra veredicto del match-up, estilo recomendado, ventaja por fase (Early / Mid / Late), consejos tácticos, orden de los 3 primeros niveles y maxeo adaptado al rival.
- **Múltiples páginas de Runas + Importación en 1 clic:** 3 configuraciones seleccionables por campeón (*Estándar*, *Anti-Tanque / Agresiva* y *Defensiva*) con importación directa al cliente vía `/lol-perks/v1/pages`.
- **Builds Situacionales + Importar Set de Objetos:** genera Botas + Core + Situacionales adaptados a la composición enemiga (Anti-Curación, Anti-AD, Anti-AP, Anti-Tanque) y los importa directamente a tus Sets de Objetos de LoL.
- **Análisis de Composición 5v5:** barras comparativas de balance AD/AP, Control de Masas (CC) y Frontline con alertas críticas del draft.
- **Scouting Automático vía LCU (sin API Key):** consulta rango e historial reciente directamente desde el cliente local para detectar `OTP`, `Rachas de victorias`, `Tilted` y posibles `Autofill`.
- **Asesor de Siguiente Objeto en Tiempo Real:** conectado a la **Live Client Data API (`127.0.0.1:2999`)**, analiza cada 4.5s tu oro, inventario y los objetos/KDA enemigos para recomendarte tu siguiente compra exacta.
- **Overlay In-Game (`F8`) y Modo Compacto:** HUD flotante transparente y *click-through* activable con **`F8`** (configurable en Ajustes entre `F8`, `Insert`, `F9` y `Ctrl+Shift+H`), además de Modo Compacto lateral y opción *Siempre visible*.

> **Consejo para el Overlay In-Game:** configura League of Legends en **Ajustes de Vídeo → Modo de pantalla: Sin bordes (Borderless)** para ver el HUD flotante por encima del juego al pulsar `F8`.

---

## Stack tecnológico

- **Frontend:** React 19, TypeScript, Vite 7, Tailwind CSS v4, Lucide Icons
- **Escritorio e integraciones locales:** Electron, LCU API (League Client Update), Live Client Data API (`:2999`), Riot Data Dragon CDN
- **Empaquetado:** `electron-builder` (NSIS para Windows x64)

---

## Desarrollo local

```bash
# 1. Instalar dependencias
npm install

# 2. Modo desarrollo web
npm run dev

# 3. Modo escritorio (compila y abre Electron)
npm run electron:start

# 4. Generar instalador .exe + latest.yml para Windows en /release
npm run dist:win

# 5. Publicar nueva versión (compila y sube .exe + .blockmap + latest.yml a GitHub Releases)
npm run release          # publica la versión actual de package.json
npm run release -- patch # sube versión (ej. 1.0.0 -> 1.0.1), compila y publica
```

---

## Licencia y aviso legal

Distribuido bajo licencia **MIT**. Consulta el archivo [LICENSE](./LICENSE).

*HextechDraft no está respaldado por Riot Games ni refleja las opiniones de Riot Games ni de nadie involucrado oficialmente en la producción o gestión de propiedades de Riot Games. Riot Games y League of Legends son marcas comerciales o marcas registradas de Riot Games, Inc.*
