import React from "react";
import {
	AbsoluteFill,
	useCurrentFrame,
	useVideoConfig,
	interpolate,
	spring,
} from "remotion";
import { COLORS, FONTS } from "./style-constants";

interface ChapterMarkerProps {
	chapterNumber: number;
	chapterTitle: string;
}

export const ChapterMarker: React.FC<ChapterMarkerProps> = ({
	chapterNumber,
	chapterTitle,
}) => {
	const frame = useCurrentFrame();
	const { fps } = useVideoConfig();
	const totalFrames = Math.round(fps * 2); // ~2 seconds @ 30fps = 60 frames

	// Pill badge scales in from 0 → 1 over first 10 frames using spring
	const pillScale = spring({
		frame: Math.max(0, frame),
		fps,
		config: {
			damping: 8,
			mass: 1,
			stiffness: 120,
		},
		from: 0,
		to: 1,
	});

	// Title slides up from below over frames 8-25 (staggered 8 frames after pill)
	const titleTranslateY = spring({
		frame: Math.max(0, frame - 8),
		fps,
		config: {
			damping: 10,
			mass: 1,
			stiffness: 100,
		},
		from: 80,
		to: 0,
	});

	// Title opacity fades in over frames 8-25
	const titleOpacity = interpolate(
		frame,
		[8, 20],
		[0, 1],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		}
	);

	// Accent line width animates from 0 → 200px over frames 25-45 (staggered after title)
	const lineWidth = interpolate(
		frame,
		[25, 45],
		[0, 200],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		}
	);

	// Fade out the entire overlay over last 20 frames
	const overlayOpacity = interpolate(
		frame,
		[totalFrames - 20, totalFrames],
		[1, 0],
		{
			extrapolateLeft: "clamp",
			extrapolateRight: "clamp",
		}
	);

	return (
		<AbsoluteFill
			style={{
				display: "flex",
				flexDirection: "column",
				justifyContent: "center",
				alignItems: "center",
				position: "relative",
				opacity: overlayOpacity,
				// Semi-transparent dark radial gradient overlay
				background: `radial-gradient(
					circle at center,
					rgba(0, 0, 0, 0.85) 0%,
					rgba(0, 0, 0, 0.4) 100%
				)`,
			}}
		>
			{/* Content container */}
			<div
				style={{
					display: "flex",
					flexDirection: "column",
					alignItems: "center",
					gap: 20,
					position: "relative",
				}}
			>
				{/* Chapter number pill badge */}
				<div
					style={{
						fontFamily: FONTS.heading,
						fontSize: 18,
						fontWeight: 600,
						color: "white",
						backgroundColor: COLORS.accent,
						paddingLeft: 12,
						paddingRight: 12,
						paddingTop: 6,
						paddingBottom: 6,
						borderRadius: 20,
						display: "inline-block",
						transform: `scale(${pillScale})`,
						transformOrigin: "center",
						whiteSpace: "nowrap",
					}}
				>
					Chapter {chapterNumber}
				</div>

				{/* Chapter title with slide-up animation */}
				<div
					style={{
						fontFamily: FONTS.heading,
						fontSize: 52,
						fontWeight: 700,
						color: "white",
						textAlign: "center",
						maxWidth: 700,
						lineHeight: 1.2,
						transform: `translateY(${titleTranslateY}px)`,
						opacity: titleOpacity,
					}}
				>
					{chapterTitle}
				</div>

				{/* Cyan accent line that animates width */}
				<div
					style={{
						height: 2,
						width: lineWidth,
						backgroundColor: COLORS.accent,
						marginTop: 4,
					}}
				/>
			</div>
		</AbsoluteFill>
	);
};
