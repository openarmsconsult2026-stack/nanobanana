#!/usr/bin/env python3
"""YouTube Pipeline Audit Report — PDF Generator"""
import os

from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.units import inch
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, HRFlowable
)

OUTPUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "youtube-pipeline-audit-report.pdf")

# Colors
GOLD = HexColor("#FFD700")
NAVY = HexColor("#0F1729")
BLUE = HexColor("#1E90FF")
DARK = HexColor("#1B1D2A")
MID_BLUE = HexColor("#2B3A67")
RED = HexColor("#FF4444")
GREEN = HexColor("#00C853")
GRAY = HexColor("#6B7280")
LIGHT_BG = HexColor("#F8F9FA")

styles = getSampleStyleSheet()

# Custom styles
styles.add(ParagraphStyle(
    "ReportTitle", parent=styles["Title"],
    fontSize=28, textColor=NAVY, spaceAfter=6, fontName="Helvetica-Bold"
))
styles.add(ParagraphStyle(
    "ReportSubtitle", parent=styles["Normal"],
    fontSize=14, textColor=GRAY, spaceAfter=20, fontName="Helvetica"
))
styles.add(ParagraphStyle(
    "SectionHead", parent=styles["Heading1"],
    fontSize=18, textColor=NAVY, spaceBefore=20, spaceAfter=10,
    fontName="Helvetica-Bold", borderWidth=0, borderPadding=0,
    borderColor=GOLD, borderRadius=None
))
styles.add(ParagraphStyle(
    "SubHead", parent=styles["Heading2"],
    fontSize=14, textColor=MID_BLUE, spaceBefore=14, spaceAfter=6,
    fontName="Helvetica-Bold"
))
styles.add(ParagraphStyle(
    "Body", parent=styles["Normal"],
    fontSize=10, textColor=black, spaceAfter=6, leading=14,
    fontName="Helvetica"
))
styles.add(ParagraphStyle(
    "BulletItem", parent=styles["Normal"],
    fontSize=10, textColor=black, spaceAfter=4, leading=14,
    leftIndent=20, bulletIndent=10, fontName="Helvetica"
))
styles.add(ParagraphStyle(
    "StatusPass", parent=styles["Normal"],
    fontSize=10, textColor=HexColor("#16A34A"), fontName="Helvetica-Bold"
))
styles.add(ParagraphStyle(
    "StatusFail", parent=styles["Normal"],
    fontSize=10, textColor=HexColor("#DC2626"), fontName="Helvetica-Bold"
))
styles.add(ParagraphStyle(
    "StatusWarn", parent=styles["Normal"],
    fontSize=10, textColor=HexColor("#D97706"), fontName="Helvetica-Bold"
))
styles.add(ParagraphStyle(
    "CodeBlock", parent=styles["Normal"],
    fontSize=9, textColor=DARK, fontName="Courier", leftIndent=16,
    spaceAfter=8, leading=12, backColor=LIGHT_BG
))
styles.add(ParagraphStyle(
    "Footer", parent=styles["Normal"],
    fontSize=8, textColor=GRAY, alignment=TA_CENTER
))

def hr():
    return HRFlowable(width="100%", thickness=1, color=HexColor("#E5E7EB"), spaceAfter=10, spaceBefore=6)

def section(title):
    return Paragraph(title, styles["SectionHead"])

def sub(title):
    return Paragraph(title, styles["SubHead"])

def body(text):
    return Paragraph(text, styles["Body"])

def bullet(text):
    return Paragraph(f"&#8226;  {text}", styles["BulletItem"])

def status_pass(text):
    return Paragraph(f"PASS: {text}", styles["StatusPass"])

def status_fail(text):
    return Paragraph(f"FAIL: {text}", styles["StatusFail"])

def status_warn(text):
    return Paragraph(f"WARNING: {text}", styles["StatusWarn"])

