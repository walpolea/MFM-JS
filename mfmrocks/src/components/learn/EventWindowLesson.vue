<template>
  <div class="lesson-shell">
    <section class="scenario-bar">
      <div class="scenario-tabs" role="tablist" aria-label="EventWindow scenarios">
        <button
          v-for="scenario in scenarios"
          :key="scenario.id"
          type="button"
          class="scenario-tab"
          :class="{ active: activeScenario.id === scenario.id }"
          @click="loadScenario(scenario.id)"
        >
          {{ scenario.title }}
        </button>
      </div>
      <p class="scenario-summary">{{ activeScenario.summary }}</p>
    </section>

    <div class="lesson-workspace">
      <div class="stage-column">
        <div class="canvas-frame">
          <canvas
            ref="canvasEl"
            class="lesson-canvas"
            tabindex="0"
            role="application"
            aria-label="EventWindow simulation grid. Use arrow keys to select a cell, and Enter or Space to step or paint it."
            :width="canvasPixelWidth"
            :height="canvasPixelHeight"
            :style="{ width: `${canvasCssWidth}px`, height: `${canvasCssHeight}px` }"
            @pointerdown="handlePointerDown"
            @pointermove="handlePointerMove"
            @pointerup="pointerDown = false"
            @pointerleave="pointerDown = false"
            @dblclick="handleDoubleClick"
            @keydown="handleCanvasKeydown"
          ></canvas>
        </div>

        <div class="controls-bar">
          <button type="button" class="btn primary" @click="stepActive">Step Active</button>
          <button type="button" class="btn" @click="stepAnySite">Step Any Site</button>
          <button type="button" class="btn" :disabled="!inspectedCoord" @click="stepSelected">
            Step ({{ inspectedCoord?.x ?? "-" }},{{ inspectedCoord?.y ?? "-" }})
          </button>
          <button type="button" class="btn" :class="{ running: isRunning }" @click="toggleRun">
            {{ isRunning ? "Pause" : "Run" }}
          </button>
          <button type="button" class="btn" @click="resetScenario">Reset</button>
          <span class="tick-badge">Tick {{ tick }}</span>
        </div>

        <div class="toolbar-row">
          <div class="tool-group">
            <span class="tool-label">Click mode:</span>
            <button
              type="button"
              class="chip"
              :class="{ active: interactionMode === 'inspect' }"
              @click="interactionMode = 'inspect'"
            >
              Inspect / Step
            </button>
            <button
              type="button"
              class="chip"
              :class="{ active: interactionMode === 'paint' }"
              @click="interactionMode = 'paint'"
            >
              Paint
            </button>
          </div>

          <div v-if="interactionMode === 'paint'" class="tool-group palette">
            <button
              v-for="item in paletteItems"
              :key="item.name"
              type="button"
              class="chip palette-chip"
              :class="{ active: paintType === item.name }"
              @click="paintType = item.name"
            >
              <span class="swatch" :style="{ backgroundColor: item.hex }"></span>
              {{ item.name }}
            </button>
          </div>
        </div>

        <div class="toolbar-row">
          <label class="checkbox-label">
            <input v-model="showEventWindow" type="checkbox" />
            <span>Show EventWindow layers</span>
          </label>
          <label class="checkbox-label">
            <input v-model="showIndices" type="checkbox" :disabled="!showEventWindow" />
            <span>Show EW indices (0–40)</span>
          </label>
          <div class="seed-group">
            <label for="seed-input">Seed:</label>
            <input
              id="seed-input"
              v-model="seedInput"
              type="text"
              class="seed-input"
              @change="applySeedAndReset"
            />
            <button type="button" class="chip" @click="randomizeSeed">New Seed</button>
          </div>
        </div>
      </div>

      <aside class="inspector-column">
        <section class="panel-card">
          <h2>Last Event</h2>
          <template v-if="lastEvent">
            <div class="event-meta">
              <span class="meta-pill">Tick #{{ lastEvent.tick }}</span>
              <span class="meta-pill">Origin ({{ lastEvent.origin.x }},{{ lastEvent.origin.y }})</span>
              <span class="meta-pill">{{ lastEvent.originTypeBefore }}</span>
            </div>
            <p class="event-explanation">{{ lastEvent.explanation }}</p>
            <div class="op-badges">
              <span v-if="lastEvent.operations.length === 0" class="op-badge noop">no-op</span>
              <span
                v-for="(op, idx) in lastEvent.operations"
                :key="idx"
                class="op-badge"
                :class="op.kind"
              >
                {{ op.kind }}
                <template v-if="op.from">
                  ({{ op.from.x }},{{ op.from.y }}) -> ({{ op.to.x }},{{ op.to.y }})
                </template>
                <template v-else>
                  ({{ op.to.x }},{{ op.to.y }})
                </template>
              </span>
            </div>
          </template>
          <p v-else class="muted">
            Click <strong>Step Active</strong> or double-click any cell to run a single MFM event.
          </p>
        </section>

        <section v-if="inspection" class="panel-card">
          <h2>EventWindow at ({{ inspection.origin.x }},{{ inspection.origin.y }})</h2>
          <div class="stats-grid">
            <div class="stat-item">
              <span class="stat-label">Origin Atom</span>
              <span class="stat-value">{{ inspection.originType }}</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Valid Sites</span>
              <span class="stat-value">{{ inspection.validSites }} / 41</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Edge-Clipped</span>
              <span class="stat-value">{{ inspection.clippedSites }}</span>
            </div>
          </div>

          <p class="sight-callout" :class="{ visible: inspection.beaconsInWindow.length > 0 }">
            <template v-if="inspection.beaconsInWindow.length > 0">
              BEACON visible inside EventWindow:
              <span
                v-for="(b, idx) in inspection.beaconsInWindow"
                :key="b.index"
              >
                {{ idx > 0 ? ", " : "" }}({{ b.coord.x }},{{ b.coord.y }}) at EW #{{ b.index }} (Layer {{ b.layer }})
              </span>
            </template>
            <template v-else>
              No BEACON inside Manhattan distance 4 from ({{ inspection.origin.x }},{{ inspection.origin.y }}).
            </template>
          </p>

          <div class="layer-legend">
            <span><i class="dot l0"></i>Origin (0)</span>
            <span><i class="dot l1"></i>L1 (1–4)</span>
            <span><i class="dot l2"></i>L2 (5–12)</span>
            <span><i class="dot l3"></i>L3 (13–24)</span>
            <span><i class="dot l4"></i>L4 (25–40)</span>
          </div>
        </section>

        <section class="panel-card">
          <h2>Event History</h2>
          <ul v-if="eventHistory.length > 0" class="history-list">
            <li
              v-for="ev in eventHistory"
              :key="ev.tick"
              class="history-item"
              :class="{ active: lastEvent?.tick === ev.tick }"
              @click="focusEvent(ev)"
            >
              <span class="history-tick">#{{ ev.tick }}</span>
              <span class="history-text">{{ ev.explanation }}</span>
            </li>
          </ul>
          <p v-else class="muted">No events recorded yet.</p>
        </section>

        <section class="panel-card">
          <h2>Bespoke Physics Set</h2>
          <ul class="physics-list">
            <li v-for="doc in physicsDocs" :key="doc.type" class="physics-item">
              <strong>{{ doc.type }}</strong> — {{ doc.summary }}
              <span v-if="doc.rule" class="physics-rule">{{ doc.rule }}</span>
            </li>
          </ul>
        </section>
      </aside>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  Empty,
  EventWindow,
  SeededRandomSource,
  SimulationController,
  createTileFromSnapshot,
  type EWIndex,
  type ICoordinate,
  type SimulationEvent,
} from "mfm-js";
import {
  EVENT_WINDOW_PHYSICS,
  EVENT_WINDOW_REGISTRY,
  EVENT_WINDOW_SCENARIOS,
  getLayerForIndex,
  inspectEventWindow,
  type EventWindowInspection,
  type LessonScenario,
} from "./eventWindowPhysics";

