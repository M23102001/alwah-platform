import json
import os
import subprocess

BASE_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production"
CLIPS_DIR = os.path.join(BASE_DIR, "temp", "clips")
OUT_DIR = os.path.join(BASE_DIR, "output")
META_PATH = os.path.join(BASE_DIR, "temp", "timeline_meta.json")


def main():
    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)

    scenes = meta["scenes"]
    clips = [os.path.join(CLIPS_DIR, f"scene_{s['id']}.mp4") for s in scenes]
    audio_path = os.path.join(OUT_DIR, "alwah_voiceover.mp3")
    ass_path = os.path.join(OUT_DIR, "alwah_captions.ass")
    raw_video = os.path.join(BASE_DIR, "temp", "stitched_no_subs.mp4")
    final_mp4 = os.path.join(OUT_DIR, "alwah_promo_1080p.mp4")

    # 1. Concat all 8 1080p clips cleanly via concat demuxer (exact duration match with timeline_meta)
    concat_txt = os.path.join(BASE_DIR, "temp", "concat_list.txt")
    with open(concat_txt, "w", encoding="utf-8") as f:
        for c in clips:
            f.write(f"file '{c}'\n")

    subprocess.run([
        "ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", concat_txt,
        "-i", audio_path,
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
        "-c:a", "aac", "-b:a", "192k", "-shortest", raw_video
    ], check=True)

    # 2. Burn synchronized RTL Arabic ASS captions onto 1080p MP4
    ass_escaped = ass_path.replace("\\", "/").replace(":", "\\:")
    subprocess.run([
        "ffmpeg", "-y", "-i", raw_video,
        "-vf", f"ass='{ass_escaped}'",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart",
        final_mp4
    ], check=True)

    print(f"Final 1080p MP4 built -> {final_mp4}")


if __name__ == "__main__":
    main()