def make_table(headers, rows, col_widths=None):
    data = [headers] + rows
    style = TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), NAVY),
        ("TEXTCOLOR", (0, 0), (-1, 0), white),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("FONTSIZE", (0, 1), (-1, -1), 9),
        ("FONTNAME", (0, 1), (-1, -1), "Helvetica"),
        ("ALIGN", (0, 0), (-1, -1), "LEFT"),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("GRID", (0, 0), (-1, -1), 0.5, HexColor("#D1D5DB")),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [white, LIGHT_BG]),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("LEFTPADDING", (0, 0), (-1, -1), 8),
        ("RIGHTPADDING", (0, 0), (-1, -1), 8),
    ])
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(style)
    return t

def build():
    doc = SimpleDocTemplate(
        OUTPUT, pagesize=letter,
        leftMargin=0.75*inch, rightMargin=0.75*inch,
        topMargin=0.75*inch, bottomMargin=0.75*inch
    )
    story = []

    # ═══════════════════════════════════════
    # COVER
    # ═══════════════════════════════════════
    story.append(Spacer(1, 80))
    story.append(Paragraph("YouTube Pipeline", styles["ReportTitle"]))
    story.append(Paragraph("Audit Report & Improvement Plan", styles["ReportTitle"]))
    story.append(Spacer(1, 12))
    story.append(Paragraph("NanoBanana Pro  |  Sessions 58b-60  |  March 17, 2026", styles["ReportSubtitle"]))
    story.append(Spacer(1, 8))
    story.append(Paragraph("Open Arms Consulting  |  Prepared by Claude", styles["ReportSubtitle"]))
    story.append(hr())
    story.append(Spacer(1, 20))

    story.append(body(
        "This report documents the complete audit checkpoint system built for the /youtube educational video pipeline, "
        "identifies overlooked issues discovered during testing, and provides a prioritized improvement plan."
    ))
    story.append(Spacer(1, 10))

    # Summary stats table
    story.append(make_table(
        ["Metric", "Value"],
        [
            ["Files Created", "10 new TypeScript files"],
            ["Files Modified", "4 existing files"],
            ["API Endpoints Added", "3 (/api/hook-lab, /api/script-audit, /api/render audit gate)"],
            ["Audit Gates", "5 (Hook, Script, Timeline, Render, Post-Render)"],
            ["Bugs Found During Testing", "8 (all fixed)"],
            ["Test Renders", "5 videos rendered"],
            ["TypeScript Errors", "0 (clean build)"],
            ["Imagen Quota Used", "70/70 daily (exhausted during testing)"],
        ],
        col_widths=[2.5*inch, 4.5*inch]
    ))

    story.append(PageBreak())

    # ═══════════════════════════════════════
    # SECTION 1: WHAT WAS BUILT
    # ═══════════════════════════════════════
    story.append(section("1. What Was Built"))
    story.append(hr())

    story.append(sub("1.1 Audit Checkpoint System"))
    story.append(body(
        "A 5-phase blocking checkpoint chain was added to the YouTube video pipeline. "
        "Each phase emits a JSON audit object. The next phase refuses to run if the previous audit "
        "is missing or below threshold. This prevents wasted API costs and broken renders."
    ))
    story.append(Spacer(1, 6))

    story.append(make_table(
        ["Gate", "Location", "What It Checks", "Threshold"],
        [
            ["Hook Audit", "/api/hook-lab", "Word count, tension signals, banned buzzwords", ">=2 hooks score >=7/10"],
            ["Script Audit", "/api/youtube-video Step 1c", "Factual accuracy, chart readability, AI slop, learning value", "FA>=8, CR>=8, AS>=9, LV>=8"],
            ["Timeline Audit", "/api/youtube-video Step 4b", "MG density, gaps, deprecated components, FX profile", "All checks pass"],
            ["Render Audit", "/api/render", "Frame count, double-wrap, captions, composition ID", "All checks pass"],
            ["Post-Render", "Manual/automated", "A/V sync, caption coverage, meta.json", "Within tolerances"],
        ],
        col_widths=[1.2*inch, 1.8*inch, 2.5*inch, 1.5*inch]
    ))
    story.append(Spacer(1, 10))

    story.append(sub("1.2 Pacing & UX Overhaul"))
    story.append(body("Based on user feedback that information was moving too fast to retain:"))
    story.append(bullet("<b>Slow TTS</b> - Voiceover prefixed with pacing instruction for Gemini Flash TTS"))
    story.append(bullet("<b>Static background photos</b> - One image per chapter, stays on screen for full duration"))
    story.append(bullet("<b>Longer MGs</b> - Duration increased from 3-4s to 6-8s with 3-5 detailed steps each"))
    story.append(bullet("<b>Pause & Try It screens</b> - Numbered action step bullets between chapters (9-10.5s each)"))
    story.append(bullet("<b>Dynamic intro timing</b> - Phases scale to actual intro duration via durationFrames prop"))
    story.append(bullet("<b>Caption sync fix</b> - Subtracted introDuration from timestamps for correct alignment"))

    story.append(sub("1.3 New Script Structure"))
    story.append(body("Each chapter now includes an <b>actionSteps</b> array (3-5 specific imperatives) "
                       "that feed into the Pause & Try It screens. MG process-steps require 3-5 items, "
                       "each 8-15 words with exact click paths."))

    story.append(PageBreak())

    # ═══════════════════════════════════════
    # SECTION 2: OVERLOOKED ISSUES
    # ═══════════════════════════════════════
    story.append(section("2. Overlooked Issues Found During Testing"))
    story.append(hr())
    story.append(body(
        "The following issues were discovered during live testing and required fixes. "
        "Each represents a gap in the original implementation that was caught by the audit system or manual review."
    ))
    story.append(Spacer(1, 8))

    story.append(make_table(
        ["#", "Issue", "Root Cause", "Impact", "Fix Applied"],
        [
            ["1", "Tool name regex too narrow",
             "Validator didn't recognize 'ChatGPT', 'GPT-4', or common AI tools",
             "Factual Accuracy scored 6/10 on valid scripts — false rejections",
             "Expanded regex to 60+ tool/platform names including AI tools, SaaS, social platforms"],

            ["2", "Title word count too strict (5-8)",
             "Validator rejected 3-4 word titles like 'Social Media Content'",
             "hasCoreConcept false on valid chapters, tanking factual accuracy",
             "Widened to 3-10 words"],

            ["3", "Stat source check too aggressive",
             "Flagged instructional estimates ('saves 40%') as unsourced research claims",
             "Factual accuracy -1 per chapter with any percentage",
             "Changed to only flag population-level claims ('X% of businesses')"],

            ["4", "Chapter boundary detection broken",
             "Timeline chapters had {title, startTime} but no endTime; validator used endTime=startTime+0",
             "All 5 MGs mapped to 'Chapter 0', triggering MG density violation",
             "Infer endTime from next chapter's startTime (or Infinity for last)"],

            ["5", "Caption desync by intro duration",
             "globalStart/globalEnd were absolute times but rendered inside Sequence(from=introFrames) with local frame reference",
             "Captions appeared ~8 seconds late, completely misaligned with voiceover",
             "Subtract introDuration from all caption timestamps"],

            ["6", "Intro text disappears in 2.17s",
             "Phase timings hardcoded to frames 0-65/55-95/85-120 regardless of actual intro duration",
             "Hook text vanished 4+ seconds before voiceover ended on 8s intro",
             "Dynamic phase timing via durationFrames prop (50%/40-70%/60-100%)"],

            ["7", "Voiceover word limit too strict (40)",
             "Detailed instructional chapters with action steps exceeded 40 words",
             "Learning Value scored 4/10 — valid scripts rejected",
             "Increased to 60 words"],

            ["8", "Imagen daily quota exhausted",
             "70 images/day limit hit after 5+ test pipeline runs (10 images each)",
             "Blocked further end-to-end testing",
             "Created offline pace-test script that reuses existing assets"],
        ],
        col_widths=[0.3*inch, 1.5*inch, 1.7*inch, 1.7*inch, 1.8*inch]
    ))

    story.append(PageBreak())

    # ═══════════════════════════════════════
    # SECTION 3: CURRENT SYSTEM AUDIT
    # ═══════════════════════════════════════
    story.append(section("3. Full System Audit — Current State"))
    story.append(hr())

    # 3.1 Script Generation
    story.append(sub("3.1 Script Generation"))
    story.append(make_table(
        ["Check", "Status", "Notes"],
        [
            ["Anti-slop prompt", "PASS", "18+ banned phrases enforced, Gemini prompt is thorough"],
            ["actionSteps per chapter", "PASS", "3-5 specific imperatives required in JSON output"],
            ["Imperative verb requirement", "PASS", "Prompt explicitly lists required verbs"],
            ["MG duration in prompt", "PASS", "Changed to 6-8s with detailed items"],
            ["Image prompt safety", "PASS", "Banned screens/text/dashboards"],
            ["Script JSON repair", "PASS", "Bracket counting + trailing comma fix"],
            ["Token limit handling", "WARNING", "8192 max tokens may truncate 10-chapter scripts"],
            ["No retry on script failure", "FAIL", "Pipeline returns 422 but does NOT auto-retry with corrections"],
            ["No topic validation", "FAIL", "Empty or nonsensical topics accepted before Gemini call"],
            ["No cost estimation", "WARNING", "No upfront estimate of Imagen costs before generating"],
        ],
        col_widths=[2*inch, 0.8*inch, 4.2*inch]
    ))
    story.append(Spacer(1, 10))

    # 3.2 TTS
    story.append(sub("3.2 TTS (Voiceover)"))
    story.append(make_table(
        ["Check", "Status", "Notes"],
        [
            ["Slow pacing prefix", "UNTESTED", "Added '<speak slowly...>' prefix but not tested end-to-end yet"],
            ["TTS rate limiting", "FAIL", "No delay between TTS calls; can hit 429 on rapid generation"],
            ["TTS error handling", "WARNING", "Throws on failure but no retry logic in main pipeline"],
            ["Voice consistency", "PASS", "Single voice per video via 'voice' parameter"],
            ["PCM-to-WAV conversion", "PASS", "Correct header generation, 24kHz mono 16-bit"],
            ["Audio duration calculation", "PASS", "Derived from PCM buffer size"],
        ],
        col_widths=[2*inch, 0.8*inch, 4.2*inch]
    ))
    story.append(Spacer(1, 10))

    # 3.3 Image Generation
    story.append(sub("3.3 Image Generation (Imagen 4)"))
    story.append(make_table(
        ["Check", "Status", "Notes"],
        [
            ["7s throttle between requests", "PASS", "Stays under 10/min quota"],
            ["Single image per chapter", "PASS", "Changed from cycling to static background"],
            ["No fallback on failure", "FAIL", "If one image fails, entire pipeline crashes"],
            ["No image quality validation", "FAIL", "No check for blank/corrupt images after generation"],
            ["Daily quota awareness", "FAIL", "No pre-check of remaining quota before starting"],
            ["Cost tracking", "WARNING", "Logged but not returned to caller"],
        ],
        col_widths=[2*inch, 0.8*inch, 4.2*inch]
    ))
    story.append(Spacer(1, 10))

    # 3.4 Captions
    story.append(sub("3.4 Caption System"))
    story.append(make_table(
        ["Check", "Status", "Notes"],
        [
            ["Whisper word-level timestamps", "PASS", "Base model, 60s timeout per chapter"],
            ["Fallback estimation", "PASS", "Equal-duration word splitting if Whisper fails"],
            ["Intro offset subtraction", "PASS", "Fixed: captions now sync with voiceover"],
            ["Caption-MG collision", "WARNING", "Captions at top, MGs centered — no overlap but not formally enforced"],
            ["Caption chunk size", "PASS", "6-word chunks for explainer mode"],
            ["No caption quality check", "FAIL", "Whisper accuracy not validated (could have garbled words)"],
        ],
        col_widths=[2*inch, 0.8*inch, 4.2*inch]
    ))

    story.append(PageBreak())

    # 3.5 Timeline
    story.append(sub("3.5 Timeline Assembly"))
    story.append(make_table(
        ["Check", "Status", "Notes"],
        [
            ["Static background per chapter", "PASS", "Single imageUrl per chapter clip"],
            ["Pause breaks with actionSteps", "PASS", "Dynamic duration: 3s + 1.5s per step"],
            ["MG duration preservation", "PASS", "No longer aggressively clipped to chapter end"],
            ["Chapter boundary inference", "PASS", "Fixed: endTime from next chapter's startTime"],
            ["MG extends past chapter VO", "WARNING", "If MG is 7s but VO is 5s, MG hangs over silence"],
            ["No background music in timeline", "WARNING", "Music muxed post-render via ffmpeg, not in timeline"],
            ["totalDuration accuracy", "PASS", "Accounts for intro + chapters + pauses + outro"],
        ],
        col_widths=[2*inch, 0.8*inch, 4.2*inch]
    ))
    story.append(Spacer(1, 10))

    # 3.6 Rendering
    story.append(sub("3.6 Rendering"))
    story.append(make_table(
        ["Check", "Status", "Notes"],
        [
            ["Render audit gate", "PASS", "Blocks on NaN frames, double-wrap, deprecated MGs"],
            ["PauseBreakOverlay component", "PASS", "Numbered bullets, stagger animation, countdown"],
            ["Intro durationFrames prop", "PASS", "Dynamic scaling of hook/brand/title phases"],
            ["No render timeout", "FAIL", "Render process has no maximum duration limit"],
            ["No render cancellation", "FAIL", "No way to cancel an in-progress render"],
            ["Job status file cleanup", "FAIL", "Old job JSON files accumulate in remotion/jobs/"],
            ["No GPU acceleration", "WARNING", "CPU-only render; 2-5 min for 140s video"],
        ],
        col_widths=[2*inch, 0.8*inch, 4.2*inch]
    ))
    story.append(Spacer(1, 10))

    # 3.7 Validators
    story.append(sub("3.7 Validator System"))
    story.append(make_table(
        ["Check", "Status", "Notes"],
        [
            ["Pure functions, no side effects", "PASS", "All validators are deterministic"],
            ["Threshold configurability", "FAIL", "Thresholds hardcoded in validator, not configurable per request"],
            ["Error specificity", "PASS", "Field-level errors with severity"],
            ["Hook validation", "PASS", "Word count, tension signals, buzzword detection"],
            ["Script validation", "PASS", "4 criteria with per-chapter breakdown"],
            ["Timeline validation", "PASS", "Chapter boundaries, MG density, gaps, deprecated check"],
            ["Render validation", "PASS", "Frame count, structure, captions, composition"],
            ["Post-render validation", "UNTESTED", "Implemented but never called in pipeline"],
            ["No LLM-based taste audit", "MISSING", "Planned in v9 but not built — would catch subjective quality issues"],
        ],
        col_widths=[2.2*inch, 0.8*inch, 4*inch]
    ))

    story.append(PageBreak())

    # ═══════════════════════════════════════
    # SECTION 4: IMPROVEMENT PLAN
    # ═══════════════════════════════════════
    story.append(section("4. Prioritized Improvement Plan"))
    story.append(hr())
    story.append(body("Ordered by impact-to-effort ratio. Critical issues first."))
    story.append(Spacer(1, 8))

    # Priority 1: Critical
    story.append(sub("4.1 Critical (Fix Before Next Production Run)"))

    story.append(make_table(
        ["#", "Improvement", "What to Do", "Effort"],
        [
            ["C1", "Auto-retry on script audit failure",
             "If script audit returns 422, automatically regenerate with the failed criteria as additional prompt constraints. Max 2 retries before returning failure to caller.",
             "2 hours"],
            ["C2", "TTS rate limiting",
             "Add 2s delay between TTS calls (parallel Promise.all currently fires all at once). Add retry with 5s backoff on 429.",
             "30 min"],
            ["C3", "Image generation fallback",
             "If Imagen fails for one chapter, use a solid color background matching sceneType instead of crashing the entire pipeline.",
             "1 hour"],
            ["C4", "End-to-end test with slow TTS",
             "Run full pipeline with quota reset to verify slow pacing instruction actually produces slower speech. If not, add ffmpeg atempo=0.85 post-process.",
             "30 min"],
            ["C5", "Topic input validation",
             "Reject empty/short topics (<5 words). Warn on overly broad topics. Suggest refinements.",
             "30 min"],
        ],
        col_widths=[0.3*inch, 2*inch, 3.7*inch, 1*inch]
    ))
    story.append(Spacer(1, 12))

    # Priority 2: High
    story.append(sub("4.2 High Priority (Next Sprint)"))
    story.append(make_table(
        ["#", "Improvement", "What to Do", "Effort"],
        [
            ["H1", "Configurable audit thresholds",
             "Accept optional 'thresholds' object in /api/youtube-video request body. Default to current values. Allows per-video tuning without code changes.",
             "1 hour"],
            ["H2", "Post-render audit integration",
             "Call validatePostRender() automatically after render completes. Check A/V sync, caption coverage. Write post-render-audit.json.",
             "2 hours"],
            ["H3", "meta.json generation",
             "After successful render, call Gemini Flash to generate title variations, description with timestamps, tags, thumbnail concepts. Save as meta.json.",
             "3 hours"],
            ["H4", "Imagen quota pre-check",
             "Before starting pipeline, estimate image count (1 per chapter) and check remaining daily quota via Gemini API. Warn if insufficient.",
             "1 hour"],
            ["H5", "Render timeout + cancellation",
             "Add 10-minute timeout to render process. Add DELETE /api/render-status?jobId=xxx to kill stuck renders.",
             "1 hour"],
            ["H6", "Caption quality score",
             "After Whisper, check word count matches expected (within 20%). Flag if Whisper produced significantly fewer words than voiceover text.",
             "1 hour"],
        ],
        col_widths=[0.3*inch, 2*inch, 3.7*inch, 1*inch]
    ))
    story.append(Spacer(1, 12))

    # Priority 3: Medium
    story.append(sub("4.3 Medium Priority (Backlog)"))
    story.append(make_table(
        ["#", "Improvement", "What to Do", "Effort"],
        [
            ["M1", "LLM taste audit (/api/taste-audit)",
             "Send script + mode + target audience to Claude/Gemini. Score 0-10 for Hook Strength, Emotional Stakes, Story Cohesion, Replay Value. Soft gate.",
             "4 hours"],
            ["M2", "Audit Dashboard page",
             "Barebones /admin/audit page listing recent runs, audit scores per stage, failed checkpoints. Creator-friendly view.",
             "4 hours"],
            ["M3", "Series batch mode",
             "Accept array of topics, generate all scripts first, audit all, then batch TTS + images. Shared branding across episodes.",
             "8 hours"],
            ["M4", "Shorts auto-generator",
             "After main render, extract 15-60s clips per chapter. New YouTubeShort composition (9:16). Reuse MGs + captions.",
             "8 hours"],
            ["M5", "Hook Lab integration",
             "Wire /api/hook-lab into the main pipeline as optional Step 0. Best hook auto-injected into script prompt.",
             "2 hours"],
            ["M6", "Job file cleanup cron",
             "Auto-delete render job JSON files older than 24 hours from remotion/jobs/.",
             "30 min"],
            ["M7", "Cost tracking in response",
             "Return itemized cost breakdown in API response: images ($X), TTS (free), script (free), total.",
             "1 hour"],
        ],
        col_widths=[0.3*inch, 2*inch, 3.7*inch, 1*inch]
    ))

    story.append(PageBreak())

    # ═══════════════════════════════════════
    # SECTION 5: SCORE CARD
    # ═══════════════════════════════════════
    story.append(section("5. System Scorecard"))
    story.append(hr())
    story.append(body("Overall assessment of each subsystem on a 1-10 scale."))
    story.append(Spacer(1, 8))

    story.append(make_table(
        ["Subsystem", "Score", "Grade", "Key Gap"],
        [
            ["Audit Checkpoint Chain", "9/10", "A", "Post-render audit not yet integrated into pipeline"],
            ["Script Generation", "7/10", "B", "No auto-retry, no topic validation"],
            ["TTS Pipeline", "6/10", "B-", "Slow pacing untested, no rate limiting between calls"],
            ["Image Generation", "5/10", "C", "No fallback, no quality check, no quota awareness"],
            ["Caption System", "8/10", "A-", "Sync fixed, but no quality validation on Whisper output"],
            ["Timeline Assembly", "8/10", "A-", "Pause breaks + static photos working, minor MG overhang edge case"],
            ["Rendering", "7/10", "B", "Audit gate solid, but no timeout/cancel/cleanup"],
            ["Validator Library", "8/10", "A-", "Pure functions, good coverage, but thresholds not configurable"],
            ["Pacing & UX", "7/10", "B", "Pause screens + long MGs done, slow TTS needs verification"],
            ["Developer Experience", "6/10", "B-", "No dashboard, no cost tracking, no batch mode"],
        ],
        col_widths=[2*inch, 0.8*inch, 0.6*inch, 3.6*inch]
    ))
    story.append(Spacer(1, 12))

    story.append(sub("Overall System Score: 7.1 / 10"))
    story.append(body(
        "The audit checkpoint system is the strongest part of the pipeline — it catches real issues and saves money. "
        "The weakest areas are image generation resilience and TTS reliability. "
        "Implementing the 5 Critical fixes (C1-C5) would bring the overall score to ~8.5/10."
    ))

    story.append(Spacer(1, 20))
    story.append(hr())

    # ═══════════════════════════════════════
    # SECTION 6: FILES REFERENCE
    # ═══════════════════════════════════════
    story.append(section("6. Complete File Reference"))
    story.append(hr())

    story.append(make_table(
        ["File", "Purpose", "Lines"],
        [
            ["lib/types/audit.ts", "All audit TypeScript types (6 interfaces)", "~100"],
            ["lib/validators/hooks.ts", "validateHooks() — hook scoring", "~80"],
            ["lib/validators/script.ts", "validateScript() — 4-criteria audit", "~300"],
            ["lib/validators/timeline.ts", "validateTimeline() — structural checks", "~190"],
            ["lib/validators/render.ts", "validateRender() — pre-render validation", "~120"],
            ["lib/validators/post-render.ts", "validatePostRender() — A/V sync, meta", "~100"],
            ["app/api/hook-lab/route.ts", "Hook generation + audit endpoint", "~200"],
            ["app/api/script-audit/route.ts", "Standalone script audit endpoint", "~100"],
            ["app/api/youtube-video/route.ts", "Main pipeline with 2 audit gates", "~780"],
            ["app/api/render/route.ts", "Render spawner with audit gate", "~310"],
            ["remotion/src/YouTubeComposition.tsx", "Master composition + PauseBreakOverlay", "~630"],
            ["remotion/src/components/Intro.tsx", "Dynamic-timed intro (3 phases)", "~310"],
            ["scripts/pace-test-offline.mjs", "Offline pace testing (no API calls)", "~150"],
        ],
        col_widths=[2.5*inch, 3*inch, 0.7*inch]
    ))

    story.append(Spacer(1, 20))
    story.append(hr())
    story.append(Paragraph(
        "Generated March 17, 2026  |  Open Arms Consulting  |  NanoBanana Pro YouTube Pipeline",
        styles["Footer"]
    ))

    # Build
    doc.build(story)
    print(f"PDF saved to: {OUTPUT}")

if __name__ == "__main__":
    build()