const CELL_SIZE = 44;
const GRID_WIDTH = 13;
const GRID_HEIGHT = 11;
const canvasCssWidth = GRID_WIDTH * CELL_SIZE;
const canvasCssHeight = GRID_HEIGHT * CELL_SIZE;

const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1;
const canvasPixelWidth = canvasCssWidth * dpr;
const canvasPixelHeight = canvasCssHeight * dpr;

const scenarios = EVENT_WINDOW_SCENARIOS;
const physicsDocs = EVENT_WINDOW_PHYSICS.documentation ?? [];

const activeScenario = ref<LessonScenario>(scenarios[0]);
const seedInput = ref<string>(scenarios[0].seed);
const interactionMode = ref<"inspect" | "paint">("inspect");
const paintType = ref<string>("SEEKER");
const showEventWindow = ref<boolean>(true);
const showIndices = ref<boolean>(false);
const pointerDown = ref<boolean>(false);

const tick = ref<number>(0);
const isRunning = ref<boolean>(false);
const lastEvent = ref<SimulationEvent | null>(null);
const eventHistory = ref<SimulationEvent[]>([]);
const inspectedCoord = ref<ICoordinate | null>({ ...scenarios[0].defaultInspect });
const inspection = ref<EventWindowInspection | null>(null);

const canvasEl = ref<HTMLCanvasElement | null>(null);

