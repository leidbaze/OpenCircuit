# ⚡ OpenCircuit

**OpenCircuit** es un simulador web educativo, modular y listo para funcionar sin conexión (*offline*) para el aprendizaje de electrónica básica, protoboards y programación de microcontroladores **Arduino UNO**.

---

## Características principales

* **Soporte Multi-Placa (Arduino UNO R3):** Añade múltiples placas Arduino UNO al tablero con gráficos vectoriales realistas, pines hembra interactivos (`D0–D13`, `A0–A5`, `5V`, `3.3V`, `GND`, `AREF`), botón físico `RESET`, LEDs SMD animados (`ON`, `L`, `TX`) y código C++ independiente para cada placa.
* **Soporte Multi-Protoboard:** Añade, mueve o elimina protoboards de 830 puntos. Al arrastrar una protoboard, todos los componentes insertados en ella se desplazan en bloque manteniendo sus conexiones.
* **Catálogo de Componentes con Rejilla de Precisión (`14px`):**
  * **LEDs** (rojo, verde, amarillo, azul) con polaridad realista, patas niveladas y alerta por falta de resistencia limitadora.
  * **Resistencias** configurables desde **1 Ω hasta 100 MΩ** con actualización dinámica de su código de colores de 4 bandas.
  * **Pulsadores táctiles** de 4 terminales con puenteo interno real.
  * **Potenciómetros** y **Fotorresistencias (LDR)** con controles deslizables en tiempo real.
  * **Buzzers piezoeléctricos** con síntesis de audio real mediante **Web Audio API** (`tone()` / `noTone()`).
* **Trazado Avanzado de Cables:**
  * Clic en un pin para iniciar, clics intermedios en el lienzo para crear codos/puntos de anclaje y clic en el destino para cerrar la conexión.
  * Doble clic sobre cualquier cable existente para insertar un nuevo punto de anclaje, arrastre de manijas para moldear la trayectoria y clic derecho para eliminar nodos o cables.
* **Usabilidad (10 Heurísticas de Nielsen):**
  * Barra de estado inferior (HUD) con indicador de tiempo de simulación, lectura en vivo del pin bajo el cursor y sugerencias contextuales.
  * Historial para **Deshacer (`Ctrl + Z`)**, botón **Centrar vista (`C`)** y modal de **Guía rápida (`? Ayuda`)**.
* **Motor de Ejecución Arduino C++ y Monitor Serie:** Intérprete asíncrono con soporte para `setup()`, `loop()`, `pinMode()`, `digitalWrite()`, `digitalRead()`, `analogRead()`, `analogWrite()`, `tone()`, `noTone()`, `delay()`, `millis()` y `Serial.print()`/`println()`.
* **Persistencia en JSON:** Exporta e importa prácticas completas (placas, protoboards, componentes, trazado de cables y código) en formato `.json`.

---

## Arquitectura del proyecto

```text
OpenCircuit/
├── index.html                      # Contenedor principal y estilos base
├── package.json                    # Configuración de Vite (ES Modules)
├── README.md                       # Documentación del proyecto
└── src/
    ├── main.js                     # Punto de entrada, presets educativos y orquestación
    ├── core/                       # Lógica pura de simulación (sin dependencias del DOM)
    │   ├── EventBus.js             # Sistema Pub/Sub para desacoplar módulos
    │   ├── CircuitGraph.js         # Topología eléctrica mediante Union-Find (Nets)
    │   ├── ElectricalSolver.js     # Evaluación de voltajes, PWM y detección de cortocircuitos
    │   └── SimulationClock.js      # Reloj maestro sincronizado (millis, micros)
    ├── mcu/                        # Emulación de microcontroladores
    │   ├── BoardInterface.js       # Clase base abstracta para tarjetas de desarrollo
    │   ├── ArduinoUno.js           # Definición de pines y capacidades del Arduino UNO
    │   ├── BoardManager.js         # Gestión de múltiples placas y sus sketches independientes
    │   └── interpreter/
    │       ├── CppTranspiler.js    # Transpilador de Arduino C++ a JS asíncrono seguro
    │       └── ArduinoAPI.js       # Bindings de funciones nativas de Arduino
    ├── components/                 # Catálogo extensible de componentes electrónicos
    │   ├── BaseComponent.js        # Contrato base (pines, evaluate, render, updateVisuals)
    │   ├── registry.js             # Registro central del catálogo
    │   ├── basic/
    │   │   ├── Led.js
    │   │   ├── Resistor.js
    │   │   └── PushButton.js
    │   ├── sensors/
    │   │   ├── Potentiometer.js
    │   │   └── LdrSensor.js
    │   └── actuators/
    │       └── PiezoBuzzer.js
    ├── canvas/                     # Capa de visualización e interacción SVG
    │   ├── WorkspaceSVG.js         # Lienzo principal, zoom, paneo y coordenadas de pines
    │   ├── ArduinoUnoView.js       # Renderizado vectorial realista del Arduino UNO R3
    │   ├── BreadboardView.js       # Renderizado de protoboard y enlaces internos
    │   ├── BreadboardManager.js    # Gestión multi-protoboard y movimiento en bloque
    │   ├── WireManager.js          # Cables con puntos de anclaje editables
    │   └── InteractionMgr.js       # Drag & drop, snapping a rejilla de 14px y rotación
    ├── ui/                         # Componentes de interfaz de usuario
    │   ├── Toolbar.js              # Controles de simulación, colores de cable y archivos
    │   ├── ComponentPalette.js     # Paleta con miniaturas SVG e Inspector de propiedades
    │   ├── CodeEditor.js           # Editor de código C++
    │   ├── SerialMonitor.js        # Consola de salida Serial y alertas
    │   └── UxEnhancements.js       # Barra HUD, historial Ctrl+Z, centrar vista y ayuda
    └── storage/
        └── ProjectSerializer.js    # Exportación e importación de proyectos en JSON