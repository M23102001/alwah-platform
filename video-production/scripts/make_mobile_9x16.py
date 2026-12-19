import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production")
OUT_DIR = ROOT / "output"
TEMP_DIR = ROOT / "temp"

STITCHED_MP4 = TEMP_DIR / "stitched_no_subs.mp4"
ASS_DESKTOP = OUT_DIR / "alwah_captions.ass"
ASS_MOBILE = TEMP_DIR / "alwah_captions_mobile.ass"
BG_PNG = TEMP_DIR / "mobile_bg_9x16.png"
MOBILE_MP4 = OUT_DIR / "alwah_promo_mobile_9x16.mp4"


def render_bg_png() -> None:
    html = """<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@600;800;900&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    width: 1080px;
    height: 1920px;
    font-family: 'Cairo', Tahoma, sans-serif;
    background: radial-gradient(circle at 50% 25%, #0b6e52 0%, #064e3b 48%, #022c22 100%);
    color: #fff;
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    overflow: hidden;
  }
  .pattern {
    position: absolute;
    inset: 0;
    opacity: 0.08;
    background-image: radial-gradient(#fbbf24 1.5px, transparent 1.5px);
    background-size: 36px 36px;
  }
  .top-brand {
    margin-top: 150px;
    text-align: center;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
  }
  .badge {
    display: inline-block;
    padding: 10px 28px;
    border-radius: 999px;
    background: rgba(217, 119, 6, 0.22);
    border: 2px solid #f59e0b;
    color: #fde68a;
    font-size: 28px;
    font-weight: 800;
  }
  .title {
    font-size: 74px;
    font-weight: 900;
    color: #ffffff;
    letter-spacing: 0.5px;
  }
  .subtitle {
    font-size: 32px;
    font-weight: 700;
    color: #d1fae5;
  }
  .video-frame {
    position: absolute;
    top: 514px;
    left: 14px;
    width: 1052px;
    height: 597px;
    border-radius: 22px;
    border: 4px solid rgba(245, 158, 11, 0.85);
    background: #011f18;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
    z-index: 1;
  }
  .footer {
    position: absolute;
    bottom: 110px;
    text-align: center;
    z-index: 2;
    color: #a7f3d0;
    font-size: 28px;
    font-weight: 700;
  }
</style>
</head>
<body>
  <div class="pattern"></div>
  <div class="top-brand">
    <div class="badge">مَكْتَبُ تَحْفِيظِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ</div>
    <div class="title">مَنَصَّةُ أَلْوَاحَ</div>
    <div class="subtitle">رِحْلَةٌ تَبْدَأُ مِنَ الصِّغَرِ مَعَ الْقُرْآنِ وَالْعِلْمِ</div>
  </div>
  <div class="video-frame"></div>
  <div class="footer">حَضَانَةٌ • كُتَّابٌ • حَلَقَاتٌ عَنْ بُعْدٍ • اخْتِبَارَاتٌ وَمُسَابَقَاتٌ</div>
</body>
</html>"""
    html_path = TEMP_DIR / "mobile_bg.html"
    html_path.write_text(html, encoding="utf-8")
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page(viewport={"width": 1080, "height": 1920})
        page.goto(html_path.as_uri(), wait_until="networkidle")
        page.wait_for_timeout(400)
        page.screenshot(path=str(BG_PNG))
        browser.close()


def build_mobile_ass() -> None:
    text = ASS_DESKTOP.read_text(encoding="utf-8")
    text = text.replace("PlayResX: 1920", "PlayResX: 1080")
    text = text.replace("PlayResY: 1080", "PlayResY: 1920")
    text = text.replace(
        "Style: Default,Cairo,52,&H00FFFFFF,&H000000FF,&H00022C22,&HC0022C22,-1,0,0,0,100,100,0,0,3,12,0,2,80,80,55,1",
        "Style: Default,Cairo,56,&H00FFFFFF,&H000000FF,&H00022C22,&HC0022C22,-1,0,0,0,100,100,0,0,3,14,0,2,60,60,460,1",
    )
    ASS_MOBILE.write_text(text, encoding="utf-8")


def main() -> None:
    render_bg_png()
    build_mobile_ass()
    ass_escaped = str(ASS_MOBILE).replace("\\", "/").replace(":", "\\:")
    filter_complex = (
        f"[1:v]scale=1040:585:flags=lanczos[vid];"
        f"[0:v][vid]overlay=20:520:shortest=1[comp];"
        f"[comp]ass='{ass_escaped}'[outv]"
    )
    cmd = [
        "ffmpeg", "-y",
        "-loop", "1", "-i", str(BG_PNG),
        "-i", str(STITCHED_MP4),
        "-filter_complex", filter_complex,
        "-map", "[outv]",
        "-map", "1:a",
        "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k",
        "-movflags", "+faststart",
        "-shortest",
        str(MOBILE_MP4),
    ]
    subprocess.run(cmd, check=True)
    print(f"Mobile 9:16 MP4 built -> {MOBILE_MP4}")


if __name__ == "__main__":
    main()
