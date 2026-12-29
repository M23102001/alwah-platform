import asyncio
import os
import subprocess
import time
import urllib.request
import edge_tts
from playwright.sync_api import sync_playwright

BASE_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production"
BACKEND_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\backend"
TEMP_DIR = os.path.join(BASE_DIR, "temp_mobile_v4")
os.makedirs(TEMP_DIR, exist_ok=True)
APP_URL = "http://127.0.0.1:8787"
OUT_MP4 = os.path.join(BASE_DIR, "alwah_mobile_detailed_9x16.mp4")

CHAPTERS = [
    {
        "id": "01_student_home",
        "text": (
            "أهلاً بكمْ في أَكادِيمِيَّةِ، أَلْوَاحْ على الهاتفِ؛ حيثُ يدخلُ الطالبُ بسهولةٍ بِرَمْزِ الدُّخُولِ الخَاصِّ بِهِ "
            "ليجدَ لوحتَه الشخصيةَ، وسورتَه الحاليةَ، وسجلَّ التسميعِ والواجباتِ اليوميةِ."
        ),
    },
    {
        "id": "02_exam_honoring",
        "text": (
            "وبعدَ إتمامِ حفظِ كلِّ سورةٍ، يُجري للطالبِ معلمُه اختباراً مخصصاً للتثبيتِ والإتقانِ، "
            "ثُمَّ يُكرَّمُ الطالبُ بشهاداتِ التقديرِ ولوحةِ الشرفِ."
        ),
    },
    {
        "id": "03_ranks_competitions",
        "text": (
            "كما تضمُّ المنصةُ نظامَ التقييماتِ الدقيقةِ، وترتيبَ الأوائلِ، والمسابقاتِ القرآنيةَ الدوريةَ "
            "لتحفيزِ الطلابِ على التميّزِ والمنافسةِ الشريفةِ."
        ),
    },
    {
        "id": "04_mushaf_ijazat",
        "text": (
            "إلى جانبِ المصحفِ الإلكترونيِّ المدمجِ، والمكتبةِ العلميةِ، وقسمِ الإجازاتِ بالسندِ المتصلِ "
            "بروايةِ العشرِ ومتونِ الحديثِ والتجويدِ. أَكادِيمِيَّةُ، أَلْوَاحْ... عِلْمٌ وإتقانٌ في جيبِك."
        ),
    },
]


def run_ffmpeg(args: list[str]):
    subprocess.run(["ffmpeg", "-y", *args], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def get_dur(path: str) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", path],
        text=True,
    ).strip()
    return float(out)


async def build_voices():
    for ch in CHAPTERS:
        mp3 = os.path.join(TEMP_DIR, f"{ch['id']}.mp3")
        comm = edge_tts.Communicate(ch["text"], "ar-SA-HamedNeural", rate="+5%")
        await comm.save(mp3)
        ch["mp3"] = mp3
        ch["duration"] = get_dur(mp3)
        print(f"{ch['id']}: {ch['duration']:.2f}s")


def main():
    asyncio.run(build_voices())

    # Apply local migrations so 0015-0018 exist locally too
    subprocess.run(
        ["npx.cmd", "wrangler", "d1", "migrations", "apply", "alwah-db", "--local"],
        cwd=BACKEND_DIR,
        input="y\n",
        text=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    server = subprocess.Popen(
        ["npx.cmd", "wrangler", "dev", "--local", "--port", "8787"],
        cwd=BACKEND_DIR,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        for _ in range(35):
            try:
                with urllib.request.urlopen(f"{APP_URL}/api/health", timeout=1) as r:
                    if r.status == 200:
                        break
            except Exception:
                time.sleep(1)

        vid_dir = os.path.join(TEMP_DIR, "rec")
        os.makedirs(vid_dir, exist_ok=True)

        with sync_playwright() as p:
            b = p.chromium.launch(channel="msedge", headless=True)

            def record_mobile_routes(phone: str, routes: list[str], dur: float, out_name: str):
                ctx = b.new_context(
                    viewport={"width": 540, "height": 960},
                    is_mobile=True,
                    has_touch=True,
                    record_video_dir=vid_dir,
                    record_video_size={"width": 540, "height": 960},
                )
                page = ctx.new_page()
                page.goto(f"{APP_URL}/login", wait_until="networkidle")
                page.wait_for_timeout(1300)
                page.locator("input").nth(0).fill(phone)
                page.locator("input").nth(1).fill("Admin@123456")
                page.locator("button[type='submit']").click()
                page.wait_for_timeout(1400)
                if "/login" in page.url:
                    page.locator("input").nth(1).fill("123456")
                    page.locator("button[type='submit']").click()
                    page.wait_for_timeout(1400)

                per_route = max(1800, int((dur * 1000) / max(1, len(routes))))
                for r in routes:
                    page.goto(f"{APP_URL}{r}", wait_until="networkidle")
                    page.wait_for_timeout(per_route // 2)
                    page.mouse.wheel(0, 320)
                    page.wait_for_timeout(per_route // 2)

                raw = page.video.path()
                ctx.close()
                out_v = os.path.join(TEMP_DIR, out_name)
                run_ffmpeg([
                    "-i", raw, "-t", f"{dur:.3f}",
                    "-vf", "scale=1080:1920:flags=lanczos",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an",
                    out_v,
                ])
                os.remove(raw)
                return out_v

            # 01: Student Home & Schedule (logged in as student 01000000003 / ALW-1001)
            v1 = record_mobile_routes("ALW-1001", ["/student", "/student/schedule"], CHAPTERS[0]["duration"], "v1.mp4")
            # 02: Teacher Recitation (Surah Exam) + Student Certificates (Honoring)
            v2 = record_mobile_routes("01000000001", ["/teacher/recitation", "/admin/certificates"], CHAPTERS[1]["duration"], "v2.mp4")
            # 03: Evaluations, Top Students Reports & Competitions
            v3 = record_mobile_routes("01000000001", ["/admin/reports", "/competitions"], CHAPTERS[2]["duration"], "v3.mp4")
            # 04: Mushaf, Library & Ijazat
            v4 = record_mobile_routes("01000000001", ["/mushaf", "/admin/books", "/ijazat"], CHAPTERS[3]["duration"], "v4.mp4")

            b.close()

        all_txt = os.path.join(TEMP_DIR, "all.txt")
        with open(all_txt, "w") as f:
            for idx, (ch, v) in enumerate(zip(CHAPTERS, [v1, v2, v3, v4]), 1):
                fin = os.path.join(TEMP_DIR, f"fin_{idx}.mp4")
                run_ffmpeg([
                    "-i", v, "-i", ch["mp3"],
                    "-t", f"{ch['duration']:.3f}",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
                    "-c:a", "aac", "-b:a", "192k",
                    fin,
                ])
                f.write(f"file '{fin}'\n")

        run_ffmpeg(["-f", "concat", "-safe", "0", "-i", all_txt, "-c", "copy", OUT_MP4])
        print("DONE:", OUT_MP4)
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