let controller: SimulationController;
let runTimer: number | null = null;

const colorToHex = (color: number = 0x2a2a2a): string =>
  `#${color.toString(16).padStart(6, "0")}`;

const paletteItems = computed(() => [
  ...EVENT_WINDOW_PHYSICS.elements.map((el) => ({
    name: el.name,
    hex: colorToHex(el.color),
  })),
  { name: "EMPTY", hex: colorToHex(Empty.CREATE.TYPE.color) },
]);

const createControllerForScenario = (scenario: LessonScenario, seed: string) => {
  const random = new SeededRandomSource(seed);
  const tile = createTileFromSnapshot(scenario.snapshot, EVENT_WINDOW_REGISTRY, random);
  return new SimulationController(tile, {
    random,
    registry: EVENT_WINDOW_REGISTRY,
  });
};

const refreshInspection = () => {
  if (!controller || !inspectedCoord.value) {
    inspection.value = null;
    return;
  }
  inspection.value = inspectEventWindow(controller.tile, inspectedCoord.value);
};

const recordEvent = (ev: SimulationEvent | null) => {
  if (!ev) return;
  tick.value = controller.tick;
  lastEvent.value = ev;
  inspectedCoord.value = { ...ev.origin };
  eventHistory.value = [ev, ...eventHistory.value].slice(0, 25);
  refreshInspection();
  draw();
};

const stopRunLoop = () => {
  isRunning.value = false;
  if (controller) controller.pause();
  if (runTimer !== null) {
    window.clearInterval(runTimer);
    runTimer = null;
  }
};

const loadScenario = (scenarioId: string) => {
  stopRunLoop();
  const next = scenarios.find((s) => s.id === scenarioId) ?? scenarios[0];
  activeScenario.value = next;
  seedInput.value = next.seed;
  controller = createControllerForScenario(next, next.seed);
  tick.value = 0;
  lastEvent.value = null;
  eventHistory.value = [];
  inspectedCoord.value = { ...next.defaultInspect };
  refreshInspection();
  draw();
};

const resetScenario = () => {
  stopRunLoop();
  const seed = seedInput.value.trim() || activeScenario.value.seed;
  controller.reset(activeScenario.value.snapshot, new SeededRandomSource(seed));
  tick.value = 0;
  lastEvent.value = null;
  eventHistory.value = [];
  inspectedCoord.value = { ...activeScenario.value.defaultInspect };
  refreshInspection();
  draw();
};

