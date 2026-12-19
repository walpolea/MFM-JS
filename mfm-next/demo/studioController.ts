import type { Engine } from "../src/main";
import {
  captureSceneSnapshot,
  createDefaultStudioConfig,
  generateStudioModule,
  normalizeStudioConfig,
  normalizeStudioTypeName,
  remapSnapshotTypesForRenames,
  STUDIO_CONFIG_STORAGE_KEY,
  STUDIO_SOURCE_STORAGE_KEY,
  studioVariableNames,
  StudioConfig,
  StudioElementConfig,
} from "./studioModel";

export interface StudioController {
  captureSceneAsSetup(message?: string): void;
  flushPendingGeneration(): void;
  resetToDefault(): void;
}

interface StudioControllerOptions {
  config: StudioConfig;
  engine: Engine;
  queueMutation(mutator: (engine: Engine) => void): void;
  sourceEditor: HTMLTextAreaElement;
  statusNode: HTMLElement;
  snapshotStatusNode: HTMLElement;
  elementList: HTMLSelectElement;
  addButton: HTMLButtonElement;
  removeButton: HTMLButtonElement;
  upButton: HTMLButtonElement;
  downButton: HTMLButtonElement;
  nameInput: HTMLInputElement;
  colorInput: HTMLInputElement;
  variableInput: HTMLInputElement;
  kindInput: HTMLSelectElement;
  classChips: HTMLElement;
  classInput: HTMLInputElement;
  stateInput: HTMLTextAreaElement;
  codeLabel: HTMLElement;
  codeInput: HTMLTextAreaElement;
  setupInput: HTMLTextAreaElement;
  snapshotButton: HTMLButtonElement;
  clearSnapshotButton: HTMLButtonElement;
  regenerateButton: HTMLButtonElement;
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // The studio remains usable for the current page even if storage is unavailable or full.
  }
}

export function readStoredStudioConfig(): StudioConfig | null {
  const stored = readStorage(STUDIO_CONFIG_STORAGE_KEY);
  if (!stored) return null;
  try {
    return normalizeStudioConfig(JSON.parse(stored));
  } catch {
    return null;
  }
}

export function readStoredStudioSource(): string | null {
  return readStorage(STUDIO_SOURCE_STORAGE_KEY);
}

function persistStudioConfig(config: StudioConfig): void {
  writeStorage(STUDIO_CONFIG_STORAGE_KEY, JSON.stringify(config));
}

function persistStudioSource(source: string): void {
  writeStorage(STUDIO_SOURCE_STORAGE_KEY, source);
}

