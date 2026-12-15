import {
  COLOR_C,
  COLOR_G,
  COLOR_M,
  COLOR_NONE,
  COLOR_Y,
  type PlaceablePiece,
  type PuzzleSpec,
} from "./types";

export interface TutorialStep {
  stepNumber: 1 | 2 | 3;
  headline: string;
  prompt: string;
  selectToolPrompt?: string;
  successMessage: string;
  recipePill?: string;
  requiredTool?: PlaceablePiece;
  targetCell: { row: number; col: number };
  spec: PuzzleSpec;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    stepNumber: 1,
    headline: "Tutorial 1/3 · Block a Beam",
    prompt: "Tap the glowing tile to block Magenta ● so the clue locks on Cyan ▲.",
    successMessage: "Magenta blocked — clue locked on Cyan!",
    recipePill: "Target: Cyan ▲ (block Magenta ●)",
    requiredTool: "blocker",
    targetCell: { row: 1, col: 0 },
    spec: {
      id: "tutorial-1",
      title: "Tutorial 1 · Block a Beam",
      subtitle: "Stop one unwanted beam",
      size: 4,
      difficulty: "easy",
      mode: "tutorial",
      levelNumber: 1,
      projectors: [
        { id: "tut1-t1", edge: "top", index: 1, color: COLOR_C },
        { id: "tut1-l1", edge: "left", index: 1, color: COLOR_M },
      ],
      clues: [{ row: 1, col: 1, target: COLOR_C }],
      inventory: { blocker: 2, filter_c: 0, filter_m: 0, filter_y: 0 },
      solution: { "1,0": "blocker" },
    },
  },
  {
    stepNumber: 2,
    headline: "Tutorial 2/3 · Mix & Split",
    prompt:
      "Tap the glowing tile between the clues to split opposing beams into Green and Magenta.",
    successMessage: "One blocker locked both clues at once!",
    recipePill: "Cyan ▲ + Yellow ■ = Green",
    requiredTool: "blocker",
    targetCell: { row: 2, col: 2 },
    spec: {
      id: "tutorial-2",
      title: "Tutorial 2 · Mix & Split",
      subtitle: "Sculpt Cyan + Yellow into Green",
      size: 4,
      difficulty: "easy",
      mode: "tutorial",
      levelNumber: 2,
      projectors: [
        { id: "tut2-t1", edge: "top", index: 1, color: COLOR_C },
        { id: "tut2-l2", edge: "left", index: 2, color: COLOR_Y },
        { id: "tut2-r2", edge: "right", index: 2, color: COLOR_M },
      ],
      clues: [
        { row: 2, col: 1, target: COLOR_G }, // Cyan + Yellow
        { row: 2, col: 3, target: COLOR_M }, // Magenta only
      ],
      inventory: { blocker: 2, filter_c: 0, filter_m: 0, filter_y: 0 },
      solution: { "2,2": "blocker" },
    },
  },
  {
    stepNumber: 3,
    headline: "Tutorial 3/3 · Color Pass Filter",
    selectToolPrompt: "Tap C-Pass ▲ in the tray below to select the Cyan Filter.",
    prompt: "Tap the glowing intersection to pass Cyan ▲ while blocking Magenta ●.",
    successMessage: "You've mastered Chroma Lock! Ready for Campaign.",
    recipePill: "C-Pass ▲ passes Cyan, stops Magenta & Yellow",
    requiredTool: "filter_c",
    targetCell: { row: 1, col: 1 },
    spec: {
      id: "tutorial-3",
      title: "Tutorial 3 · Color Pass Filter",
      subtitle: "Pass one color, block the rest",
      size: 4,
      difficulty: "easy",
      mode: "tutorial",
      levelNumber: 3,
      projectors: [
        { id: "tut3-t1", edge: "top", index: 1, color: COLOR_C },
        { id: "tut3-l1", edge: "left", index: 1, color: COLOR_M },
      ],
      clues: [
        { row: 2, col: 1, target: COLOR_C },
        { row: 1, col: 2, target: COLOR_NONE },
      ],
      inventory: { blocker: 1, filter_c: 1, filter_m: 0, filter_y: 0 },
      solution: { "1,1": "filter_c" },
    },
  },
];

export function getTutorialStep(stepNumber: number): TutorialStep {
  return (
    TUTORIAL_STEPS.find((s) => s.stepNumber === stepNumber) ?? TUTORIAL_STEPS[0]
  );
}
