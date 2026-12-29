import json
import os
import subprocess
import time
import urllib.request
from playwright.sync_api import sync_playwright

BASE_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production"
BACKEND_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\backend"
TEMP_DIR = os.path.join(BASE_DIR, "temp_film")
APP_URL = "http://127.0.0.1:8787"

OUT_1080P = os.path.join(BASE_DIR, "alwah_documentary_film_1080p.mp4")
OUT_MOBILE = os.path.join(BASE_DIR, "alwah_documentary_mobile_9x16.mp4")


def run_ffmpeg(args: list[str]):
    subprocess.run(["ffmpeg", "-y", *args], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def make_ken_burns_clip(img_path: str, duration: float, title: str, subtitle: str, out_mp4: str, badge: str = "أكاديمية أَلْوَاح"):
    # Render a sleek motion-graphics HTML wrapper around the documentary image and record it cleanly,
    # OR use ffmpeg zoompan + drawtext? Playwright HTML overlay gives crisp Arabic RTL typography (Cairo/Amiri)!
    html_path = out_mp4.replace(".mp4", ".html")
    img_uri = "file:///" + img_path.replace("\\", "/")
    html = f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@500;700;800&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 1280px; height: 720px; overflow: hidden;
    font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
    background: #041E17; color: #fff; position: relative;
  }}
  .bg {{
    position: absolute; inset: 0;
    background-image: url('{img_uri}');
    background-size: cover; background-position: center;
    animation: kenburns {duration:.2f}s ease-out forwards;
  }}
  @keyframes kenburns {{
    0% {{ transform: scale(1.0) translate(0, 0); }}
    100% {{ transform: scale(1.09) translate(-12px, -8px); }}
  }}
  .vignette {{
    position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(4,30,23,0.28) 0%, rgba(4,30,23,0.12) 45%, rgba(4,30,23,0.88) 100%);
  }}
  .top-pill {{
    position: absolute; top: 34px; right: 44px;
    background: rgba(6, 95, 70, 0.9); border: 1.5px solid #F59E0B;
    padding: 8px 22px; border-radius: 999px; font-size: 20px; font-weight: 800; color: #FDE68A;
    box-shadow: 0 8px 24px rgba(0,0,0,0.35);
    animation: slideIn 0.9s ease-out forwards;
  }}
  .bottom-card {{
    position: absolute; bottom: 42px; right: 44px; left: 44px;
    border-right: 6px solid #F59E0B; padding-right: 22px;
    animation: fadeUp 1.0s ease-out forwards;
  }}
  .title {{ font-size: 42px; font-weight: 800; color: #FFFFFF; text-shadow: 0 4px 16px rgba(0,0,0,0.6); }}
  .sub {{ font-size: 24px; font-weight: 600; color: #FDE68A; margin-top: 6px; text-shadow: 0 2px 10px rgba(0,0,0,0.6); }}
  @keyframes slideIn {{ from {{ opacity: 0; transform: translateY(-16px); }} to {{ opacity: 1; transform: translateY(0); }} }}
  @keyframes fadeUp {{ from {{ opacity: 0; transform: translateY(20px); }} to {{ opacity: 1; transform: translateY(0); }} }}
</style>
</head>
<body>
  <div class="bg"></div>
  <div class="vignette"></div>
  <div class="top-pill">{badge}</div>
  <div class="bottom-card">
    <div class="title">{title}</div>
    <div class="sub">{subtitle}</div>
  </div>
</body>
</html>"""
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html)
    return html_path


def make_motion_card_html(out_html: str, badge: str, title: str, subtitle: str, cards: list[tuple[str, str]]):
    cards_html = "".join(
        f'<div class="card"><div class="c-title">{t}</div><div class="c-desc">{d}</div></div>'
        for t, d in cards
    )
    html = f"""<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
  @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@500;700;800&display=swap');
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 1280px; height: 720px; overflow: hidden;
    font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
    background: radial-gradient(circle at top right, #065F46 0%, #042F24 55%, #021813 100%);
    color: #fff; display: flex; flex-direction: column; justify-content: center; padding: 60px;
  }}
  .badge {{
    align-self: flex-start; background: rgba(245, 158, 11, 0.16);
    border: 1.5px solid #F59E0B; color: #FDE68A; padding: 8px 22px;
    border-radius: 999px; font-size: 20px; font-weight: 800; margin-bottom: 18px;
  }}
  h1 {{ font-size: 48px; font-weight: 800; margin-bottom: 10px; }}
  p.sub {{ font-size: 24px; color: #A7F3D0; margin-bottom: 36px; }}
  .grid {{ display: grid; grid-template-columns: repeat({len(cards)}, 1fr); gap: 22px; }}
  .card {{
    background: rgba(255,255,255,0.07); border: 1.5px solid rgba(253, 230, 138, 0.3);
    border-radius: 20px; padding: 26px; backdrop-filter: blur(8px);
    animation: popIn 0.8s ease-out forwards;
  }}
  .c-title {{ font-size: 26px; font-weight: 800; color: #FDE68A; margin-bottom: 10px; }}
  .c-desc {{ font-size: 19px; line-height: 1.65; color: #ECFDF5; }}
  @keyframes popIn {{ from {{ opacity: 0; transform: translateY(18px); }} to {{ opacity: 1; transform: translateY(0); }} }}
</style>
</head>
<body>
  <div class="badge">{badge}</div>
  <h1>{title}</h1>
  <p class="sub">{subtitle}</p>
  <div class="grid">{cards_html}</div>
</body>
</html>"""
    with open(out_html, "w", encoding="utf-8") as f:
        f.write(html)


def record_html_clip(p, html_path: str, duration: float, out_mp4: str):
    vid_dir = os.path.join(TEMP_DIR, "tmp_vid")
    os.makedirs(vid_dir, exist_ok=True)
    browser = p.chromium.launch(channel="msedge", headless=True)
    ctx = browser.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=vid_dir, record_video_size={"width": 1280, "height": 720})
    page = ctx.new_page()
    page.goto("file:///" + html_path.replace("\\", "/"), wait_until="load")
    page.wait_for_timeout(int((duration + 0.6) * 1000))
    vpath = page.video.path()
    ctx.close()
    browser.close()
    run_ffmpeg(["-i", vpath, "-t", f"{duration:.3f}", "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", out_mp4])
    os.remove(vpath)


def merge_audio_video(video_mp4: str, audio_mp3: str, duration: float, out_mp4: str):
    run_ffmpeg([
        "-i", video_mp4, "-i", audio_mp3,
        "-t", f"{duration:.3f}",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
        "-c:a", "aac", "-b:a", "192k",
        out_mp4
    ])


def main():
    with open(os.path.join(TEMP_DIR, "chapters.json"), "r", encoding="utf-8") as f:
        chapters = {c["id"]: c for c in json.load(f)}

    # Start local Wrangler server for real platform screen recordings
    server = subprocess.Popen(
        ["npx.cmd", "wrangler", "dev", "--local", "--port", "8787"],
        cwd=BACKEND_DIR, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    try:
        for _ in range(35):
            try:
                with urllib.request.urlopen(f"{APP_URL}/api/health", timeout=1) as r:
                    if r.status == 200:
                        break
            except Exception:
                time.sleep(1)

        with sync_playwright() as p:
            # 1) 01_roots: Nursery + Kuttab (split 25.42s into 12.7s Nursery + 12.72s Kuttab)
            d01 = chapters["01_roots"]["duration"]
            h_nursery = make_ken_burns_clip(os.path.join(TEMP_DIR, "scene_nursery.jpg"), d01 / 2, "١. مرحلة الحضانة والتأسيس", "بداية رحلة الطفل مع الحروف والتربية الإيمانية", os.path.join(TEMP_DIR, "v01a.mp4"), "الجمعية الشرعية")
            h_kuttab = make_ken_burns_clip(os.path.join(TEMP_DIR, "scene_kuttab.jpg"), d01 - d01 / 2, "٢. كُتّاب الجمعية الشرعية", "تعلّم القراءة وحفظ القرآن الكريم منذ الصغر", os.path.join(TEMP_DIR, "v01b.mp4"), "الجمعية الشرعية")
            record_html_clip(p, h_nursery, d01 / 2, os.path.join(TEMP_DIR, "v01a.mp4"))
            record_html_clip(p, h_kuttab, d01 - d01 / 2, os.path.join(TEMP_DIR, "v01b.mp4"))
            c01_txt = os.path.join(TEMP_DIR, "c01.txt")
            with open(c01_txt, "w") as f:
                f.write(f"file '{TEMP_DIR}\\v01a.mp4'\nfile '{TEMP_DIR}\\v01b.mp4'\n")
            run_ffmpeg(["-f", "concat", "-safe", "0", "-i", c01_txt, "-c", "copy", os.path.join(TEMP_DIR, "v01.mp4")])
            merge_audio_video(os.path.join(TEMP_DIR, "v01.mp4"), chapters["01_roots"]["mp3"], d01, os.path.join(TEMP_DIR, "final_01.mp4"))

            # 2) 02_academy: Adults & Youth Halaqa + Progression
            d02 = chapters["02_academy"]["duration"]
            h_acad = make_ken_burns_clip(os.path.join(TEMP_DIR, "scene_adults.jpg"), d02, "٣. أَكادِيمِيَّةُ أَلْوَاح", "مفتوحة للصغار والشباب والكبار لحفظ القرآن وإتقانه", os.path.join(TEMP_DIR, "v02.mp4"), "أكاديمية أَلْوَاح")
            record_html_clip(p, h_acad, d02, os.path.join(TEMP_DIR, "v02.mp4"))
            merge_audio_video(os.path.join(TEMP_DIR, "v02.mp4"), chapters["02_academy"]["mp3"], d02, os.path.join(TEMP_DIR, "final_02.mp4"))

            # 3) 03_offline_online: Motion graphic comparison + online student scene
            d03 = chapters["03_offline_online"]["duration"]
            h_mode = os.path.join(TEMP_DIR, "v03a.html")
            make_motion_card_html(
                h_mode, "نظام الدراسة المرن", "الحضور المباشر والتعليم عن بُعد",
                "نفس الاهتمام والمتابعة في الحالتين",
                [
                    ("الحضور بالمقر (أوفلاين)", "انتظام في الحلقات بالمواعيد المحددة مع متابعة التسميع والتقييم المباشر."),
                    ("التعليم عن بُعد (أونلاين)", "التسجيل من أي مكان — ٣ أيام أسبوعيًا بالتنسيق بين الطالب والمعلم."),
                ],
            )
            h_on = make_ken_burns_clip(os.path.join(TEMP_DIR, "scene_online.jpg"), d03 - d03 / 2, "التعليم عن بُعد (أونلاين)", "متابعة وتسميع وتقييم إلكتروني من أي مكان", os.path.join(TEMP_DIR, "v03b.mp4"), "أكاديمية أَلْوَاح")
            record_html_clip(p, h_mode, d03 / 2, os.path.join(TEMP_DIR, "v03a.mp4"))
            record_html_clip(p, h_on, d03 - d03 / 2, os.path.join(TEMP_DIR, "v03b.mp4"))
            c03_txt = os.path.join(TEMP_DIR, "c03.txt")
            with open(c03_txt, "w") as f:
                f.write(f"file '{TEMP_DIR}\\v03a.mp4'\nfile '{TEMP_DIR}\\v03b.mp4'\n")
            run_ffmpeg(["-f", "concat", "-safe", "0", "-i", c03_txt, "-c", "copy", os.path.join(TEMP_DIR, "v03.mp4")])
            merge_audio_video(os.path.join(TEMP_DIR, "v03.mp4"), chapters["03_offline_online"]["mp3"], d03, os.path.join(TEMP_DIR, "final_03.mp4"))

            # 4) Real platform screen recording (04_platform_intro, 05_platform_recitation, 06_ijazah part 2, 07_library)
            vid_dir = os.path.join(TEMP_DIR, "tmp_vid")
            browser = p.chromium.launch(channel="msedge", headless=True)

            # Clip 04: Registration -> Login -> Dashboard -> Users -> Classes
            d04 = chapters["04_platform_intro"]["duration"]
            ctx = browser.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=vid_dir, record_video_size={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(f"{APP_URL}/login", wait_until="networkidle")
            page.wait_for_timeout(1800)
            # Click register tab briefly to show student registration
            reg_btn = page.locator("button:has-text('افتح حساباً')")
            if reg_btn.count() > 0:
                reg_btn.first.click()
                page.wait_for_timeout(2600)
                page.locator("button:has-text('سجل الدخول')").first.click()
                page.wait_for_timeout(1000)
            inputs = page.locator("input")
            inputs.nth(0).fill("01000000001")
            inputs.nth(1).fill("Admin@123456")
            page.locator("button[type='submit']").click()
            page.wait_for_timeout(2500)
            if "/login" in page.url:
                inputs.nth(1).fill("123456")
                page.locator("button[type='submit']").click()
                page.wait_for_timeout(2500)
            page.goto(f"{APP_URL}/admin", wait_until="networkidle")
            page.wait_for_timeout(4500)
            page.mouse.wheel(0, 320)
            page.wait_for_timeout(2200)
            page.goto(f"{APP_URL}/admin/users", wait_until="networkidle")
            page.wait_for_timeout(4000)
            page.mouse.wheel(0, 400)
            page.wait_for_timeout(2500)
            page.goto(f"{APP_URL}/admin/classes", wait_until="networkidle")
            page.wait_for_timeout(3500)
            v04_raw = page.video.path()
            ctx.close()
            run_ffmpeg(["-i", v04_raw, "-t", f"{d04:.3f}", "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", os.path.join(TEMP_DIR, "v04.mp4")])
            os.remove(v04_raw)
            merge_audio_video(os.path.join(TEMP_DIR, "v04.mp4"), chapters["04_platform_intro"]["mp3"], d04, os.path.join(TEMP_DIR, "final_04.mp4"))

            # Clip 05: Daily Recitation -> Mushaf -> Reports & Top Students
            d05 = chapters["05_platform_recitation"]["duration"]
            ctx = browser.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=vid_dir, record_video_size={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(f"{APP_URL}/login", wait_until="networkidle")
            page.locator("input").nth(0).fill("01000000001")
            page.locator("input").nth(1).fill("Admin@123456")
            page.locator("button[type='submit']").click()
            page.wait_for_timeout(1800)
            if "/login" in page.url:
                page.locator("input").nth(1).fill("123456")
                page.locator("button[type='submit']").click()
                page.wait_for_timeout(1800)
            page.goto(f"{APP_URL}/teacher/recitation", wait_until="networkidle")
            page.wait_for_timeout(5000)
            page.goto(f"{APP_URL}/mushaf", wait_until="networkidle")
            page.wait_for_timeout(4500)
            page.goto(f"{APP_URL}/admin/reports", wait_until="networkidle")
            page.wait_for_timeout(4500)
            page.mouse.wheel(0, 420)
            page.wait_for_timeout(3500)
            v05_raw = page.video.path()
            ctx.close()
            run_ffmpeg(["-i", v05_raw, "-t", f"{d05:.3f}", "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", os.path.join(TEMP_DIR, "v05.mp4")])
            os.remove(v05_raw)
            merge_audio_video(os.path.join(TEMP_DIR, "v05.mp4"), chapters["05_platform_recitation"]["mp3"], d05, os.path.join(TEMP_DIR, "final_05.mp4"))

            # Clip 06: Ijazat books scene (half) + real /ijazat platform page (half)
            d06 = chapters["06_ijazah"]["duration"]
            h_ij = make_ken_burns_clip(os.path.join(TEMP_DIR, "scene_ijazah.jpg"), d06 / 2, "الإجازات والأسانيد العلمية", "برواية العشر • متون الحديث • متون التجويد — بأسانيد متصلة", os.path.join(TEMP_DIR, "v06a.mp4"), "أكاديمية أَلْوَاح")
            record_html_clip(p, h_ij, d06 / 2, os.path.join(TEMP_DIR, "v06a.mp4"))
            ctx = browser.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=vid_dir, record_video_size={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(f"{APP_URL}/login", wait_until="networkidle")
            page.locator("input").nth(0).fill("01000000001")
            page.locator("input").nth(1).fill("Admin@123456")
            page.locator("button[type='submit']").click()
            page.wait_for_timeout(1500)
            if "/login" in page.url:
                page.locator("input").nth(1).fill("123456")
                page.locator("button[type='submit']").click()
                page.wait_for_timeout(1500)
            page.goto(f"{APP_URL}/ijazat", wait_until="networkidle")
            page.wait_for_timeout(int((d06 - d06 / 2) * 1000) + 1000)
            v06_raw = page.video.path()
            ctx.close()
            run_ffmpeg(["-i", v06_raw, "-t", f"{d06 - d06 / 2:.3f}", "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", os.path.join(TEMP_DIR, "v06b.mp4")])
            os.remove(v06_raw)
            c06_txt = os.path.join(TEMP_DIR, "c06.txt")
            with open(c06_txt, "w") as f:
                f.write(f"file '{TEMP_DIR}\\v06a.mp4'\nfile '{TEMP_DIR}\\v06b.mp4'\n")
            run_ffmpeg(["-f", "concat", "-safe", "0", "-i", c06_txt, "-c", "copy", os.path.join(TEMP_DIR, "v06.mp4")])
            merge_audio_video(os.path.join(TEMP_DIR, "v06.mp4"), chapters["06_ijazah"]["mp3"], d06, os.path.join(TEMP_DIR, "final_06.mp4"))

            # Clip 07: Scientific Library (/admin/books)
            d07 = chapters["07_library"]["duration"]
            ctx = browser.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=vid_dir, record_video_size={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(f"{APP_URL}/login", wait_until="networkidle")
            page.locator("input").nth(0).fill("01000000001")
            page.locator("input").nth(1).fill("Admin@123456")
            page.locator("button[type='submit']").click()
            page.wait_for_timeout(1500)
            if "/login" in page.url:
                page.locator("input").nth(1).fill("123456")
                page.locator("button[type='submit']").click()
                page.wait_for_timeout(1500)
            page.goto(f"{APP_URL}/admin/books", wait_until="networkidle")
            page.wait_for_timeout(int(d07 * 1000) + 1000)
            v07_raw = page.video.path()
            ctx.close()
            browser.close()
            run_ffmpeg(["-i", v07_raw, "-t", f"{d07:.3f}", "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", os.path.join(TEMP_DIR, "v07.mp4")])
            os.remove(v07_raw)
            merge_audio_video(os.path.join(TEMP_DIR, "v07.mp4"), chapters["07_library"]["mp3"], d07, os.path.join(TEMP_DIR, "final_07.mp4"))

            # Clip 08: Outro motion-graphics card
            d08 = chapters["08_outro"]["duration"]
            h_out = os.path.join(TEMP_DIR, "v08.html")
            make_motion_card_html(
                h_out, "الجمعية الشرعية", "أَكادِيمِيَّةُ أَلْوَاح",
                "رحلة تبدأ بالتأسيس، وتمتد بالتعليم، وتسمو بالإتقان والإسناد",
                [
                    ("من الجذور", "الحضانة ← كُتّاب الجمعية الشرعية ← أكاديمية أَلْوَاح"),
                    ("للجميع", "حضوري بالمقر وأونلاين — للصغار والكبار"),
                    ("العلم الأصيل", "حفظ • تجويد • إجازات بالسند المتصل • منصة ذكية"),
                ],
            )
            record_html_clip(p, h_out, d08, os.path.join(TEMP_DIR, "v08.mp4"))
            merge_audio_video(os.path.join(TEMP_DIR, "v08.mp4"), chapters["08_outro"]["mp3"], d08, os.path.join(TEMP_DIR, "final_08.mp4"))

        # Concatenate all 8 final chapters
        all_txt = os.path.join(TEMP_DIR, "all_final.txt")
        with open(all_txt, "w") as f:
            for i in range(1, 9):
                f.write(f"file '{TEMP_DIR}\\final_0{i}.mp4'\n")
        run_ffmpeg(["-f", "concat", "-safe", "0", "-i", all_txt, "-c", "copy", OUT_1080P])
        print(f"1080p Film ready: {OUT_1080P}")

        # Build 9:16 mobile/Facebook version cleanly framed on emerald background
        run_ffmpeg([
            "-i", OUT_1080P,
            "-vf", "scale=1080:-2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#042F24",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "copy",
            OUT_MOBILE
        ])
        print(f"Mobile 9:16 Film ready: {OUT_MOBILE}")
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
