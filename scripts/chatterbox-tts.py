#!/usr/bin/python3
"""
Local Chatterbox TTS — zero-cost voice cloning.
Called by NanoBanana pipeline for YouTube video narration.

Usage:
    python3 chatterbox-tts.py --text "Hello world" --voice ~/nanobanana/assets/voice-sample.wav --output /tmp/output.wav

Outputs JSON: {"duration_seconds": 3.5, "output_path": "/tmp/output.wav"}
"""

import argparse
import json
import sys
import wave

def get_wav_duration(path: str) -> float:
    """Get duration of WAV file in seconds."""
    with wave.open(path, 'r') as wf:
        frames = wf.getnframes()
        rate = wf.getframerate()
        return frames / rate

def main():
    parser = argparse.ArgumentParser(description="Chatterbox TTS")
    parser.add_argument("--text", required=True, help="Text to speak")
    parser.add_argument("--voice", required=True, help="Path to voice sample WAV")
    parser.add_argument("--output", required=True, help="Output WAV path")
    args = parser.parse_args()

    try:
        from chatterbox.tts import ChatterboxTTS
        import torch

        device = "mps" if torch.backends.mps.is_available() else "cpu"
        model = ChatterboxTTS.from_pretrained(device=device)

        wav_tensor = model.generate(
            args.text,
            audio_prompt_path=args.voice,
        )

        # Save output
        import torchaudio
        torchaudio.save(args.output, wav_tensor, model.sr)

        duration = get_wav_duration(args.output)

        print(json.dumps({
            "duration_seconds": round(duration, 3),
            "output_path": args.output,
        }))

    except ImportError:
        print(json.dumps({
            "error": "chatterbox-tts not installed. Run: pip install chatterbox-tts",
            "duration_seconds": 0,
        }))
        sys.exit(1)
    except Exception as e:
        print(json.dumps({
            "error": str(e),
            "duration_seconds": 0,
        }))
        sys.exit(1)

if __name__ == "__main__":
    main()
