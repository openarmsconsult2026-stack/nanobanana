import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  delayRender,
  continueRender,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
} from "remotion";
import { SPRING_CONFIG, ANIM } from "../style-constants";

// ── Minimal element shape — what the script data provides ──

export interface ExcalidrawMinimalElement {
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  text?: string;
  strokeColor?: string;
  backgroundColor?: string;
}

// ── Full Excalidraw element with all required fields ──

type ExcalidrawFullElement = Record<string, unknown>;

// Font metric constants — tuned for Excalidraw's default Virgil font (fontFamily: 1).
// Virgil's average character width ratio at a given fontSize.
const VIRGIL_CHAR_WIDTH_RATIO = 0.58;
const LINE_HEIGHT = 1.25;
const HORIZONTAL_PADDING = 16; // px on each side of the text
const VERTICAL_PADDING = 8;
const MAX_FONT_SIZE = 20;
const MIN_FONT_SIZE = 11;

/**
 * Shrink font size until the text fits inside the box (width and height).
 * Returns the largest fontSize in [MIN, MAX] where the text fits.
 */
function fitFontSize(text: string, boxWidth: number, boxHeight: number): number {
  const availWidth = boxWidth - HORIZONTAL_PADDING * 2;
  const availHeight = boxHeight - VERTICAL_PADDING * 2;

  for (let size = MAX_FONT_SIZE; size >= MIN_FONT_SIZE; size -= 1) {
    const textWidth = text.length * size * VIRGIL_CHAR_WIDTH_RATIO;
    const textHeight = size * LINE_HEIGHT;
    if (textWidth <= availWidth && textHeight <= availHeight) {
      return size;
    }
  }
  return MIN_FONT_SIZE;
}

// Expand a minimal element into one or more full Excalidraw elements.
// For shapes with a `text` field, emits the shape AND a separate standalone
// text element (no containerId binding — manually positioned at the visual
// center of the shape with auto-shrunk font size to prevent overflow).
function expandElement(
  min: ExcalidrawMinimalElement,
  index: number
): ExcalidrawFullElement[] {
  const id = `el-${index}`;
  const seed = (index + 1) * 1000;

  // Standalone text element (user-specified type: "text").
  if (min.type === "text") {
    const fontSize = MAX_FONT_SIZE;
    return [
      {
        id,
        type: "text",
        x: min.x,
        y: min.y,
        width: min.width,
        height: min.height,
        angle: 0,
        strokeColor: min.strokeColor ?? "#1e1e1e",
        backgroundColor: "transparent",
        fillStyle: "solid",
        strokeWidth: 2,
        strokeStyle: "solid",
        roughness: 1,
        opacity: 100,
        seed,
        version: 1,
        versionNonce: 1,
        isDeleted: false,
        groupIds: [],
        boundElements: null,
        updated: 1,
        link: null,
        locked: false,
        fontSize,
        fontFamily: 1,
        text: min.text ?? "",
        textAlign: "center",
        verticalAlign: "middle",
        baseline: Math.floor(fontSize * 0.9),
        containerId: null,
        originalText: min.text ?? "",
        lineHeight: LINE_HEIGHT,
      },
    ];
  }

  // Arrow element.
  if (min.type === "arrow") {
    return [
      {
        id,
        type: "arrow",
        x: min.x,
        y: min.y,
        width: min.width,
        height: min.height,
        angle: 0,
        strokeColor: min.strokeColor ?? "#1e1e1e",
        backgroundColor: min.backgroundColor ?? "transparent",
        fillStyle: "solid",
        strokeWidth: 2,
        strokeStyle: "solid",
        roughness: 1,
        opacity: 100,
        seed,
        version: 1,
        versionNonce: 1,
        isDeleted: false,
        groupIds: [],
        boundElements: null,
        updated: 1,
        link: null,
        locked: false,
        points: [
          [0, 0],
          [min.width, min.height],
        ],
        lastCommittedPoint: null,
        startBinding: null,
        endBinding: null,
        startArrowhead: null,
        endArrowhead: "arrow",
      },
    ];
  }

  // Shape element (rectangle, ellipse, diamond), optionally with a label.
  const shape: ExcalidrawFullElement = {
    id,
    type: min.type,
    x: min.x,
    y: min.y,
    width: min.width,
    height: min.height,
    angle: 0,
    strokeColor: min.strokeColor ?? "#1e1e1e",
    backgroundColor: min.backgroundColor ?? "transparent",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    seed,
    version: 1,
    versionNonce: 1,
    isDeleted: false,
    groupIds: [],
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
  };

  if (!min.text) {
    return [shape];
  }

  // Compute label positioning: standalone text centered inside the box
  // with font size auto-shrunk to fit. No containerId binding — we position
  // it manually so Excalidraw's SVG export renders it exactly where we want.
  const label = min.text;
  const fontSize = fitFontSize(label, min.width, min.height);
  const textWidth = label.length * fontSize * VIRGIL_CHAR_WIDTH_RATIO;
  const textHeight = fontSize * LINE_HEIGHT;
  const textX = min.x + (min.width - textWidth) / 2;
  const textY = min.y + (min.height - textHeight) / 2;

  const textElement: ExcalidrawFullElement = {
    id: `text-${id}`,
    type: "text",
    x: textX,
    y: textY,
    width: textWidth,
    height: textHeight,
    angle: 0,
    strokeColor: "#1e1e1e",
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 2,
    strokeStyle: "solid",
    roughness: 1,
    opacity: 100,
    seed: seed + 1,
    version: 1,
    versionNonce: 1,
    isDeleted: false,
    groupIds: [],
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    fontSize,
    fontFamily: 1,
    text: label,
    textAlign: "center",
    verticalAlign: "middle",
    baseline: Math.floor(fontSize * 0.9),
    containerId: null,
    originalText: label,
    lineHeight: LINE_HEIGHT,
  };

  return [shape, textElement];
}

