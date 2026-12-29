import asyncio
import os
import subprocess
import time
import urllib.request
import edge_tts
from playwright.sync_api import sync_playwright

BASE_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production"
BACKEND_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\backend"
TMP_DIR = os.path.join(BASE_DIR, "temp_v2")
os.makedirs(TMP_DIR, exist_ok=True)

VOICE_TEXT = (
    "أهلاً بكم في أكاديميةِ أَلْوَاح، المنصةِ التعليميةِ المتكاملةِ لتحفيظِ القرآنِ الكريمِ وتعليمِ العلومِ الشرعيةِ والتجويد. "
    "تقدمُ الأكاديميةُ نظاماً إلكترونياً متطوراً لمتابعةِ الطالبِ والمعلم، وإدارةِ الحضورِ والغياب، والتقاريرِ الماليةِ والأكاديميةِ الدقيقة. "
    "كما تضمُّ الأكاديميةُ مصحفاً إلكترونياً مدمجاً، ومكتبةً علميةً تفتحُ الكتبَ مباشرةً داخلَ المنصة، ونظامَ تسميعٍ وتقييمٍ ذكياً يتابعُ تقدمَ الطالبِ آلياً. "
    "وتوفرُ أكاديميةُ أَلْوَاح قسمَ الإجازاتِ والبرامجِ العلمية، الذي يشملُ إجازاتِ القرآنِ الكريمِ بالسندِ المتصلِ إلى النبيِّ صلى الله عليه وسلم بمختلفِ الروايات، "
    "ودوراتِ التجويدِ للكبارِ والصغارِ المؤهلةِ للإجازةِ بالسندِ المتصل، وإجازاتٍ في الحديثِ الشريف. "
    "أكاديميةُ أَلْوَاح — حفظٌ متقن، وعلمٌ نافع، ومتابعةٌ مستمرة."
)

VOICE_MP3 = os.path.join(TMP_DIR, "voiceover_v2.mp3")
FINAL_MP4 = os.path.join(BASE_DIR, "alwah_promo_facebook_9x16.mp4")
APP_URL = "http://127.0.0.1:8787"


async def build_voice():
    comm = edge_tts.Communicate(VOICE_TEXT, "ar-SA-HamedNeural", rate="+0%")
    await comm.save(VOICE_MP3)


def get_audio_duration(path: str) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        text=True,
    ).strip()
    return float(out)


def main():
    print("1) Generating Arabic voiceover (no music)...")
    asyncio.run(build_voice())
    audio_dur = get_audio_duration(VOICE_MP3)
    print(f"Voiceover duration: {audio_dur:.2f}s")

    print("2) Preparing local D1 migrations...")
    subprocess.run(
        ["npx.cmd", "wrangler", "d1", "migrations", "apply", "alwah-db", "--local"],
        cwd=BACKEND_DIR,
        input="y\n",
        text=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    seed_sql = os.path.join(BASE_DIR, "temp", "seed_local.sql")
    if os.path.exists(seed_sql):
        subprocess.run(
            ["npx.cmd", "wrangler", "d1", "execute", "alwah-db", "--local", f"--file={seed_sql}"],
            cwd=BACKEND_DIR,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )

    print("3) Starting local Wrangler server...")
    server = subprocess.Popen(
        ["npx.cmd", "wrangler", "dev", "--local", "--port", "8787"],
        cwd=BACKEND_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    video_path = None
    try:
        ready = False
        for _ in range(35):
            try:
                with urllib.request.urlopen(f"{APP_URL}/api/health", timeout=1) as r:
                    if r.status == 200:
                        ready = True
                        break
            except Exception:
                time.sleep(1)
        if not ready:
            raise RuntimeError("Local server did not start in time")

        print("4) Recording real browser screens...")
        vid_dir = os.path.join(TMP_DIR, "rec")
        os.makedirs(vid_dir, exist_ok=True)

        with sync_playwright() as p:
            browser = p.chromium.launch(channel="msedge", headless=True)
            context = browser.new_context(
                viewport={"width": 432, "height": 768},
                is_mobile=True,
                has_touch=True,
                record_video_dir=vid_dir,
                record_video_size={"width": 720, "height": 1280},
            )
            page = context.new_page()

            # Splash + Login
            page.goto(f"{APP_URL}/login", wait_until="networkidle")
            page.wait_for_timeout(1800)

            # Sign in as seeded admin (01000000001 / Admin@123456 or 123456)
            inputs = page.locator("input")
            inputs.nth(0).fill("01000000001")
            inputs.nth(1).fill("Admin@123456")
            page.locator("button[type='submit']").click()
            page.wait_for_timeout(2500)

            # If still on login, try fallback password 123456
            if "/login" in page.url:
                inputs.nth(1).fill("123456")
                page.locator("button[type='submit']").click()
                page.wait_for_timeout(2500)

            routes = [
                "/admin",
                "/admin/users",
                "/teacher/recitation",
                "/mushaf",
                "/admin/books",
                "/admin/reports",
                "/ijazat",
            ]
            for route in routes:
                page.goto(f"{APP_URL}{route}", wait_until="networkidle")
                page.wait_for_timeout(2400)
                page.mouse.wheel(0, 380)
                page.wait_for_timeout(1800)

            video_path = page.video.path()
            context.close()
            browser.close()

        print("5) Merging screen recording + Arabic voiceover...")
        subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                video_path,
                "-i",
                VOICE_MP3,
                "-vf",
                "scale=1080:1920:flags=lanczos",
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-shortest",
                FINAL_MP4,
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        print(f"DONE: {FINAL_MP4}")
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