const applySeedAndReset = () => {
  resetScenario();
};

const randomizeSeed = () => {
  seedInput.value = `seed-${Math.floor(Math.random() * 10000)}`;
  resetScenario();
};

const stepActive = () => {
  const ev = controller.stepNextActive();
  recordEvent(ev);
};

const stepAnySite = () => {
  const [ev] = controller.step(1);
  recordEvent(ev ?? null);
};

const stepSelected = () => {
  if (!inspectedCoord.value) return;
  const ev = controller.stepAt(inspectedCoord.value);
  recordEvent(ev);
};

const toggleRun = () => {
  if (isRunning.value) {
    stopRunLoop();
    return;
  }
  isRunning.value = true;
  controller.run();
  runTimer = window.setInterval(() => {
    const ev = controller.stepNextActive();
    if (!ev) {
      stopRunLoop();
      return;
    }
    recordEvent(ev);
  }, 350);
};

const focusEvent = (ev: SimulationEvent) => {
  lastEvent.value = ev;
  inspectedCoord.value = { ...ev.origin };
  refreshInspection();
  draw();
};

const coordFromPointer = (e: PointerEvent | MouseEvent): ICoordinate | null => {
  const canvas = canvasEl.value;
  if (!canvas) return null;
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((((e.clientX - rect.left) / rect.width) * canvasCssWidth) / CELL_SIZE);
  const y = Math.floor((((e.clientY - rect.top) / rect.height) * canvasCssHeight) / CELL_SIZE);
  if (x < 0 || y < 0 || x >= controller.tile.width || y >= controller.tile.height) return null;
  return { x, y };
};

const paintAt = (coord: ICoordinate) => {
  const site = controller.tile.getSiteByCoordinate(coord);
  const elementType = EVENT_WINDOW_REGISTRY.getType(paintType.value);
  if (!site || !elementType?.CREATE) return;
  site.atom = elementType.CREATE();
  inspectedCoord.value = { ...coord };
  refreshInspection();
  draw();
};

const handlePointerDown = (e: PointerEvent) => {
  const coord = coordFromPointer(e);
  if (!coord) return;
  pointerDown.value = true;
  if (interactionMode.value === "paint") {
    paintAt(coord);
  } else {
    inspectedCoord.value = coord;
    refreshInspection();
    draw();
  }
};

const handlePointerMove = (e: PointerEvent) => {
  if (!pointerDown.value || interactionMode.value !== "paint") return;
  const coord = coordFromPointer(e);
  if (coord) paintAt(coord);
};

const handleDoubleClick = (e: MouseEvent) => {
  if (interactionMode.value !== "inspect") return;
  const coord = coordFromPointer(e);
  if (!coord) return;
  inspectedCoord.value = coord;
  stepSelected();
};

const handleCanvasKeydown = (e: KeyboardEvent) => {
  if (!controller) return;
  const current = inspectedCoord.value ?? { x: 0, y: 0 };
  let dx = 0;
  let dy = 0;

  switch (e.key) {
    case "ArrowLeft":
      dx = -1;
      break;
    case "ArrowRight":
      dx = 1;
      break;
    case "ArrowUp":
      dy = -1;
      break;
    case "ArrowDown":
      dy = 1;
      break;
    case "Enter":
    case " ":
      e.preventDefault();
      if (interactionMode.value === "paint") {
        paintAt(current);
      } else {
        inspectedCoord.value = { ...current };
        stepSelected();
      }
      return;
    default:
      return;
  }

  e.preventDefault();
  const nextX = Math.max(0, Math.min(controller.tile.width - 1, current.x + dx));
  const nextY = Math.max(0, Math.min(controller.tile.height - 1, current.y + dy));
  inspectedCoord.value = { x: nextX, y: nextY };
  refreshInspection();
  draw();
};

