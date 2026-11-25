import { create } from "zustand";

import type { WhiteboardOperation } from "../types/whiteboard";

// --------------------------------------------------
// Whiteboard tools
// --------------------------------------------------

export type WhiteboardTool =
  | "select"
  | "pen"
  | "rectangle"
  | "circle"
  | "line"
  | "arrow"
  | "text"
  | "sticky"
  | "eraser";

// --------------------------------------------------
// Operation-based history
// --------------------------------------------------

export interface WhiteboardHistoryEntry {
  undo: WhiteboardOperation[];
  redo: WhiteboardOperation[];
}

const MAX_HISTORY = 100;

// --------------------------------------------------
// Store state
// --------------------------------------------------

interface WhiteboardState {
  // Toolbar settings.
  activeTool: WhiteboardTool;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  fontSize: number;

  // Canvas interaction state.
  selectedElementId: string | null;
  isDrawing: boolean;

  // Undo/redo history.
  undoStack: WhiteboardHistoryEntry[];
  redoStack: WhiteboardHistoryEntry[];

  // Toolbar actions.
  setActiveTool: (tool: WhiteboardTool) => void;
  setStrokeColor: (color: string) => void;
  setFillColor: (color: string) => void;
  setStrokeWidth: (width: number) => void;
  setFontSize: (size: number) => void;

  // Canvas actions.
  setSelectedElementId: (id: string | null) => void;
  setIsDrawing: (drawing: boolean) => void;

  // History actions.
  recordHistory: (entry: WhiteboardHistoryEntry) => void;
  peekUndo: () => WhiteboardHistoryEntry | null;
  peekRedo: () => WhiteboardHistoryEntry | null;
  commitUndo: () => void;
  commitRedo: () => void;
  clearHistory: () => void;

  // Reset interaction state.
  resetInteraction: () => void;
}

// --------------------------------------------------
// Zustand store
// --------------------------------------------------

export const useWhiteboardStore = create<WhiteboardState>((set, get) => ({
  // Default toolbar settings.
  activeTool: "select",

  strokeColor: "#1f2937",

  fillColor: "#ffffff",

  strokeWidth: 3,

  fontSize: 24,

  // Default canvas state.
  selectedElementId: null,

  isDrawing: false,

  // Empty history.
  undoStack: [],

  redoStack: [],

  // ----------------------------------------------
  // Toolbar actions
  // ----------------------------------------------

  setActiveTool: (tool) =>
    set({
      activeTool: tool,
      selectedElementId: null,
    }),

  setStrokeColor: (color) =>
    set({
      strokeColor: color,
    }),

  setFillColor: (color) =>
    set({
      fillColor: color,
    }),

  setStrokeWidth: (width) =>
    set({
      strokeWidth: Math.min(50, Math.max(1, width)),
    }),

  setFontSize: (size) =>
    set({
      fontSize: Math.min(96, Math.max(8, size)),
    }),

  // ----------------------------------------------
  // Canvas actions
  // ----------------------------------------------

  setSelectedElementId: (id) =>
    set({
      selectedElementId: id,
    }),

  setIsDrawing: (drawing) =>
    set({
      isDrawing: drawing,
    }),

  // ----------------------------------------------
  // Record a history transaction
  // ----------------------------------------------

  recordHistory: (entry) => {
    if (!entry.undo.length || !entry.redo.length) {
      return;
    }

    set((state) => ({
      undoStack: [...state.undoStack, entry].slice(-MAX_HISTORY),

      // New action invalidates the redo branch.
      redoStack: [],
    }));
  },

  // ----------------------------------------------
  // Inspect undo/redo transactions
  // ----------------------------------------------

  peekUndo: () => {
    const stack = get().undoStack;

    return stack.length ? stack[stack.length - 1] : null;
  },

  peekRedo: () => {
    const stack = get().redoStack;

    return stack.length ? stack[stack.length - 1] : null;
  },

  // ----------------------------------------------
  // Commit undo after successful server operations
  // ----------------------------------------------

  commitUndo: () =>
    set((state) => {
      if (!state.undoStack.length) {
        return state;
      }

      const entry = state.undoStack[state.undoStack.length - 1];

      return {
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, entry].slice(-MAX_HISTORY),
      };
    }),

  // ----------------------------------------------
  // Commit redo after successful server operations
  // ----------------------------------------------

  commitRedo: () =>
    set((state) => {
      if (!state.redoStack.length) {
        return state;
      }

      const entry = state.redoStack[state.redoStack.length - 1];

      return {
        redoStack: state.redoStack.slice(0, -1),
        undoStack: [...state.undoStack, entry].slice(-MAX_HISTORY),
      };
    }),

  // ----------------------------------------------
  // Clear history
  // ----------------------------------------------

  clearHistory: () =>
    set({
      undoStack: [],
      redoStack: [],
    }),

  // ----------------------------------------------
  // Reset canvas interaction state
  // ----------------------------------------------

  resetInteraction: () =>
    set({
      selectedElementId: null,
      isDrawing: false,
      activeTool: "select",
    }),
}));
