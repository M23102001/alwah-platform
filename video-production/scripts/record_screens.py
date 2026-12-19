import json
import os
import subprocess
import time
from playwright.sync_api import sync_playwright

BASE_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production"
CLIPS_DIR = os.path.join(BASE_DIR, "temp", "clips")
META_PATH = os.path.join(BASE_DIR, "temp", "timeline_meta.json")
BACKEND_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\backend"
APP_URL = "http://127.0.0.1:8787"

os.makedirs(CLIPS_DIR, exist_ok=True)


def convert_to_mp4(webm_path: str, duration_s: float, out_mp4: str):
    subprocess.run([
        "ffmpeg", "-y", "-i", webm_path, "-t", f"{duration_s:.3f}",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", out_mp4
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(webm_path)


def smooth_scroll(page, total_px: int, steps: int = 12, pause_ms: int = 280):
    delta = total_px / steps
    for _ in range(steps):
        page.mouse.wheel(0, delta)
        page.wait_for_timeout(pause_ms)


def main():
    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)
    scenes = {s["id"]: s for s in meta["scenes"]}

    # Start local wrangler dev server against isolated local D1
    server = subprocess.Popen(
        ["npx.cmd", "wrangler", "dev", "--local", "--port", "8787"],
        cwd=BACKEND_DIR,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    try:
        # Wait for local server to be ready
        for _ in range(30):
            try:
                import urllib.request
                with urllib.request.urlopen(f"{APP_URL}/api/health", timeout=1) as r:
                    if r.status == 200:
                        break
            except Exception:
                time.sleep(1)

        tmp_vid_dir = os.path.join(CLIPS_DIR, "tmp_rec")
        os.makedirs(tmp_vid_dir, exist_ok=True)

        with sync_playwright() as p:
            browser = p.chromium.launch(channel="msedge", headless=True)

            # Helper to create authenticated student context & record a scene
            def record_student_scene(scene_id: int, actions_fn):
                sc = scenes[scene_id]
                dur = sc["end"] - sc["start"]
                ctx = browser.new_context(
                    viewport={"width": 1920, "height": 1080},
                    record_video_dir=tmp_vid_dir,
                    record_video_size={"width": 1920, "height": 1080},
                )
                page = ctx.new_page()
                page.goto(f"{APP_URL}/login", wait_until="networkidle")
                page.fill('input[placeholder*="Sibai"]', "01000000003")
                page.fill('input[type="password"]', "Student@123456")
                page.click('button[type="submit"]')
                page.wait_for_url("**/student**", timeout=15000)
                page.wait_for_timeout(800)

                t0 = time.time()
                actions_fn(page)
                elapsed = time.time() - t0
                remaining_ms = max(500, int((dur - elapsed) * 1000) + 600)
                page.wait_for_timeout(remaining_ms)

                vid_path = page.video.path()
                ctx.close()
                out_mp4 = os.path.join(CLIPS_DIR, f"scene_{scene_id}.mp4")
                convert_to_mp4(vid_path, dur, out_mp4)
                print(f"Recorded real platform scene {scene_id} ({dur:.2f}s) -> {out_mp4}")

            # Scene 4: Student Dashboard + Recitation History (اللوح + الماضي القريب والبعيد)
            def act_scene_4(page):
                page.wait_for_timeout(1800)
                smooth_scroll(page, 420, steps=10, pause_ms=260)
                page.wait_for_timeout(1500)
                page.click('a[href="/student/schedule"]')
                page.wait_for_url("**/student/schedule**", timeout=10000)
                page.wait_for_timeout(1500)
                smooth_scroll(page, 380, steps=10, pause_ms=260)

            record_student_scene(4, act_scene_4)

            # Scene 5: Surah Exams History & Scores
            def act_scene_5(page):
                smooth_scroll(page, 780, steps=12, pause_ms=250)
                page.wait_for_timeout(3000)

            record_student_scene(5, act_scene_5)

            # Scene 6: Competitions + Honor Certificates Wall
            def act_scene_6(page):
                page.click('a[href="/competitions"]')
                page.wait_for_url("**/competitions**", timeout=10000)
                page.wait_for_timeout(3200)
                page.click('a[href="/student/certificates"]')
                page.wait_for_url("**/student/certificates**", timeout=10000)
                page.wait_for_timeout(3000)

            record_student_scene(6, act_scene_6)

            # Scene 7: Books Library (Categories + PDF Preview)
            def act_scene_7(page):
                page.click('a[href="/student/library"]')
                page.wait_for_url("**/student/library**", timeout=10000)
                page.wait_for_timeout(2000)
                page.click('button:has-text("تجويد")')
                page.wait_for_timeout(1800)
                page.click('button:has-text("الكل")')
                page.wait_for_timeout(2000)

            record_student_scene(7, act_scene_7)

            browser.close()
    finally:
        server.terminate()
        server.wait(timeout=5)


if __name__ == "__main__":
    main()
