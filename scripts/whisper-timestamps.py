#!/usr/bin/env python3
"""Get word-level timestamps from a WAV file using Whisper."""

import sys
import json
import whisper

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Usage: whisper-timestamps.py <wav-file>"}))
        sys.exit(1)
    
    wav_path = sys.argv[1]
    
    try:
        model = whisper.load_model("base")
        result = model.transcribe(wav_path, word_timestamps=True)
        
        words = []
        for segment in result.get("segments", []):
            for word_info in segment.get("words", []):
                words.append({
                    "word": word_info["word"].strip(),
                    "start": round(word_info["start"], 3),
                    "end": round(word_info["end"], 3),
                })
        
        print(json.dumps({
            "success": True,
            "text": result.get("text", "").strip(),
            "words": words,
            "duration": round(result["segments"][-1]["end"], 3) if result.get("segments") else 0,
        }))
    except Exception as e:
        print(json.dumps({"error": str(e)}))
        sys.exit(1)

if __name__ == "__main__":
    main()