const LAYER_FILLS: Record<number, string> = {
  1: "rgba(34, 211, 238, 0.24)",
  2: "rgba(56, 189, 248, 0.16)",
  3: "rgba(99, 102, 241, 0.14)",
  4: "rgba(168, 85, 247, 0.12)",
};

const LAYER_STROKES: Record<number, string> = {
  1: "rgba(34, 211, 238, 0.7)",
  2: "rgba(56, 189, 248, 0.45)",
  3: "rgba(129, 140, 248, 0.35)",
  4: "rgba(192, 132, 252, 0.32)",
};

const drawArrow = (
  ctx: CanvasRenderingContext2D,
  from: ICoordinate,
  to: ICoordinate,
  color: string
) => {
  const x1 = (from.x + 0.5) * CELL_SIZE;
  const y1 = (from.y + 0.5) * CELL_SIZE;
  const x2 = (to.x + 0.5) * CELL_SIZE;
  const y2 = (to.y + 0.5) * CELL_SIZE;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = 9;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
};

const draw = () => {
  const canvas = canvasEl.value;
  if (!canvas || !controller) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.save();
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = "#18181b";
  ctx.fillRect(0, 0, canvasCssWidth, canvasCssHeight);

  // 1. Draw atom cells
  const tile = controller.tile;
  for (let y = 0; y < tile.height; y++) {
    for (let x = 0; x < tile.width; x++) {
      const site = tile.getSiteByXY(x, y);
      const atom = site.atom;
      const px = x * CELL_SIZE;
      const py = y * CELL_SIZE;

      ctx.fillStyle = atom.isCore("EMPTY") ? "#22242a" : colorToHex(atom.state.color);
      ctx.fillRect(px + 1, py + 1, CELL_SIZE - 2, CELL_SIZE - 2);

      ctx.strokeStyle = "#31343d";
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, CELL_SIZE - 1, CELL_SIZE - 1);

      if (!atom.isCore("EMPTY")) {
        const label = atom.TYPE.symbol ?? atom.TYPE.name.slice(0, 3);
        ctx.fillStyle = "#09090b";
        ctx.font = "bold 11px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, px + CELL_SIZE / 2, py + CELL_SIZE / 2);
      }
    }
  }

  // 2. Draw EventWindow layer overlay around inspected/active origin
  if (showEventWindow.value && inspectedCoord.value) {
    const originSite = tile.getSiteByCoordinate(inspectedCoord.value);
    if (originSite) {
      for (let i = 1; i < EventWindow.WINDOW_OFFSETS.length; i++) {
        const idx = i as EWIndex;
        const neighbor = originSite.ew.getSite(idx);
        if (!neighbor) continue;

        const layer = getLayerForIndex(idx);
        const { x, y } = neighbor.location.coordinate;
        const px = x * CELL_SIZE;
        const py = y * CELL_SIZE;

        ctx.fillStyle = LAYER_FILLS[layer];
        ctx.fillRect(px + 2, py + 2, CELL_SIZE - 4, CELL_SIZE - 4);

        ctx.strokeStyle = LAYER_STROKES[layer];
        ctx.lineWidth = 1.25;
        ctx.strokeRect(px + 2.5, py + 2.5, CELL_SIZE - 5, CELL_SIZE - 5);

        if (showIndices.value) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
          ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillText(String(idx), px + 4, py + 3);
        }
      }

      // Highlight Origin cell (index 0)
      const ox = inspectedCoord.value.x * CELL_SIZE;
      const oy = inspectedCoord.value.y * CELL_SIZE;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ox + 2, oy + 2, CELL_SIZE - 4, CELL_SIZE - 4);

      if (showIndices.value) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 10px ui-monospace, SFMono-Regular, Menlo, monospace";
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText("0", ox + 4, oy + 3);
      }
    }
  }

  // 3. Draw operation overlays for the last stepped event
  if (lastEvent.value) {
    for (const op of lastEvent.value.operations) {
      const tx = op.to.x * CELL_SIZE;
      const ty = op.to.y * CELL_SIZE;

      if (op.kind === "swap" || op.kind === "move") {
        ctx.strokeStyle = "#4ade80";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tx + 3, ty + 3, CELL_SIZE - 6, CELL_SIZE - 6);
        if (op.from) {
          drawArrow(ctx, op.from, op.to, "#4ade80");
        }
      } else if (op.kind === "mutate" || op.kind === "replace") {
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tx + 3, ty + 3, CELL_SIZE - 6, CELL_SIZE - 6);
      } else if (op.kind === "destroy") {
        ctx.save();
        ctx.strokeStyle = "#fb7185";
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 2.5;
        ctx.strokeRect(tx + 3, ty + 3, CELL_SIZE - 6, CELL_SIZE - 6);
        ctx.restore();
      }
    }
  }

  ctx.restore();
};

