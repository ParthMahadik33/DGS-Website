export interface SlabCoords {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  midY: number;
  labelSide: "left" | "right";
  /** Zoom transform origin percentage in the image's native coordinate space */
  zoomOriginX: number;
  zoomOriginY: number;
}

export interface FloorBand {
  id: string;
  towerId: "A" | "B";
  towerLabel: string;
  levelNumber: number;
  label: string;
  residenceTitle: string;
  desktop: SlabCoords;
  mobile: SlabCoords;
}

export const DESKTOP_TOWER_IMAGE = {
  src: "/images/sheetal-sky-hero.png",
  width: 1672,
  height: 941,
} as const;

export const MOBILE_TOWER_IMAGE = {
  src: "/images/sheetal-sky-mobile.png",
  width: 1122,
  height: 1402,
} as const;

export const CUTAWAY_DIMENSIONS = {
  width: 1536,
  height: 1024,
} as const;

export const LIVING_DIMENSIONS = {
  width: 1672,
  height: 941,
} as const;

export const LIVING_ROOM_HOTSPOT = {
  /** Center of round coffee table in apartment-cutaway.png */
  xPercent: 66.8,
  yPercent: 70.2,
  tableWidthFraction: 0.08,
  label: "Enter living room",
} as const;

export const LIVING_TABLE_TARGET = {
  /** Visual anchor of the round coffee table in living-room.png */
  xPercent: 49.8,
  yPercent: 71.0,
  tableWidthFraction: 0.244,
} as const;

function makeCoords(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  imgW: number,
  imgH: number,
  labelSide: "left" | "right"
): SlabCoords {
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;
  return {
    x1,
    y1,
    x2,
    y2,
    midY,
    labelSide,
    zoomOriginX: Number(((midX / imgW) * 100).toFixed(2)),
    zoomOriginY: Number(((midY / imgH) * 100).toFixed(2)),
  };
}

/**
 * Six demo floor selections across the twin towers of DGS Sheetal Sky:
 * - Tower A (left tower): Floors 11, 7, 3
 * - Tower B (right tower): Floors 11, 7, 3
 * Separate pixel-calibrated coordinates for desktop (1672x941) and mobile (1122x1402).
 * Each highlight follows a single tower's glazed slab and stops cleanly at its edge,
 * keeping the sky, podium, and centre gap completely inactive.
 */
export const FLOOR_BANDS: FloorBand[] = [
  {
    id: "tower-a-11",
    towerId: "A",
    towerLabel: "Tower A",
    levelNumber: 11,
    label: "Floor 11",
    residenceTitle: "Demo upper level",
    desktop: makeCoords(859, 432, 1039, 451, 1672, 941, "left"),
    mobile: makeCoords(123, 631, 469, 668, 1122, 1402, "left"),
  },
  {
    id: "tower-a-7",
    towerId: "A",
    towerLabel: "Tower A",
    levelNumber: 7,
    label: "Floor 7",
    residenceTitle: "Demo mid level",
    desktop: makeCoords(859, 510, 1039, 529, 1672, 941, "left"),
    mobile: makeCoords(123, 779, 469, 816, 1122, 1402, "left"),
  },
  {
    id: "tower-a-3",
    towerId: "A",
    towerLabel: "Tower A",
    levelNumber: 3,
    label: "Floor 3",
    residenceTitle: "Demo lower level",
    desktop: makeCoords(859, 584, 1039, 603, 1672, 941, "left"),
    mobile: makeCoords(123, 928, 469, 965, 1122, 1402, "left"),
  },
  {
    id: "tower-b-11",
    towerId: "B",
    towerLabel: "Tower B",
    levelNumber: 11,
    label: "Floor 11",
    residenceTitle: "Demo upper level",
    desktop: makeCoords(1147, 432, 1323, 451, 1672, 941, "right"),
    mobile: makeCoords(651, 631, 997, 668, 1122, 1402, "right"),
  },
  {
    id: "tower-b-7",
    towerId: "B",
    towerLabel: "Tower B",
    levelNumber: 7,
    label: "Floor 7",
    residenceTitle: "Demo mid level",
    desktop: makeCoords(1147, 510, 1323, 529, 1672, 941, "right"),
    mobile: makeCoords(651, 779, 997, 816, 1122, 1402, "right"),
  },
  {
    id: "tower-b-3",
    towerId: "B",
    towerLabel: "Tower B",
    levelNumber: 3,
    label: "Floor 3",
    residenceTitle: "Demo lower level",
    desktop: makeCoords(1147, 584, 1323, 603, 1672, 941, "right"),
    mobile: makeCoords(651, 928, 997, 965, 1122, 1402, "right"),
  },
];
