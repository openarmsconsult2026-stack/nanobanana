export interface CameraMove {
  id: string;
  name: string;
  description: string;
  category: CameraMoveCategory;
  promptSnippet: string; // exact text to inject into image/video prompts
  bestFor: string[]; // what scenes this works well for
  intensity: "subtle" | "moderate" | "dramatic";
}

export type CameraMoveCategory =
  | "dolly"
  | "zoom"
  | "reveal"
  | "focus"
  | "tilt"
  | "lateral"
  | "orbit"
  | "crane"
  | "drone"
  | "tracking"
  | "stylistic";

export const CAMERA_MOVES: CameraMove[] = [
  // Dolly (4 moves)
  { id: "dolly-in", name: "Dolly In", description: "Camera physically moves toward subject, creating depth", category: "dolly", promptSnippet: "slow dolly in toward subject, smooth forward camera movement", bestFor: ["dramatic reveal", "emotional close-up", "product showcase"], intensity: "moderate" },
  { id: "dolly-out", name: "Dolly Out", description: "Camera pulls back from subject, revealing environment", category: "dolly", promptSnippet: "dolly out revealing the full scene, smooth backward camera movement", bestFor: ["establishing context", "farewell", "scale reveal"], intensity: "moderate" },
  { id: "dolly-zoom", name: "Dolly Zoom (Vertigo)", description: "Camera moves in while zooming out (or reverse), creating disorientation", category: "dolly", promptSnippet: "dolly zoom effect, background warping while subject stays same size, vertigo effect", bestFor: ["tension", "realization moment", "psychological impact"], intensity: "dramatic" },
  { id: "push-in", name: "Push In", description: "Quick forward movement to emphasize a moment", category: "dolly", promptSnippet: "quick push in toward subject, urgent forward camera movement", bestFor: ["emphasis", "urgency", "call-to-action"], intensity: "dramatic" },

  // Zoom (3 moves)
  { id: "slow-zoom", name: "Slow Zoom In", description: "Gradual optical zoom toward subject", category: "zoom", promptSnippet: "slow cinematic zoom in, gradually tightening on subject", bestFor: ["building tension", "focusing attention", "intimate reveal"], intensity: "subtle" },
  { id: "snap-zoom", name: "Snap Zoom", description: "Rapid zoom to create energy and impact", category: "zoom", promptSnippet: "snap zoom, rapid zoom-in with dynamic energy", bestFor: ["action", "surprise", "comedic timing"], intensity: "dramatic" },
  { id: "zoom-out-reveal", name: "Zoom Out Reveal", description: "Zooming out from detail to reveal full scene", category: "zoom", promptSnippet: "zoom out from close-up detail revealing the grand scene", bestFor: ["scale reveal", "context setting", "wow moment"], intensity: "moderate" },

  // Reveals (4 moves)
  { id: "reveal-pan", name: "Reveal Pan", description: "Camera pans from foreground element to reveal subject", category: "reveal", promptSnippet: "camera pans from foreground obstacle to reveal the main subject", bestFor: ["product reveal", "before/after", "dramatic entrance"], intensity: "moderate" },
  { id: "reveal-tilt", name: "Reveal Tilt", description: "Camera tilts up from ground level to reveal subject", category: "reveal", promptSnippet: "camera tilts upward from ground level, slowly revealing the subject from bottom to top", bestFor: ["hero shot", "building reveal", "authority"], intensity: "moderate" },
  { id: "whip-reveal", name: "Whip Pan Reveal", description: "Fast pan with motion blur transitioning to new scene", category: "reveal", promptSnippet: "whip pan with motion blur, fast camera turn revealing new scene", bestFor: ["scene transition", "energy", "before/after"], intensity: "dramatic" },
  { id: "peek-reveal", name: "Peek Through Reveal", description: "Camera moves through narrow gap to reveal space beyond", category: "reveal", promptSnippet: "camera peeks through narrow opening, revealing the expansive space beyond", bestFor: ["mystery", "curiosity", "interior reveal"], intensity: "moderate" },

  // Focus (3 moves)
  { id: "rack-focus", name: "Rack Focus", description: "Shifting focus from foreground to background or vice versa", category: "focus", promptSnippet: "rack focus shifting from foreground to background, shallow depth of field", bestFor: ["comparison", "attention shift", "storytelling"], intensity: "subtle" },
  { id: "deep-focus", name: "Deep Focus", description: "Everything in frame is sharp from near to far", category: "focus", promptSnippet: "deep focus with everything sharp from foreground to background, wide depth of field", bestFor: ["establishing shot", "complex scene", "environmental storytelling"], intensity: "subtle" },
  { id: "soft-focus-pull", name: "Soft Focus Pull", description: "Dreamy soft focus transitioning to sharp", category: "focus", promptSnippet: "soft dreamy focus gradually sharpening to reveal crisp detail", bestFor: ["dream sequence", "memory", "romantic mood"], intensity: "subtle" },

  // Tilt (3 moves)
  { id: "tilt-up", name: "Tilt Up", description: "Camera tilts upward from low to high", category: "tilt", promptSnippet: "camera tilts upward, revealing height and grandeur", bestFor: ["power", "awe", "tall subject"], intensity: "moderate" },
  { id: "tilt-down", name: "Tilt Down", description: "Camera tilts downward from high to low", category: "tilt", promptSnippet: "camera tilts downward, revealing what lies below", bestFor: ["reveal below", "vulnerability", "detail focus"], intensity: "moderate" },
  { id: "dutch-tilt", name: "Dutch Angle", description: "Camera tilted at diagonal angle for unease", category: "tilt", promptSnippet: "dutch angle, camera tilted diagonally creating visual tension and unease", bestFor: ["tension", "villain shot", "disorientation"], intensity: "dramatic" },

  // Lateral (3 moves)
  { id: "truck-left", name: "Truck Left", description: "Camera slides smoothly to the left", category: "lateral", promptSnippet: "smooth lateral camera movement sliding left, tracking alongside action", bestFor: ["following action", "timeline progression", "scene scanning"], intensity: "moderate" },
  { id: "truck-right", name: "Truck Right", description: "Camera slides smoothly to the right", category: "lateral", promptSnippet: "smooth lateral camera movement sliding right, tracking alongside action", bestFor: ["following action", "timeline progression", "scene scanning"], intensity: "moderate" },
  { id: "parallax-slide", name: "Parallax Slide", description: "Lateral movement creating depth through parallax layers", category: "lateral", promptSnippet: "parallax camera slide with foreground and background moving at different speeds, creating depth", bestFor: ["depth showcase", "product display", "cinematic feel"], intensity: "moderate" },

  // Orbit (3 moves)
  { id: "orbit-180", name: "180° Orbit", description: "Camera orbits halfway around subject", category: "orbit", promptSnippet: "camera orbits 180 degrees around subject, smooth circular tracking shot", bestFor: ["hero shot", "product showcase", "dramatic reveal"], intensity: "moderate" },
  { id: "orbit-360", name: "360° Orbit", description: "Full rotation around subject", category: "orbit", promptSnippet: "full 360-degree orbit around subject, continuous smooth circular movement", bestFor: ["product spin", "character introduction", "epic moment"], intensity: "dramatic" },
  { id: "low-orbit", name: "Low Angle Orbit", description: "Orbiting from a low angle, looking up at subject", category: "orbit", promptSnippet: "low angle orbit, camera circling subject from below looking upward, heroic perspective", bestFor: ["power", "hero moment", "authority"], intensity: "dramatic" },

  // Crane (4 moves)
  { id: "crane-up", name: "Crane Up", description: "Camera rises vertically while maintaining angle", category: "crane", promptSnippet: "crane shot rising vertically, elevating perspective smoothly", bestFor: ["triumph", "overview", "departure"], intensity: "moderate" },
  { id: "crane-down", name: "Crane Down", description: "Camera descends vertically to subject level", category: "crane", promptSnippet: "crane shot descending smoothly down to subject level", bestFor: ["arrival", "grounding", "intimate approach"], intensity: "moderate" },
  { id: "jib-up-reveal", name: "Jib Up Reveal", description: "Rising crane that reveals landscape beyond", category: "crane", promptSnippet: "jib arm rising up and over to reveal expansive landscape beyond", bestFor: ["epic reveal", "environment showcase", "transition"], intensity: "dramatic" },
  { id: "boom-down", name: "Boom Down", description: "Rapid descent for impact", category: "crane", promptSnippet: "rapid boom down, camera plunging toward the ground, impactful descent", bestFor: ["impact", "action", "dramatic landing"], intensity: "dramatic" },

  // Drone (4 moves)
  { id: "drone-rise", name: "Drone Rise", description: "Ascending aerial shot revealing landscape", category: "drone", promptSnippet: "drone ascending aerial shot, rising to reveal sweeping landscape below", bestFor: ["establishing shot", "scale", "location reveal"], intensity: "moderate" },
  { id: "drone-flyover", name: "Drone Flyover", description: "Forward-moving aerial shot over terrain", category: "drone", promptSnippet: "drone flyover, aerial camera gliding forward over the landscape", bestFor: ["travel", "real estate", "nature"], intensity: "moderate" },
  { id: "drone-orbit", name: "Drone Orbit", description: "Aerial circular movement around point of interest", category: "drone", promptSnippet: "aerial drone orbit, circling around point of interest from above", bestFor: ["property showcase", "landmark", "epic scale"], intensity: "moderate" },
  { id: "drone-dive", name: "Drone Dive", description: "Rapid descent from aerial to ground level", category: "drone", promptSnippet: "drone diving rapidly from aerial height down to ground level, thrilling descent", bestFor: ["energy", "excitement", "action sports"], intensity: "dramatic" },

  // Tracking (4 moves)
  { id: "follow-behind", name: "Follow Behind", description: "Camera follows subject from behind", category: "tracking", promptSnippet: "camera tracking from behind subject, following their movement forward", bestFor: ["journey", "chase", "exploration"], intensity: "moderate" },
  { id: "follow-alongside", name: "Follow Alongside", description: "Camera moves parallel to subject", category: "tracking", promptSnippet: "camera tracking alongside subject at matching speed, parallel movement", bestFor: ["running", "driving", "progression"], intensity: "moderate" },
  { id: "lead-ahead", name: "Lead Ahead", description: "Camera moves in front facing back at subject", category: "tracking", promptSnippet: "camera leading ahead of subject, facing back toward them as they move forward", bestFor: ["conversation", "determination", "hero walk"], intensity: "moderate" },
  { id: "steadicam-float", name: "Steadicam Float", description: "Smooth floating movement through space", category: "tracking", promptSnippet: "smooth steadicam floating through the scene, weightless gliding movement", bestFor: ["interior tour", "dreamlike", "elegant movement"], intensity: "subtle" },

  // Stylistic (3 moves)
  { id: "first-person", name: "First Person POV", description: "Camera acts as character's eyes", category: "stylistic", promptSnippet: "first person point-of-view shot, camera acting as the viewer's eyes", bestFor: ["immersion", "experience", "VR-style"], intensity: "moderate" },
  { id: "handheld-shake", name: "Handheld Shake", description: "Deliberate handheld movement for urgency", category: "stylistic", promptSnippet: "handheld camera with subtle shake, raw documentary-style movement", bestFor: ["urgency", "documentary", "authenticity"], intensity: "moderate" },
  { id: "time-lapse-pan", name: "Time-lapse Pan", description: "Slow pan combined with time-lapse photography", category: "stylistic", promptSnippet: "time-lapse with slow pan, hours passing in seconds with gentle camera movement", bestFor: ["passage of time", "construction", "day-to-night"], intensity: "subtle" },
];