watch([showEventWindow, showIndices], () => draw());

onMounted(() => {
  controller = createControllerForScenario(activeScenario.value, seedInput.value);
  refreshInspection();
  draw();
});

onBeforeUnmount(() => {
  stopRunLoop();
});
</script>

<style scoped lang="scss">
.lesson-shell {
  width: 100%;
  max-width: 1120px;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.scenario-bar {
  background: #1b1d22;
  border: 1px solid #323640;
  border-radius: 10px;
  padding: 1rem 1.25rem;
}

.scenario-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.scenario-tab {
  background: #272a33;
  color: #e4e4e7;
  border: 1px solid #3b404d;
  border-radius: 6px;
  padding: 0.45rem 0.85rem;
  cursor: pointer;
  font-size: 0.9rem;

  &.active {
    background: #e1325e;
    border-color: #e1325e;
    color: #fff;
    font-weight: 600;
  }
}

.scenario-summary {
  margin: 0;
  color: #d4d4d8;
  line-height: 1.5;
  font-size: 0.95rem;
}

.lesson-workspace {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1.25rem;
  align-items: start;

  @media (max-width: 960px) {
    grid-template-columns: 1fr;
  }
}

.stage-column {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.canvas-frame {
  background: #121317;
  border: 1px solid #323640;
  border-radius: 10px;
  padding: 10px;
  width: fit-content;
  max-width: 100%;
  overflow-x: auto;
}

.lesson-canvas {
  display: block;
  cursor: pointer;
  touch-action: none;
  border-radius: 4px;

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 3px;
  }
}

.controls-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.btn {
  background: #2a2e38;
  color: #f4f4f5;
  border: 1px solid #3f4554;
  border-radius: 6px;
  padding: 0.5rem 0.85rem;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;

  &:hover:not(:disabled) {
    background: #353a47;
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  &.primary {
    background: #e1325e;
    border-color: #e1325e;
    color: #fff;

    &:hover {
      background: #c9264f;
    }
  }

  &.running {
    background: #0f766e;
    border-color: #14b8a6;
  }
}

.tick-badge {
  margin-left: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem;
  background: #181a20;
  border: 1px solid #323640;
  border-radius: 999px;
  padding: 0.3rem 0.7rem;
  color: #a1a1aa;
}

.toolbar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem 1rem;
  background: #1b1d22;
  border: 1px solid #323640;
  border-radius: 8px;
  padding: 0.65rem 0.9rem;
  font-size: 0.86rem;
}

.tool-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.tool-label {
  color: #a1a1aa;
  margin-right: 0.15rem;
}

.chip {
  background: #272a33;
  color: #e4e4e7;
  border: 1px solid #3b404d;
  border-radius: 6px;
  padding: 0.3rem 0.6rem;
  font-size: 0.82rem;
  cursor: pointer;

  &.active {
    background: #334155;
    border-color: #38bdf8;
    color: #fff;
  }
}

.palette-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.swatch {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  border: 1px solid rgba(255, 255, 255, 0.25);
}

.checkbox-label {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  color: #e4e4e7;
}

.seed-group {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  margin-left: auto;
}

.seed-input {
  width: 110px;
  background: #121317;
  color: #f4f4f5;
  border: 1px solid #3b404d;
  border-radius: 5px;
  padding: 0.28rem 0.5rem;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.82rem;
}

.inspector-column {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
}

.panel-card {
  background: #1b1d22;
  border: 1px solid #323640;
  border-radius: 10px;
  padding: 1rem 1.15rem;

  h2 {
    margin: 0 0 0.65rem;
    font-size: 0.95rem;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: #a1a1aa;
  }
}

.event-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-bottom: 0.6rem;
}

