"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import gsap from "gsap";
import {
  ArrowLeft,
  ArrowRight,
  ArrowsOutSimple,
  Buildings,
} from "@phosphor-icons/react";
import ImageLightbox from "@/components/ImageLightbox";
import {
  CUTAWAY_DIMENSIONS,
  DESKTOP_TOWER_IMAGE,
  FLOOR_BANDS,
  LIVING_DIMENSIONS,
  LIVING_ROOM_HOTSPOT,
  LIVING_TABLE_TARGET,
  MOBILE_TOWER_IMAGE,
  type FloorBand,
} from "@/data/floors";

type Scene = "tower" | "cutaway" | "living-room";

const DEFAULT_ACTIVE_FLOOR_ID = "tower-a-7";

function preloadAndDecode(src: string): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") {
      resolve();
      return;
    }
    const img = new window.Image();
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === "function") {
        img.decode().then(() => resolve()).catch(() => resolve());
      } else {
        resolve();
      }
      return;
    }
    img.onload = () => {
      if (typeof img.decode === "function") {
        img.decode().then(() => resolve()).catch(() => resolve());
      } else {
        resolve();
      }
    };
    img.onerror = () => resolve();
  });
}

function computeCoffeeTableCamera(
  stageRect: DOMRect,
  livingImgRect: DOMRect
): { dx: number; dy: number; scale: number } {
  const startX =
    stageRect.left + stageRect.width * (LIVING_ROOM_HOTSPOT.xPercent / 100);
  const startY =
    stageRect.top + stageRect.height * (LIVING_ROOM_HOTSPOT.yPercent / 100);

  const targetX =
    livingImgRect.left +
    livingImgRect.width * (LIVING_TABLE_TARGET.xPercent / 100);
  const targetY =
    livingImgRect.top +
    livingImgRect.height * (LIVING_TABLE_TARGET.yPercent / 100);

  const cutawayTablePx =
    stageRect.width * LIVING_ROOM_HOTSPOT.tableWidthFraction;
  const livingTablePx =
    livingImgRect.width * LIVING_TABLE_TARGET.tableWidthFraction;
  const rawScale = (livingTablePx / Math.max(1, cutawayTablePx)) * 0.94;
  const scale = Math.min(Math.max(rawScale, 2.2), 5.2);

  return {
    dx: targetX - startX,
    dy: targetY - startY,
    scale,
  };
}

interface TowerSlabVisualsProps {
  variant: "desktop" | "mobile";
  selectedFloorId: string;
  hoveredFloorId: string | null;
}

