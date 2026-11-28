import sys
import json
import os
import subprocess
import numpy as np

def decode_audio_ffmpeg(audio_path: str, sr: int = 16000) -> np.ndarray:
    cmd = [
        "ffmpeg", "-nostdin", "-threads", "0",
        "-i", audio_path,
        "-f", "s16le", "-ac", "1", "-acodec", "pcm_s16le", "-ar", str(sr),
        "-"
    ]
    out = subprocess.check_output(cmd, stderr=subprocess.DEVNULL)
    return np.frombuffer(out, np.int16).flatten().astype(np.float32) / 32768.0

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "Missing audio_path argument"}))
        sys.exit(1)

    audio_path = sys.argv[1]
    model_size = sys.argv[2] if len(sys.argv) > 2 else os.environ.get("LOCAL_WHISPER_MODEL", "tiny")
    language = sys.argv[3] if len(sys.argv) > 3 else "en"

    if not os.path.exists(audio_path):
        print(json.dumps({"error": f"Audio file not found: {audio_path}"}))
        sys.exit(1)

    from faster_whisper import WhisperModel

    audio_data = decode_audio_ffmpeg(audio_path, 16000)

    def run_transcribe(device_name: str, compute: str):
        m = WhisperModel(model_size, device=device_name, compute_type=compute)
        segs_iter, inf = m.transcribe(
            audio_data,
            language=language,
            word_timestamps=True,
            vad_filter=True,
            vad_parameters=dict(min_silence_duration_ms=500),
            condition_on_previous_text=False,
            no_speech_threshold=0.6,
        )
        # Materialize generator inside try block so CUDA runtime errors are caught
        return list(segs_iter), inf

    try:
        segments_list, info = run_transcribe("cuda", "float16")
    except Exception:
        segments_list, info = run_transcribe("cpu", "int8")

    segments = []
    full_texts = []
    seg_id = 1

    for seg in segments_list:
        text = (seg.text or "").strip()
        if not text:
            continue
        words = []
        if seg.words:
            for w in seg.words:
                w_text = (w.word or "").strip()
                if not w_text:
                    continue
                words.append({
                    "word": w_text,
                    "start": round(float(w.start), 2),
                    "end": round(float(w.end), 2),
                    "confidence": round(float(getattr(w, "probability", 0.9)), 2),
                })

        segments.append({
            "id": seg_id,
            "start": round(float(seg.start), 2),
            "end": round(float(seg.end), 2),
            "text": text,
            "words": words,
        })
        full_texts.append(text)
        seg_id += 1

    result = {
        "language": getattr(info, "language", "en") or "en",
        "fullText": " ".join(full_texts),
        "segments": segments,
    }
    print(json.dumps(result))

if __name__ == "__main__":
    main()