.meta-pill {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.78rem;
  background: #272a33;
  border: 1px solid #3b404d;
  border-radius: 5px;
  padding: 0.2rem 0.5rem;
  color: #e4e4e7;
}

.event-explanation {
  margin: 0 0 0.65rem;
  font-size: 0.95rem;
  line-height: 1.45;
  color: #fafafa;
}

.op-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.op-badge {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.78rem;
  border-radius: 5px;
  padding: 0.2rem 0.5rem;
  border: 1px solid transparent;

  &.swap,
  &.move {
    background: rgba(74, 222, 128, 0.14);
    border-color: rgba(74, 222, 128, 0.45);
    color: #86efac;
  }

  &.mutate,
  &.replace {
    background: rgba(244, 63, 94, 0.14);
    border-color: rgba(244, 63, 94, 0.45);
    color: #fda4af;
  }

  &.destroy {
    background: rgba(251, 113, 133, 0.14);
    border-color: rgba(251, 113, 133, 0.5);
    color: #fecdd3;
  }

  &.noop {
    background: rgba(161, 161, 170, 0.12);
    border-color: rgba(161, 161, 170, 0.3);
    color: #a1a1aa;
  }
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
  margin-bottom: 0.75rem;
}

.stat-item {
  background: #14161a;
  border: 1px solid #2b2f3a;
  border-radius: 6px;
  padding: 0.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.stat-label {
  font-size: 0.74rem;
  color: #a1a1aa;
}

.stat-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.92rem;
  font-weight: 600;
  color: #f4f4f5;
}

.sight-callout {
  margin: 0 0 0.75rem;
  padding: 0.55rem 0.7rem;
  border-radius: 6px;
  font-size: 0.85rem;
  line-height: 1.4;
  background: #23262f;
  color: #d4d4d8;

  &.visible {
    background: rgba(245, 158, 11, 0.14);
    border: 1px solid rgba(245, 158, 11, 0.45);
    color: #fde68a;
  }
}

.layer-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 0.9rem;
  font-size: 0.78rem;
  color: #a1a1aa;

  span {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
  }
}

.dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  display: inline-block;

  &.l0 {
    border: 2px solid #ffffff;
  }
  &.l1 {
    background: rgba(34, 211, 238, 0.5);
  }
  &.l2 {
    background: rgba(56, 189, 248, 0.4);
  }
  &.l3 {
    background: rgba(99, 102, 241, 0.4);
  }
  &.l4 {
    background: rgba(168, 85, 247, 0.4);
  }
}

.history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 185px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.history-item {
  display: flex;
  gap: 0.5rem;
  font-size: 0.82rem;
  padding: 0.4rem 0.55rem;
  border-radius: 5px;
  background: #15171c;
  border: 1px solid transparent;
  cursor: pointer;
  color: #d4d4d8;

  &:hover {
    border-color: #3b404d;
  }

  &.active {
    border-color: #e1325e;
    background: #231922;
  }
}

.history-tick {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  color: #71717a;
  flex-shrink: 0;
}

.physics-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  font-size: 0.84rem;
  line-height: 1.4;
  color: #d4d4d8;
}

.physics-rule {
  display: block;
  color: #a1a1aa;
  font-size: 0.8rem;
  margin-top: 0.15rem;
}

.muted {
  margin: 0;
  color: #a1a1aa;
  font-size: 0.88rem;
  line-height: 1.45;
}
</style>