export const CAMERA_MOVE_CATEGORIES: { id: CameraMoveCategory; label: string; count: number }[] = [
  { id: "dolly", label: "Dolly", count: 4 },
  { id: "zoom", label: "Zoom", count: 3 },
  { id: "reveal", label: "Reveals", count: 4 },
  { id: "focus", label: "Focus", count: 3 },
  { id: "tilt", label: "Tilt", count: 3 },
  { id: "lateral", label: "Lateral", count: 3 },
  { id: "orbit", label: "Orbit", count: 3 },
  { id: "crane", label: "Crane", count: 4 },
  { id: "drone", label: "Drone", count: 4 },
  { id: "tracking", label: "Tracking", count: 4 },
  { id: "stylistic", label: "Stylistic", count: 3 },
];

export const CAMERA_MOVES_BY_CATEGORY: Record<CameraMoveCategory, CameraMove[]> = 
  CAMERA_MOVES.reduce((acc, move) => {
    if (!acc[move.category]) acc[move.category] = [];
    acc[move.category].push(move);
    return acc;
  }, {} as Record<CameraMoveCategory, CameraMove[]>);

// Compact string for system prompt injection — lists all moves with their prompt snippets
export const CAMERA_MOVES_PROMPT_REFERENCE: string = CAMERA_MOVE_CATEGORIES
  .map(cat => {
    const moves = CAMERA_MOVES_BY_CATEGORY[cat.id];
    const moveList = moves.map(m => `  - ${m.name}: "${m.promptSnippet}"`).join("\n");
    return `${cat.label}:\n${moveList}`;
  })
  .join("\n\n");