function TowerSlabVisuals({
  variant,
  selectedFloorId,
  hoveredFloorId,
}: TowerSlabVisualsProps) {
  const dims =
    variant === "desktop" ? DESKTOP_TOWER_IMAGE : MOBILE_TOWER_IMAGE;

  return (
    <svg
      viewBox={`0 0 ${dims.width} ${dims.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {FLOOR_BANDS.map((floor) => {
        const c = variant === "desktop" ? floor.desktop : floor.mobile;
        const isActive = selectedFloorId === floor.id;
        const isHovered = hoveredFloorId === floor.id;
        const isEmphasized = isActive || isHovered;

        const fillColor = isHovered
          ? "rgba(200, 159, 114, 0.34)"
          : isActive
            ? "rgba(200, 159, 114, 0.25)"
            : "rgba(200, 159, 114, 0.11)";

        const strokeColor = isHovered
          ? "rgba(242, 218, 189, 0.98)"
          : isActive
            ? "rgba(226, 194, 157, 0.94)"
            : "rgba(200, 159, 114, 0.52)";

        return (
          <rect
            key={floor.id}
            x={c.x1}
            y={c.y1}
            width={c.x2 - c.x1}
            height={c.y2 - c.y1}
            rx={variant === "desktop" ? 2 : 3}
            fill={fillColor}
            stroke={strokeColor}
            strokeWidth={
              variant === "desktop"
                ? isEmphasized
                  ? 2.2
                  : 1.3
                : isEmphasized
                  ? 3.2
                  : 1.8
            }
            style={{
              transition:
                "fill 220ms cubic-bezier(0.22, 1, 0.36, 1), stroke 220ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        );
      })}
    </svg>
  );
}

interface TowerInteractiveControlsProps {
  variant: "desktop" | "mobile";
  selectedFloorId: string;
  hoveredFloorId: string | null;
  isInteractive: boolean;
  labelRefs: React.MutableRefObject<Record<string, SVGGElement | null>>;
  onHover: (id: string | null) => void;
  onSelect: (floor: FloorBand) => void;
}

function TowerInteractiveControls({
  variant,
  selectedFloorId,
  hoveredFloorId,
  isInteractive,
  labelRefs,
  onHover,
  onSelect,
}: TowerInteractiveControlsProps) {
  const dims =
    variant === "desktop" ? DESKTOP_TOWER_IMAGE : MOBILE_TOWER_IMAGE;

  return (
    <svg
      viewBox={`0 0 ${dims.width} ${dims.height}`}
      preserveAspectRatio="none"
      role="group"
      aria-label="Selectable demo tower floors"
      data-testid={`tower-overlay-${variant}`}
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {FLOOR_BANDS.map((floor) => {
        const c = variant === "desktop" ? floor.desktop : floor.mobile;
        const isActive = selectedFloorId === floor.id;
        const isHovered = hoveredFloorId === floor.id;
        const isEmphasized = isActive || isHovered;
        const numLabel = String(floor.levelNumber);
        const isLeft = c.labelSide === "left";

        // Label geometry & non-overlapping >=44px sideways tap zones
        let hitX: number;
        let hitY: number;
        let hitW: number;
        let hitH: number;
        let lineX1: number;
        let lineX2: number;
        let dotX: number;
        let badgeX: number;
        let badgeY: number;
        let badgeW: number;
        let badgeH: number;
        let textX: number;
        let textY: number;
        let fontSize: number;
        let radius: number;

        if (variant === "desktop") {
          hitH = 54;
          hitY = c.midY - hitH / 2;
          badgeW = isEmphasized ? 50 : 44;
          badgeH = isEmphasized ? 32 : 28;
          badgeY = c.midY - badgeH / 2;
          radius = 7;
          fontSize = isEmphasized ? 15 : 13;
          textY = c.midY + 5;

          if (isLeft) {
            // Tower A: left outer sky
            dotX = c.x1;
            lineX1 = c.x1;
            lineX2 = 836;
            badgeX = lineX2 - badgeW;
            textX = badgeX + badgeW / 2;
            hitX = 768;
            hitW = c.x1 - hitX;
          } else {
            // Tower B: right outer sky past side shear wall (x=1351)
            dotX = c.x2;
            lineX1 = c.x2;
            lineX2 = 1368;
            badgeX = lineX2;
            textX = badgeX + badgeW / 2;
            hitX = c.x2;
            hitW = 1438 - c.x2;
          }
        } else {
          // Mobile (1122x1402): at 360px scale = 0.3209 -> 138 SVG units = 44.3px
          hitH = 138;
          hitY = c.midY - hitH / 2;
          badgeW = isEmphasized ? 76 : 68;
          badgeH = isEmphasized ? 56 : 50;
          badgeY = c.midY - badgeH / 2;
          radius = 12;
          fontSize = isEmphasized ? 30 : 26;
          textY = c.midY + 10;

          if (isLeft) {
            // Tower A: left outer margin (x = 0..123)
            dotX = c.x1;
            lineX1 = c.x1;
            lineX2 = 90;
            badgeX = lineX2 - badgeW;
            textX = badgeX + badgeW / 2;
            hitX = 0;
            hitW = 138;
          } else {
            // Tower B: right outer margin (x = 997..1122)
            dotX = c.x2;
            lineX1 = c.x2;
            lineX2 = 1032;
            badgeX = lineX2;
            textX = badgeX + badgeW / 2;
            hitX = 984;
            hitW = 138;
          }
        }

        const refKey = `${variant}:${floor.id}`;

        return (
          <g
            key={floor.id}
            role="button"
            tabIndex={isInteractive ? 0 : -1}
            aria-label={`Explore ${floor.towerLabel} floor ${floor.levelNumber}, demo selection`}
            aria-pressed={isActive}
            data-floor-id={floor.id}
            data-tower-id={floor.towerId}
            className={`floor-control outline-none ${
              isInteractive
                ? "pointer-events-auto cursor-pointer"
                : "pointer-events-none"
            }`}
            onMouseEnter={() => onHover(floor.id)}
            onMouseLeave={() =>
              onHover(hoveredFloorId === floor.id ? null : hoveredFloorId)
            }
            onFocus={() => onHover(floor.id)}
            onBlur={() =>
              onHover(hoveredFloorId === floor.id ? null : hoveredFloorId)
            }
            onClick={() => onSelect(floor)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect(floor);
              }
            }}
          >
            {/* Exact single-tower slab hit zone (ends cleanly at tower edge; centre gap stays empty) */}
            <rect
              x={c.x1}
              y={c.y1}
              width={c.x2 - c.x1}
              height={c.y2 - c.y1}
              fill="transparent"
              data-testid={`slab-${variant}-${floor.id}`}
            />

            {/* Extended sideways label tap target (>=44px even at 360px, zero overlap) */}
            <rect
              x={hitX}
              y={hitY}
              width={hitW}
              height={hitH}
              rx={radius}
              fill="transparent"
              data-testid={`label-hit-${variant}-${floor.id}`}
            />

            {/* Attached compact floor number badge (never scales with photo) */}
            <g
              ref={(el) => {
                labelRefs.current[refKey] = el;
              }}
            >
              <line
                x1={lineX1}
                y1={c.midY}
                x2={lineX2}
                y2={c.midY}
                stroke={
                  isEmphasized
                    ? "rgba(226, 194, 157, 0.95)"
                    : "rgba(200, 159, 114, 0.55)"
                }
                strokeWidth={
                  variant === "desktop"
                    ? isEmphasized
                      ? 1.8
                      : 1.2
                    : isEmphasized
                      ? 2.8
                      : 1.8
                }
              />
              <circle
                cx={dotX}
                cy={c.midY}
                r={
                  variant === "desktop"
                    ? isEmphasized
                      ? 3.2
                      : 2.3
                    : isEmphasized
                      ? 5.5
                      : 4
                }
                fill={
                  isEmphasized ? "#E2C29D" : "rgba(200, 159, 114, 0.75)"
                }
              />
              <rect
                x={badgeX}
                y={badgeY}
                width={badgeW}
                height={badgeH}
                rx={radius}
                fill={
                  isEmphasized
                    ? "rgba(24, 24, 24, 0.94)"
                    : "rgba(24, 24, 24, 0.68)"
                }
                stroke={
                  isEmphasized
                    ? "rgba(226, 194, 157, 0.95)"
                    : "rgba(255, 255, 255, 0.24)"
                }
                strokeWidth={
                  variant === "desktop"
                    ? isEmphasized
                      ? 1.5
                      : 1
                    : isEmphasized
                      ? 2.6
                      : 1.6
                }
              />
              <rect
                className="floor-focus-ring"
                x={badgeX - (variant === "desktop" ? 4 : 6)}
                y={badgeY - (variant === "desktop" ? 4 : 6)}
                width={badgeW + (variant === "desktop" ? 8 : 12)}
                height={badgeH + (variant === "desktop" ? 8 : 12)}
                rx={radius + 3}
                fill="none"
                stroke="#E2C29D"
                strokeWidth={variant === "desktop" ? 2 : 3.5}
              />
              <text
                x={textX}
                y={textY}
                textAnchor="middle"
                fill={
                  isEmphasized ? "#F8E8D5" : "rgba(245, 245, 244, 0.76)"
                }
                fontSize={fontSize}
                fontWeight={isEmphasized ? "600" : "500"}
                fontFamily="var(--font-manrope), sans-serif"
              >
                {numLabel}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

export default function TowerExplorer() {
  const [scene, setScene] = useState<Scene>("tower");
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [selectedFloorId, setSelectedFloorId] = useState<string>(
    DEFAULT_ACTIVE_FLOOR_ID
  );
  const [hoveredFloorId, setHoveredFloorId] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Synchronous guards & GSAP timeline ownership
  const isTransitioningRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const activeTimelineRef = useRef<gsap.core.Timeline | null>(null);

  // Scene & animation target refs
  const towerSectionRef = useRef<HTMLElement | null>(null);
  const desktopPhotoRef = useRef<HTMLDivElement | null>(null);
  const mobilePhotoRef = useRef<HTMLDivElement | null>(null);
  const floorLabelRefs = useRef<Record<string, SVGGElement | null>>({});

  const cutawaySectionRef = useRef<HTMLElement | null>(null);
  const cutawayStageRef = useRef<HTMLDivElement | null>(null);
  const cutawayImgRef = useRef<HTMLImageElement | null>(null);
  const hotspotRef = useRef<HTMLButtonElement | null>(null);

  const livingSectionRef = useRef<HTMLElement | null>(null);
  const livingImgRef = useRef<HTMLImageElement | null>(null);

  // Preload promises
  const cutawayReadyRef = useRef<Promise<void>>(Promise.resolve());
  const livingReadyRef = useRef<Promise<void>>(Promise.resolve());

  const selectedFloor: FloorBand =
    FLOOR_BANDS.find((f) => f.id === selectedFloorId) ?? FLOOR_BANDS[1];

  const killActiveTimeline = useCallback(() => {
    if (activeTimelineRef.current) {
      activeTimelineRef.current.kill();
      activeTimelineRef.current = null;
    }
  }, []);

  const resetAllTowerLabelsAndPhotos = useCallback(() => {
    for (const el of [desktopPhotoRef.current, mobilePhotoRef.current]) {
      if (el) {
        gsap.set(el, { scale: 1, x: 0, y: 0, clearProps: "transform" });
      }
    }
    for (const key of Object.keys(floorLabelRefs.current)) {
      const lbl = floorLabelRefs.current[key];
      if (lbl) gsap.set(lbl, { opacity: 1 });
    }
  }, []);

  useLayoutEffect(() => {
    if (towerSectionRef.current) {
      gsap.set(towerSectionRef.current, { opacity: 1 });
    }
    resetAllTowerLabelsAndPhotos();
    if (cutawaySectionRef.current) {
      gsap.set(cutawaySectionRef.current, { opacity: 0 });
    }
    if (cutawayImgRef.current) {
      gsap.set(cutawayImgRef.current, {
        scale: 1,
        x: 0,
        y: 0,
        transformOrigin: `${LIVING_ROOM_HOTSPOT.xPercent}% ${LIVING_ROOM_HOTSPOT.yPercent}%`,
      });
    }
    if (hotspotRef.current) {
      gsap.set(hotspotRef.current, { opacity: 1 });
    }
    if (livingSectionRef.current) {
      gsap.set(livingSectionRef.current, { opacity: 0 });
    }

    return () => {
      killActiveTimeline();
    };
  }, [killActiveTimeline, resetAllTowerLabelsAndPhotos]);

  useEffect(() => {
    cutawayReadyRef.current = preloadAndDecode(
      "/images/apartment-cutaway.png"
    );
    livingReadyRef.current = preloadAndDecode("/images/living-room.png");

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = mq.matches;
    const onChange = (event: MediaQueryListEvent) => {
      reducedMotionRef.current = event.matches;
    };
    mq.addEventListener("change", onChange);

    return () => {
      mq.removeEventListener("change", onChange);
      killActiveTimeline();
    };
  }, [killActiveTimeline]);

  const measureCameraTarget = useCallback(() => {
    const stageEl = cutawayStageRef.current;
    const livingImgEl = livingImgRef.current;
    if (!stageEl || !livingImgEl) {
      return { dx: 0, dy: 0, scale: 3.0 };
    }
    return computeCoffeeTableCamera(
      stageEl.getBoundingClientRect(),
      livingImgEl.getBoundingClientRect()
    );
  }, []);

  // =========================================================================
  // TRANSITION 1: TAPPED TOWER SLAB -> APARTMENT CUTAWAY
  // Highlights tapped slab immediately, zooms toward that specific tower & floor
  // in the active composition (desktop or mobile), then crossfades into cutaway.
  // =========================================================================
  const handleSelectFloor = useCallback(
    async (floor: FloorBand) => {
      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      setIsTransitioning(true);
      setSelectedFloorId(floor.id);
      setHoveredFloorId(null);
      setLightboxOpen(false);

      await cutawayReadyRef.current;

      killActiveTimeline();

      const isDesktopView =
        typeof window !== "undefined" && window.innerWidth >= 1024;
      const activeVariant: "desktop" | "mobile" = isDesktopView
        ? "desktop"
        : "mobile";
      const activePhoto = isDesktopView
        ? desktopPhotoRef.current
        : mobilePhotoRef.current;
      const activeCoords = isDesktopView ? floor.desktop : floor.mobile;

      const cutawaySec = cutawaySectionRef.current;
      const cutawayImg = cutawayImgRef.current;
      const hotspot = hotspotRef.current;
      const livingSec = livingSectionRef.current;

      if (cutawayImg) {
        gsap.set(cutawayImg, {
          x: 0,
          y: 0,
          scale: 1,
          transformOrigin: `${LIVING_ROOM_HOTSPOT.xPercent}% ${LIVING_ROOM_HOTSPOT.yPercent}%`,
        });
      }
      if (hotspot) gsap.set(hotspot, { opacity: 1 });
      if (livingSec) gsap.set(livingSec, { opacity: 0 });
      if (cutawaySec) gsap.set(cutawaySec, { opacity: 0 });

      const otherLabels = FLOOR_BANDS.filter((f) => f.id !== floor.id)
        .map((f) => floorLabelRefs.current[`${activeVariant}:${f.id}`])
        .filter((el): el is SVGGElement => Boolean(el));
      const selectedLabel =
        floorLabelRefs.current[`${activeVariant}:${floor.id}`];

      const tl = gsap.timeline({
        onComplete: () => {
          setScene("cutaway");
          window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
          resetAllTowerLabelsAndPhotos();
          if (towerSectionRef.current) {
            gsap.set(towerSectionRef.current, { opacity: 0 });
          }
          activeTimelineRef.current = null;
          isTransitioningRef.current = false;
          setIsTransitioning(false);
        },
      });
      activeTimelineRef.current = tl;

      if (reducedMotionRef.current) {
        if (cutawaySec) {
          tl.to(cutawaySec, { opacity: 1, duration: 0.24, ease: "power2.out" });
        }
        return;
      }

      if (otherLabels.length > 0) {
        tl.to(
          otherLabels,
          { opacity: 0, duration: 0.16, ease: "power2.out" },
          0
        );
      }
      if (selectedLabel) {
        tl.to(
          selectedLabel,
          { opacity: 0, duration: 0.2, ease: "power2.out" },
          0.18
        );
      }

      // Gently zoom ONLY the active tower photograph + slab highlight toward the tapped slab
      if (activePhoto) {
        tl.fromTo(
          activePhoto,
          {
            scale: 1,
            transformOrigin: `${activeCoords.zoomOriginX}% ${activeCoords.zoomOriginY}%`,
          },
          {
            scale: 1.42,
            duration: 0.68,
            ease: "power3.out",
          },
          0
        );
      }

      // Crossfade into cutaway during final 260ms of the push
      if (cutawaySec) {
        tl.to(
          cutawaySec,
          { opacity: 1, duration: 0.26, ease: "power2.out" },
          0.42
        );
      }
    },
    [killActiveTimeline, resetAllTowerLabelsAndPhotos]
  );

  // =========================================================================
  // TRANSITION 2: APARTMENT CUTAWAY -> LIVING ROOM (Coffee-table camera glide)
  // =========================================================================
  const handleEnterLivingRoom = useCallback(async () => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    setIsTransitioning(true);
    setLightboxOpen(false);

    const hotspot = hotspotRef.current;
    if (hotspot) {
      gsap.to(hotspot, { opacity: 0, duration: 0.14, ease: "power2.out" });
    }

    await livingReadyRef.current;

    killActiveTimeline();

    const cutawayImg = cutawayImgRef.current;
    const livingSec = livingSectionRef.current;
    const cutawaySec = cutawaySectionRef.current;

    if (livingSec) gsap.set(livingSec, { opacity: 0 });

    const tl = gsap.timeline({
      onComplete: () => {
        setScene("living-room");
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        if (cutawaySec) gsap.set(cutawaySec, { opacity: 0 });
        activeTimelineRef.current = null;
        isTransitioningRef.current = false;
        setIsTransitioning(false);
      },
    });
    activeTimelineRef.current = tl;

    if (reducedMotionRef.current) {
      if (livingSec) {
        tl.to(livingSec, { opacity: 1, duration: 0.24, ease: "power2.out" });
      }
      return;
    }

    const target = measureCameraTarget();

    if (cutawayImg) {
      tl.fromTo(
        cutawayImg,
        {
          x: 0,
          y: 0,
          scale: 1,
          transformOrigin: `${LIVING_ROOM_HOTSPOT.xPercent}% ${LIVING_ROOM_HOTSPOT.yPercent}%`,
        },
        {
          x: target.dx,
          y: target.dy,
          scale: target.scale,
          duration: 0.85,
          ease: "power3.out",
        },
        0
      );
    }

    if (livingSec) {
      tl.to(
        livingSec,
        { opacity: 1, duration: 0.25, ease: "power2.out" },
        0.6
      );
    }
  }, [killActiveTimeline, measureCameraTarget]);

  // =========================================================================
  // TRANSITION 3: LIVING ROOM -> APARTMENT CUTAWAY (Reverse GSAP glide)
  // =========================================================================
  const handleBackToLayout = useCallback(() => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    setIsTransitioning(true);
    setLightboxOpen(false);
    killActiveTimeline();

    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }

    const cutawaySec = cutawaySectionRef.current;
    const cutawayImg = cutawayImgRef.current;
    const hotspot = hotspotRef.current;
    const livingSec = livingSectionRef.current;

    if (hotspot) gsap.set(hotspot, { opacity: 0 });
    if (cutawaySec) gsap.set(cutawaySec, { opacity: 1 });

    const tl = gsap.timeline({
      onComplete: () => {
        setScene("cutaway");
        activeTimelineRef.current = null;
        isTransitioningRef.current = false;
        setIsTransitioning(false);
      },
    });
    activeTimelineRef.current = tl;

    if (reducedMotionRef.current) {
      if (cutawayImg) gsap.set(cutawayImg, { x: 0, y: 0, scale: 1 });
      if (livingSec) {
        tl.to(livingSec, { opacity: 0, duration: 0.24, ease: "power2.out" }, 0);
      }
      if (hotspot) {
        tl.to(hotspot, { opacity: 1, duration: 0.18, ease: "power2.out" }, 0.24);
      }
      return;
    }

    const startPose = measureCameraTarget();

    if (cutawayImg) {
      gsap.set(cutawayImg, {
        x: startPose.dx,
        y: startPose.dy,
        scale: startPose.scale,
        transformOrigin: `${LIVING_ROOM_HOTSPOT.xPercent}% ${LIVING_ROOM_HOTSPOT.yPercent}%`,
      });
    }

    if (livingSec) {
      tl.to(livingSec, { opacity: 0, duration: 0.25, ease: "power2.out" }, 0);
    }

    if (cutawayImg) {
      tl.to(
        cutawayImg,
        { x: 0, y: 0, scale: 1, duration: 0.85, ease: "power3.out" },
        0
      );
    }

    if (hotspot) {
      tl.to(hotspot, { opacity: 1, duration: 0.2, ease: "power2.out" }, 0.85);
    }
  }, [killActiveTimeline, measureCameraTarget]);

  // =========================================================================
  // TRANSITION 4: BACK TO TOWERS (Restores selected tower and floor)
  // =========================================================================
  const handleBackToTower = useCallback(() => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;
    setIsTransitioning(true);
    setLightboxOpen(false);
    killActiveTimeline();

    const towerSec = towerSectionRef.current;
    const cutawaySec = cutawaySectionRef.current;
    const cutawayImg = cutawayImgRef.current;
    const hotspot = hotspotRef.current;
    const livingSec = livingSectionRef.current;

    resetAllTowerLabelsAndPhotos();
    if (towerSec) gsap.set(towerSec, { opacity: 1 });

    const duration = reducedMotionRef.current ? 0.22 : 0.34;
    const tl = gsap.timeline({
      onComplete: () => {
        setScene("tower");
        window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
        if (cutawayImg) gsap.set(cutawayImg, { x: 0, y: 0, scale: 1 });
        if (hotspot) gsap.set(hotspot, { opacity: 1 });
        activeTimelineRef.current = null;
        isTransitioningRef.current = false;
        setIsTransitioning(false);
      },
    });
    activeTimelineRef.current = tl;

    if (livingSec) {
      tl.to(livingSec, { opacity: 0, duration, ease: "power2.out" }, 0);
    }
    if (cutawaySec) {
      tl.to(cutawaySec, { opacity: 0, duration, ease: "power2.out" }, 0);
    }
  }, [killActiveTimeline, resetAllTowerLabelsAndPhotos]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        lightboxOpen ||
        isTransitioningRef.current
      ) {
        return;
      }
      if (scene === "living-room") {
        handleBackToLayout();
      } else if (scene === "cutaway") {
        handleBackToTower();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [scene, lightboxOpen, handleBackToLayout, handleBackToTower]);

  const isTowerInteractive = scene === "tower" && !isTransitioning;
  const isCutawayInteractive = scene === "cutaway" && !isTransitioning;
  const isLivingInteractive = scene === "living-room" && !isTransitioning;

  return (
    <main
      id="main-stage"
      className="relative min-h-dvh w-full overflow-x-clip bg-[#181818]"
    >
      {/* =====================================================================
          SCENE 1: DGS SHEETAL SKY TWIN TOWERS
          - Desktop (lg+): sheetal-sky-hero.png (1672x941), heading in left sky
          - Mobile (< lg): sheetal-sky-mobile.png (1122x1402) edge-to-edge natural ratio
          ===================================================================== */}
      <section
        ref={towerSectionRef}
        aria-label="Tower exterior view"
        aria-hidden={scene !== "tower" && !isTransitioning}
        className={`bg-[#181818] ${
          scene === "tower" && !isTransitioning
            ? "relative z-10 w-full"
            : "fixed inset-0 z-10 w-full overflow-hidden"
        } ${isTowerInteractive ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        {/* ---- MOBILE / TABLET (< lg): Portrait image edge-to-edge at natural ratio ---- */}
        <div className="flex flex-col bg-[#181818] lg:hidden">
          <header className="px-4 pt-6 pb-4 sm:px-6 sm:pt-8">
            <h1 className="font-editorial heading-4 sm:heading-3 text-white">
              DGS Sheetal Sky
            </h1>
            <p className="title-4 mt-1 text-[#E2C29D]">
              Lokhandwala, Andheri West
            </p>
            <p className="body-6 mt-2 text-white/75">
              Tap a highlighted floor to explore.
            </p>
            <p className="caption-5 mt-1 text-white/50">
              Demo floor selections · Tower A &amp; Tower B
            </p>
          </header>

          {/* Edge-to-edge portrait image at its natural 1122x1402 aspect ratio */}
          <div className="relative w-full overflow-hidden bg-[#181818]">
            <div className="relative aspect-[1122/1402] w-full">
              {/* Layer A: Portrait image + bronze slab highlights (scales on floor tap) */}
              <div
                ref={mobilePhotoRef}
                className="absolute inset-0 h-full w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={MOBILE_TOWER_IMAGE.src}
                  alt="DGS Sheetal Sky twin residential towers in Lokhandwala, Andheri West"
                  width={MOBILE_TOWER_IMAGE.width}
                  height={MOBILE_TOWER_IMAGE.height}
                  decoding="sync"
                  loading="eager"
                  draggable={false}
                  data-testid="tower-image-mobile"
                  className="block h-auto w-full select-none"
                />
                <TowerSlabVisuals
                  variant="mobile"
                  selectedFloorId={selectedFloorId}
                  hoveredFloorId={hoveredFloorId}
                />
              </div>

              {/* Layer B: Non-scaling interactive controls & outer floor labels */}
              <TowerInteractiveControls
                variant="mobile"
                selectedFloorId={selectedFloorId}
                hoveredFloorId={hoveredFloorId}
                isInteractive={isTowerInteractive}
                labelRefs={floorLabelRefs}
                onHover={setHoveredFloorId}
                onSelect={handleSelectFloor}
              />
            </div>
          </div>

          <footer className="flex justify-center px-4 py-5">
            <p className="caption-5 rounded-full border border-white/12 bg-[#1F1F1F] px-3 py-1 text-center text-white/75">
              Independent concept for DGS Group · Illustrative visuals
            </p>
          </footer>
        </div>

        {/* ---- DESKTOP (lg+): Landscape image with heading in left open sky ---- */}
        <div className="tower-viewport-desktop hidden lg:block">
          <div className="tower-stage-desktop">
            {/* Layer A: Landscape image + bronze slab highlights (scales toward tapped tower/floor) */}
            <div
              ref={desktopPhotoRef}
              className="absolute inset-0 h-full w-full"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={DESKTOP_TOWER_IMAGE.src}
                alt="DGS Sheetal Sky twin residential towers in Lokhandwala, Andheri West"
                width={DESKTOP_TOWER_IMAGE.width}
                height={DESKTOP_TOWER_IMAGE.height}
                decoding="sync"
                loading="eager"
                draggable={false}
                data-testid="tower-image-desktop"
                className="block h-full w-full select-none object-fill"
              />
              <TowerSlabVisuals
                variant="desktop"
                selectedFloorId={selectedFloorId}
                hoveredFloorId={hoveredFloorId}
              />
            </div>

            {/* Layer B: Non-scaling interactive floor controls & attached number badges */}
            <TowerInteractiveControls
              variant="desktop"
              selectedFloorId={selectedFloorId}
              hoveredFloorId={hoveredFloorId}
              isInteractive={isTowerInteractive}
              labelRefs={floorLabelRefs}
              onHover={setHoveredFloorId}
              onSelect={handleSelectFloor}
            />
          </div>

          {/* Open sky left heading & single instruction */}
          <header className="pointer-events-none absolute top-[20%] left-16 z-20 max-w-[440px]">
            <h1 className="font-editorial heading-1 text-white [text-shadow:0_2px_20px_rgba(16,20,38,0.45)]">
              DGS Sheetal Sky
            </h1>
            <p className="title-3 mt-3 text-[#E2C29D] [text-shadow:0_1px_12px_rgba(16,20,38,0.5)]">
              Lokhandwala, Andheri West
            </p>
            <p className="body-6 mt-4 max-w-[300px] text-white/90 [text-shadow:0_1px_12px_rgba(16,20,38,0.5)]">
              Select a highlighted floor to explore.
            </p>
            <p className="caption-5 mt-2 text-white/65 [text-shadow:0_1px_10px_rgba(16,20,38,0.5)]">
              Demo floor selections · Tower A &amp; Tower B
            </p>
          </header>

          <footer className="pointer-events-none absolute right-4 bottom-4 left-4 z-20 flex justify-center">
            <p className="caption-5 pointer-events-auto rounded-full border border-white/15 bg-[#181818]/80 px-3 py-1 text-center text-white/85 backdrop-blur-md">
              Independent concept for DGS Group · Illustrative visuals
            </p>
          </footer>
        </div>
      </section>

      {/* =====================================================================
          SCENE 2: APARTMENT CUTAWAY (Illustrative 2 BHK)
          ===================================================================== */}
      <section
        ref={cutawaySectionRef}
        aria-label="Apartment cutaway view"
        aria-hidden={scene !== "cutaway" && !isTransitioning}
        className={`fixed inset-0 z-20 flex flex-col bg-[#2A2A29] opacity-0 ${
          isCutawayInteractive ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        <header className="relative z-30 flex shrink-0 items-center justify-between gap-3 px-4 pt-3 pb-1 sm:px-6 sm:pt-4">
          <nav
            aria-label="Cutaway navigation"
            className={`mx-auto flex w-full max-w-6xl items-center justify-between gap-2 ${
              isCutawayInteractive
                ? "pointer-events-auto"
                : "pointer-events-none"
            }`}
          >
            <button
              type="button"
              onClick={handleBackToTower}
              disabled={!isCutawayInteractive}
              className="button-sm motion-ui inline-flex shrink-0 items-center gap-2 rounded-lg border border-white/15 bg-[#1F1F1F]/90 px-3 py-2 text-white hover:bg-[#272727] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72]"
            >
              <ArrowLeft size={15} weight="regular" aria-hidden="true" />
              <span>Towers</span>
            </button>

            <div className="flex flex-col items-end rounded-lg border border-white/12 bg-[#1F1F1F]/80 px-3 py-1 sm:flex-row sm:items-center sm:gap-2 sm:py-2">
              <span className="caption-4 sm:title-4 whitespace-nowrap text-white">
                Illustrative 2 BHK
              </span>
              <span
                className="caption-5 hidden text-white/45 sm:inline"
                aria-hidden="true"
              >
                ·
              </span>
              <span className="caption-5 sm:title-4 whitespace-nowrap text-[#E2C29D]">
                {selectedFloor.towerLabel} · {selectedFloor.label}
              </span>
              <span className="caption-5 hidden text-white/55 md:inline">
                (Demo selection)
              </span>
            </div>
          </nav>
        </header>

        <div className="cutaway-viewport flex-1 px-2 py-2 sm:px-6 sm:py-3">
          <div ref={cutawayStageRef} className="cutaway-stage">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              ref={cutawayImgRef}
              src="/images/apartment-cutaway.png"
              alt={`Illustrative 2 BHK apartment cutaway for ${selectedFloor.towerLabel} ${selectedFloor.label}`}
              width={CUTAWAY_DIMENSIONS.width}
              height={CUTAWAY_DIMENSIONS.height}
              decoding="sync"
              loading="eager"
              draggable={false}
              data-testid="cutaway-image"
              className="block h-full w-full select-none will-change-transform"
            />

            {/* Small bronze coffee-table marker + nearby "Enter living room" label */}
            <button
              ref={hotspotRef}
              type="button"
              onClick={handleEnterLivingRoom}
              disabled={!isCutawayInteractive}
              aria-label="Enter living room from coffee table marker"
              data-testid="living-room-hotspot"
              style={{
                left: `${LIVING_ROOM_HOTSPOT.xPercent}%`,
                top: `${LIVING_ROOM_HOTSPOT.yPercent}%`,
              }}
              className={`group absolute z-20 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72] ${
                isCutawayInteractive
                  ? "pointer-events-auto cursor-pointer"
                  : "pointer-events-none"
              }`}
            >
              <span className="caption-4 motion-ui pointer-events-none absolute bottom-full left-1/2 mb-1 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-md border border-[#C89F72]/45 bg-[#1C1B1A]/82 px-2 py-1 text-[#F5EFE8] backdrop-blur-sm group-hover:-translate-y-0.5 group-hover:border-[#E2C29D] group-hover:text-white">
                <span>{LIVING_ROOM_HOTSPOT.label}</span>
                <ArrowRight
                  size={12}
                  weight="regular"
                  className="text-[#E2C29D]"
                  aria-hidden="true"
                />
              </span>

              <span
                aria-hidden="true"
                className="hotspot-ring pointer-events-none absolute h-7 w-7 rounded-full border border-[#DFBA90]"
              />
              <span
                aria-hidden="true"
                className="motion-ui relative h-3 w-3 rounded-full border border-[#181818] bg-[#C89F72] shadow-sm group-hover:scale-125 group-active:scale-95"
              />
            </button>
          </div>
        </div>

        <footer className="relative z-30 flex shrink-0 justify-center px-4 pt-1 pb-3">
          <p className="caption-5 rounded-full border border-white/12 bg-[#1F1F1F]/80 px-3 py-1 text-center text-white/75">
            Independent concept for DGS Group · Illustrative visuals
          </p>
        </footer>
      </section>

      {/* =====================================================================
          SCENE 3: LIVING ROOM INTERIOR (Preserved full-image mobile & desktop view)
          ===================================================================== */}
      <section
        ref={livingSectionRef}
        aria-label="Living room interior view"
        aria-hidden={scene !== "living-room" && !isTransitioning}
        className={`bg-[#181818] opacity-0 ${
          scene === "living-room" && !isTransitioning
            ? "relative z-30 min-h-dvh w-full"
            : "fixed inset-0 z-30 min-h-dvh w-full overflow-hidden"
        } ${isLivingInteractive ? "pointer-events-auto" : "pointer-events-none"}`}
      >
        <div className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col justify-between">
          <div>
            <header className="px-4 pt-4 pb-2 sm:px-6 lg:pt-6">
              <nav
                aria-label="Interior navigation"
                className={`flex items-center justify-between gap-3 ${
                  isLivingInteractive
                    ? "pointer-events-auto"
                    : "pointer-events-none"
                }`}
              >
                <button
                  type="button"
                  onClick={handleBackToLayout}
                  disabled={!isLivingInteractive}
                  className="title-4 motion-ui inline-flex items-center gap-2 rounded-lg py-2 pr-3 pl-0 text-white/85 hover:text-white active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72]"
                >
                  <ArrowLeft size={16} weight="regular" aria-hidden="true" />
                  <span>Apartment layout</span>
                </button>

                <button
                  type="button"
                  onClick={handleBackToTower}
                  disabled={!isLivingInteractive}
                  className="caption-4 motion-ui inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#1F1F1F] px-3 py-2 text-white/80 hover:bg-[#272727] hover:text-white active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72]"
                >
                  <Buildings size={14} weight="regular" aria-hidden="true" />
                  <span>Towers</span>
                </button>
              </nav>
            </header>

            <div className="px-4 pt-1 pb-4 sm:px-6 lg:flex lg:items-baseline lg:justify-between lg:pb-4">
              <h2 className="font-editorial heading-4 sm:heading-3 text-white">
                Living room
              </h2>
              <p className="title-4 mt-1 text-[#E2C29D] lg:mt-0">
                {selectedFloor.towerLabel} · {selectedFloor.label}
                <span className="text-white/45"> · </span>
                <span className="text-white/70">Illustrative 2 BHK</span>
              </p>
            </div>

            <div className="w-full lg:px-6">
              <div className="flex w-full justify-center bg-[#181818]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={livingImgRef}
                  src="/images/living-room.png"
                  alt={`Living room interior for ${selectedFloor.towerLabel} ${selectedFloor.label} showing TV wall, round coffee table, leather pouf, balcony, and sectional sofa`}
                  width={LIVING_DIMENSIONS.width}
                  height={LIVING_DIMENSIONS.height}
                  decoding="sync"
                  loading="eager"
                  draggable={false}
                  data-testid="living-room-image"
                  className="block h-auto w-full select-none lg:max-h-[calc(100dvh-224px)] lg:w-auto lg:rounded-xl"
                />
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between px-4 sm:px-6">
              <button
                type="button"
                onClick={() => setLightboxOpen(true)}
                disabled={!isLivingInteractive}
                data-testid="view-larger-button"
                className="caption-4 motion-ui inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#1F1F1F] px-3 py-2 text-white/85 hover:border-[#C89F72]/60 hover:bg-[#272727] hover:text-white active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C89F72]"
              >
                <ArrowsOutSimple
                  size={15}
                  weight="regular"
                  className="text-[#E2C29D]"
                  aria-hidden="true"
                />
                <span>View larger</span>
              </button>

              <span className="caption-5 text-white/50">
                Demo floor selection
              </span>
            </div>
          </div>

          <footer className="mt-8 flex justify-center px-4 pb-6 sm:px-6 lg:mt-4 lg:pb-4">
            <p className="caption-5 rounded-full border border-white/12 bg-[#1F1F1F] px-3 py-1 text-center text-white/75">
              Independent concept for DGS Group · Illustrative visuals
            </p>
          </footer>
        </div>
      </section>

      <ImageLightbox
        open={lightboxOpen}
        src="/images/living-room.png"
        alt={`Full view of living room interior for ${selectedFloor.towerLabel} ${selectedFloor.label}`}
        width={LIVING_DIMENSIONS.width}
        height={LIVING_DIMENSIONS.height}
        title="Living room"
        subtitle={`${selectedFloor.towerLabel} · ${selectedFloor.label} · Illustrative 2 BHK`}
        onClose={() => setLightboxOpen(false)}
      />
    </main>
  );
}