// ── Component ──

interface ExcalidrawDiagramProps {
  elements: ExcalidrawMinimalElement[];
  title?: string;
}

export const ExcalidrawDiagram: React.FC<ExcalidrawDiagramProps> = ({
  elements,
  title,
}) => {
  const [svgMarkup, setSvgMarkup] = useState<string | null>(null);
  const [handle] = useState(() => delayRender("build excalidraw svg"));

  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // ── Entrance animation (pattern-match AnimatedChart / MotionGraphic wrapper) ──
  const entranceScale = spring({
    fps,
    frame,
    config: SPRING_CONFIG.gentle,
    from: 0.95,
    to: 1.0,
  });

  const entranceOpacity = interpolate(frame, [0, ANIM.fadeIn], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const titleTranslateX = interpolate(
    frame,
    [ANIM.fadeIn, ANIM.slideIn],
    [-30, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const titleOpacity = interpolate(
    frame,
    [ANIM.fadeIn, ANIM.slideIn],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  // ── Exit animation ──
  const exitStart = durationInFrames - ANIM.fadeIn;
  const exitOpacity = interpolate(
    frame,
    [exitStart, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  const isExiting = frame >= exitStart;
  const opacity = isExiting ? exitOpacity : entranceOpacity;
  const scale = isExiting ? 1 : entranceScale;

  // ── Build SVG via exportToSvg ──
  useEffect(() => {
    (async () => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const mod: any = await import("@excalidraw/excalidraw");
        const fullElements = elements.flatMap(expandElement);

        const svg: SVGSVGElement = await mod.exportToSvg({
          elements: fullElements,
          appState: {
            // Transparent background so the parent card styling shows through
            // instead of producing an ugly white strip inside the dark wrapper.
            exportBackground: false,
            viewBackgroundColor: "#ffffff",
            exportWithDarkMode: false,
          },
          files: null,
        });

        // Strip the hardcoded width/height attrs so the SVG scales to fill
        // its parent container via CSS instead of sitting at intrinsic size.
        // Keeps the internal viewBox intact so aspect ratio is preserved.
        const responsive = svg.outerHTML
          .replace(/<svg([^>]*?)\s+width="[^"]*"/, "<svg$1")
          .replace(/<svg([^>]*?)\s+height="[^"]*"/, "<svg$1")
          .replace(
            /<svg/,
            '<svg style="width:100%;height:auto;display:block"'
          );
        setSvgMarkup(responsive);
        continueRender(handle);
      } catch (err) {
        console.error("excalidraw export failed", err);
        setSvgMarkup(`<text>err: ${String(err)}</text>`);
        continueRender(handle);
      }
    })();
  }, [handle]); // elements intentionally omitted — they're stable per-render

  return (
    <AbsoluteFill
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        opacity,
      }}
    >
      <div
        style={{
          // Light cream card — matches Excalidraw's native whiteboard aesthetic
          // so hand-drawn shapes and dark arrows stay high-contrast regardless
          // of what colors Gemini picks for the elements.
          backgroundColor: "#fafaf5",
          borderRadius: 20,
          padding: "40px 56px",
          border: "1px solid rgba(0,0,0,0.08)",
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.45)",
          transform: `scale(${scale})`,
          maxWidth: 1200,
          width: "88%",
        }}
      >
        {title && (
          <div
            style={{
              fontSize: 32,
              fontWeight: 800,
              fontFamily: "Inter, sans-serif",
              color: "#1e293b",
              textTransform: "uppercase" as const,
              letterSpacing: 2,
              marginBottom: 28,
              textAlign: "center" as const,
              transform: `translateX(${titleTranslateX}px)`,
              opacity: titleOpacity,
            }}
          >
            {title}
          </div>
        )}

        {svgMarkup && (
          <div
            style={{ width: "100%", height: "auto" }}
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        )}
      </div>
    </AbsoluteFill>
  );
};