function normalizeTag(input: string): string {
  return input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function createElementConfig(index: number): StudioElementConfig {
  return {
    name: `NEW_ELEMENT_${index}`,
    variable: `NewElement${index}`,
    color: "#ffffff",
    classes: [],
    stateSource: "{}",
    kind: "behavior",
    code: "// self, ew, runtime, EW, targetAny, and MFM are available here\n",
  };
}

export function createStudioController(options: StudioControllerOptions): StudioController {
  const { config } = options;
  let selectedIndex = 0;
  let generationTimer: number | undefined;

  const status = (message: string): void => {
    options.statusNode.textContent = message;
  };

  const selectedElement = (): StudioElementConfig | undefined => config.elements[selectedIndex];

  function persistConfig(): void {
    persistStudioConfig(config);
  }

  function generateNow(message?: string): void {
    if (generationTimer !== undefined) {
      window.clearTimeout(generationTimer);
      generationTimer = undefined;
    }
    const source = generateStudioModule(config);
    options.sourceEditor.value = source;
    persistStudioSource(source);
    persistConfig();
    renderSnapshotStatus();
    if (message) status(message);
  }

  function scheduleGeneration(): void {
    persistConfig();
    if (generationTimer !== undefined) window.clearTimeout(generationTimer);
    generationTimer = window.setTimeout(() => {
      generationTimer = undefined;
      generateNow("Element editor changes regenerated the module source.");
    }, 180);
  }

  function renderSnapshotStatus(): void {
    const snapshot = config.snapshot;
    options.snapshotStatusNode.textContent = snapshot
      ? `snapshot active: ${snapshot.cells.length} non-empty cells`
      : "no scene snapshot";
  }

  function renderElementList(): void {
    options.elementList.textContent = "";
    config.elements.forEach((element, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = element.name || `ELEMENT_${index + 1}`;
      options.elementList.append(option);
    });
    selectedIndex = Math.max(0, Math.min(selectedIndex, config.elements.length - 1));
    if (config.elements.length) options.elementList.value = String(selectedIndex);
    options.removeButton.disabled = !config.elements.length;
    options.upButton.disabled = selectedIndex <= 0;
    options.downButton.disabled = selectedIndex >= config.elements.length - 1;
  }

  function renderChips(): void {
    const element = selectedElement();
    options.classChips.textContent = "";
    if (!element) return;
    element.classes.forEach((classification, index) => {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.append(document.createTextNode(classification));
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "×";
      remove.title = `Remove ${classification}`;
      remove.addEventListener("click", () => {
        element.classes.splice(index, 1);
        renderChips();
        scheduleGeneration();
      });
      chip.append(remove);
      options.classChips.append(chip);
    });
  }

  function renderElementEditor(): void {
    const element = selectedElement();
    const disabled = !element;
    for (const input of [options.nameInput, options.colorInput, options.variableInput, options.kindInput, options.classInput, options.stateInput, options.codeInput]) {
      input.disabled = disabled;
    }
    options.nameInput.value = element?.name ?? "";
    options.colorInput.value = element?.color ?? "#ffffff";
    options.variableInput.value = element ? studioVariableNames(config)[selectedIndex] : "";
    options.kindInput.value = element?.kind ?? "behavior";
    options.stateInput.value = element?.stateSource ?? "{}";
    options.codeInput.value = element?.code ?? "";
    options.codeLabel.textContent = element?.kind === "program" ? "Program array" : "Behavior code";
    renderChips();
  }

  function renderAll(): void {
    renderElementList();
    renderElementEditor();
    options.setupInput.value = config.setupCode;
    renderSnapshotStatus();
  }

  function mutateSelected(mutator: (element: StudioElementConfig) => void): void {
    const element = selectedElement();
    if (!element) return;
    mutator(element);
    scheduleGeneration();
  }

  options.elementList.addEventListener("change", () => {
    selectedIndex = Number(options.elementList.value);
    renderElementList();
    renderElementEditor();
  });

  options.nameInput.addEventListener("input", () =>
    mutateSelected((element) => {
      const previousTypeName = normalizeStudioTypeName(element.name, selectedIndex);
      element.name = options.nameInput.value;
      const nextTypeName = normalizeStudioTypeName(element.name, selectedIndex);
      if (previousTypeName !== nextTypeName) {
        element.typeHistory = [...new Set([...(element.typeHistory ?? []), previousTypeName])];
        element.classes = [...new Set(element.classes.map((classification) => (classification === previousTypeName ? nextTypeName : classification)))];
        renderChips();
      }
      if (config.snapshot && previousTypeName !== nextTypeName) {
        for (const cell of config.snapshot.cells) {
          if (cell[2] === previousTypeName) {
            cell[2] = nextTypeName;
            cell[5] = cell[5].map((classification) => (classification === previousTypeName ? nextTypeName : classification));
          }
        }
      }
      renderElementList();
    })
  );
  options.colorInput.addEventListener("input", () =>
    mutateSelected((element) => {
      element.color = options.colorInput.value;
    })
  );
  options.kindInput.addEventListener("change", () =>
    mutateSelected((element) => {
      element.kind = options.kindInput.value === "program" ? "program" : "behavior";
      options.codeLabel.textContent = element.kind === "program" ? "Program array" : "Behavior code";
    })
  );
  options.stateInput.addEventListener("input", () =>
    mutateSelected((element) => {
      element.stateSource = options.stateInput.value;
    })
  );
  options.codeInput.addEventListener("input", () =>
    mutateSelected((element) => {
      element.code = options.codeInput.value;
    })
  );
  options.setupInput.addEventListener("input", () => {
    config.setupCode = options.setupInput.value;
    scheduleGeneration();
  });

  const addClassInput = (): void => {
    const tag = normalizeTag(options.classInput.value);
    if (!tag) return;
    mutateSelected((element) => {
      if (!element.classes.includes(tag)) element.classes.push(tag);
    });
    options.classInput.value = "";
    renderChips();
  };
  options.classInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addClassInput();
    }
  });
  options.classInput.addEventListener("blur", addClassInput);

  options.addButton.addEventListener("click", () => {
    config.elements.push(createElementConfig(config.elements.length + 1));
    selectedIndex = config.elements.length - 1;
    renderElementList();
    renderElementEditor();
    scheduleGeneration();
  });

  options.removeButton.addEventListener("click", () => {
    const element = selectedElement();
    if (!element || !window.confirm(`Remove ${element.name || "this element"} from the studio configuration?`)) return;
    config.elements.splice(selectedIndex, 1);
    selectedIndex = Math.max(0, selectedIndex - 1);
    renderElementList();
    renderElementEditor();
    scheduleGeneration();
  });

  const moveSelected = (delta: number): void => {
    const destination = selectedIndex + delta;
    if (destination < 0 || destination >= config.elements.length) return;
    const [element] = config.elements.splice(selectedIndex, 1);
    config.elements.splice(destination, 0, element);
    selectedIndex = destination;
    renderElementList();
    scheduleGeneration();
  };
  options.upButton.addEventListener("click", () => moveSelected(-1));
  options.downButton.addEventListener("click", () => moveSelected(1));

  const captureNow = (message?: string): void => {
    config.snapshot = remapSnapshotTypesForRenames(captureSceneSnapshot(options.engine), config);
    generateNow(message ?? `Captured ${config.snapshot.cells.length} non-empty cells as the initial setup.`);
  };

  options.snapshotButton.addEventListener("click", () => {
    status("Capturing the current scene through the mutation barrier…");
    options.queueMutation(() => captureNow());
  });

  options.clearSnapshotButton.addEventListener("click", () => {
    if (!config.snapshot) return;
    if (!window.confirm("Clear the current scene snapshot and return to setup code?")) return;
    config.snapshot = null;
    generateNow("Scene snapshot cleared; setup code is active again.");
  });

  options.regenerateButton.addEventListener("click", () => {
    if (!window.confirm("Regenerate the module source from the structured element editor? Direct source edits will be overwritten.")) return;
    generateNow("Module source regenerated from the structured element editor.");
  });

  options.sourceEditor.addEventListener("input", () => {
    persistStudioSource(options.sourceEditor.value);
    status("Manual module source edits stored. Structured edits or Regenerate will overwrite them.");
  });

  renderAll();

  return {
    captureSceneAsSetup(message?: string): void {
      captureNow(message);
    },
    flushPendingGeneration(): void {
      if (generationTimer !== undefined) generateNow();
    },
    resetToDefault(): void {
      const fresh = createDefaultStudioConfig();
      config.elements.splice(0, config.elements.length, ...fresh.elements);
      config.setupCode = fresh.setupCode;
      config.snapshot = fresh.snapshot;
      selectedIndex = 0;
      renderAll();
      generateNow("Studio template reset.");
    },
  };
}
