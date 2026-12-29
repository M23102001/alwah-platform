import asyncio
import json
import os
import subprocess
import time
import urllib.request
import edge_tts
from playwright.sync_api import sync_playwright

BASE_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production"
BACKEND_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\backend"
TEMP_DIR = os.path.join(BASE_DIR, "temp_v3")
os.makedirs(TEMP_DIR, exist_ok=True)
APP_URL = "http://127.0.0.1:8787"

OUT_1080P = os.path.join(BASE_DIR, "alwah_promo_v3_1080p.mp4")
OUT_MOBILE = os.path.join(BASE_DIR, "alwah_promo_v3_mobile_9x16.mp4")

CHAPTERS = [
    {
        "id": "01_roots_academy",
        "text": (
            "تبدأُ رحلةُ البناءِ منَ الحضانةِ، وتمتدُّ إلى كُتّابِ الجمعيةِ الشرعيةِ، "
            "لتصلَ إلى أَكادِيمِيَّةِ، أَلْوَاحْ؛ حيثُ يجدُ الصغارُ والكبارُ طريقَهم لحفظِ القرآنِ الكريمِ وإتقانِ علومِه."
        ),
    },
    {
        "id": "02_modes",
        "text": (
            "سواءٌ بالحضورِ المباشرِ في المقرِّ، أوْ بالتعلّمِ عنْ بُعدٍ ثلاثةَ أيامٍ أسبوعياً بالتنسيقِ معَ المعلمِ؛ "
            "متابعةٌ مستمرةٌ لا تتغيّرُ بتغيّرِ المكانِ."
        ),
    },
    {
        "id": "03_platform_live",
        "text": (
            "ومعَ منصةِ أَكادِيمِيَّةِ، أَلْوَاحْ الإلكترونيةِ، نُسجّلُ الطالبَ، ونُنظّمُ الحلقاتِ، "
            "ونُتابعُ التسميعَ اليوميَّ معَ المصحفِ المدمجِ، ونرصدُ التقديراتِ والأوائلَ والتقاريرَ بدقةٍ وسهولةٍ."
        ),
    },
    {
        "id": "04_ijazah_library",
        "text": (
            "وتمتدُّ المسيرةُ إلى الإجازاتِ العلميةِ بالسندِ المتصلِ بروايةِ العشرِ ومتونِ الحديثِ والتجويدِ لمنِ استوفى شروطَها، "
            "معَ مكتبةٍ علميةٍ مدمجةٍ داخلَ المنصةِ."
        ),
    },
    {
        "id": "05_outro",
        "text": (
            "أَكادِيمِيَّةُ، أَلْوَاحْ... تأسيسٌ، وتنظيمٌ، وإتقانٌ بالإسنادِ."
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
        comm = edge_tts.Communicate(ch["text"], "ar-SA-HamedNeural", rate="+7%")
        await comm.save(mp3)
        ch["mp3"] = mp3
        ch["duration"] = get_dur(mp3)
        print(f"{ch['id']}: {ch['duration']:.2f}s")


def write_animated_motion_html(path: str, mode: str, dur: float):
    img_nursery = "file:///" + os.path.join(BASE_DIR, "temp_film", "scene_nursery.jpg").replace("\\", "/")
    img_kuttab = "file:///" + os.path.join(BASE_DIR, "temp_film", "scene_kuttab.jpg").replace("\\", "/")
    img_adults = "file:///" + os.path.join(BASE_DIR, "temp_film", "scene_adults.jpg").replace("\\", "/")
    img_online = "file:///" + os.path.join(BASE_DIR, "temp_film", "scene_online.jpg").replace("\\", "/")
    img_ijazah = "file:///" + os.path.join(BASE_DIR, "temp_film", "scene_ijazah.jpg").replace("\\", "/")

    common_css = """
      @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@600;700;800;900&display=swap');
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body {
        width: 1280px; height: 720px; overflow: hidden;
        font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
        background: #032219; color: #fff; position: relative;
      }
      .orb {
        position: absolute; border-radius: 50%; filter: blur(60px); opacity: 0.45;
        animation: floatOrb 6s ease-in-out infinite alternate;
      }
      @keyframes floatOrb {
        0% { transform: translate(0, 0) scale(1); }
        100% { transform: translate(40px, -30px) scale(1.15); }
      }
      @keyframes slideUp {
        0% { opacity: 0; transform: translateY(36px) scale(0.96); }
        100% { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes pulseGlow {
        0%, 100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.45); }
        50% { box-shadow: 0 0 32px 8px rgba(245, 158, 11, 0.35); }
      }
      @keyframes progressFill {
        0% { width: 0%; }
        100% { width: 100%; }
      }
      @keyframes panImg {
        0% { transform: scale(1.0) translate(0, 0); }
        100% { transform: scale(1.12) translate(-18px, -10px); }
      }
    """

    if mode == "roots_academy":
        body = f"""
        <div class="orb" style="width:420px;height:420px;background:#10B981;top:-80px;right:-60px;"></div>
        <div class="orb" style="width:360px;height:360px;background:#F59E0B;bottom:-80px;left:-60px;animation-delay:1.5s;"></div>
        <div style="position:relative;z-index:2;height:100%;display:flex;flex-direction:column;justify-content:center;padding:52px 64px;">
          <div style="font-size:20px;font-weight:800;color:#FDE68A;margin-bottom:12px;animation:slideUp 0.5s ease-out both;">
            الجمعية الشرعية — منظومة تعليمية متكاملة
          </div>
          <h1 style="font-size:50px;font-weight:900;margin-bottom:32px;animation:slideUp 0.6s 0.15s ease-out both;">
            رحلةُ العلمِ تبدأُ منَ الجذور
          </h1>
          <div style="position:relative;height:6px;background:rgba(255,255,255,0.12);border-radius:99px;margin-bottom:28px;overflow:hidden;">
            <div style="height:100%;background:linear-gradient(90deg,#F59E0B,#10B981);animation:progressFill {dur:.2f}s linear forwards;"></div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:24px;">
            <div style="background:rgba(255,255,255,0.07);border:1.5px solid rgba(253,230,138,0.35);border-radius:22px;overflow:hidden;animation:slideUp 0.7s 0.3s ease-out both;">
              <div style="height:210px;overflow:hidden;"><img src="{img_nursery}" style="width:100%;height:100%;object-fit:cover;animation:panImg 8s ease-out forwards;" /></div>
              <div style="padding:18px;">
                <div style="font-size:24px;font-weight:800;color:#FDE68A;">١. الحضانة</div>
                <div style="font-size:16px;color:#D1FAE5;margin-top:4px;">التأسيس التربوي وتعلّم الحروف</div>
              </div>
            </div>
            <div style="background:rgba(255,255,255,0.07);border:1.5px solid rgba(253,230,138,0.35);border-radius:22px;overflow:hidden;animation:slideUp 0.7s 1.6s ease-out both;">
              <div style="height:210px;overflow:hidden;"><img src="{img_kuttab}" style="width:100%;height:100%;object-fit:cover;animation:panImg 8s ease-out forwards;" /></div>
              <div style="padding:18px;">
                <div style="font-size:24px;font-weight:800;color:#FDE68A;">٢. كُتّاب الجمعية الشرعية</div>
                <div style="font-size:16px;color:#D1FAE5;margin-top:4px;">القراءة وحفظ القرآن منذ الصغر</div>
              </div>
            </div>
            <div style="background:linear-gradient(135deg,rgba(6,95,70,0.9),rgba(4,47,36,0.95));border:2px solid #F59E0B;border-radius:22px;overflow:hidden;animation:slideUp 0.7s 3.0s ease-out both, pulseGlow 2.5s infinite;">
              <div style="height:210px;overflow:hidden;"><img src="{img_adults}" style="width:100%;height:100%;object-fit:cover;animation:panImg 8s ease-out forwards;" /></div>
              <div style="padding:18px;">
                <div style="font-size:24px;font-weight:800;color:#FDE68A;">٣. أَكادِيمِيَّةُ أَلْوَاح</div>
                <div style="font-size:16px;color:#ECFDF5;margin-top:4px;">مفتوحة للصغار والكبار وإتقان القرآن</div>
              </div>
            </div>
          </div>
        </div>"""
    elif mode == "modes":
        body = f"""
        <div class="orb" style="width:450px;height:450px;background:#059669;top:-100px;left:-80px;"></div>
        <div style="position:relative;z-index:2;height:100%;display:flex;flex-direction:column;justify-content:center;padding:52px 64px;">
          <div style="font-size:20px;font-weight:800;color:#FDE68A;margin-bottom:10px;animation:slideUp 0.5s ease-out both;">مرونة كاملة في التعلّم</div>
          <h1 style="font-size:46px;font-weight:900;margin-bottom:30px;animation:slideUp 0.6s 0.1s ease-out both;">الحضور المباشر والتعلّم عن بُعد</h1>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:30px;">
            <div style="background:rgba(255,255,255,0.08);border:2px solid rgba(16,185,129,0.5);border-radius:24px;overflow:hidden;animation:slideUp 0.7s 0.3s ease-out both;">
              <div style="height:250px;overflow:hidden;"><img src="{img_kuttab}" style="width:100%;height:100%;object-fit:cover;animation:panImg 8s ease-out forwards;" /></div>
              <div style="padding:22px;">
                <div style="font-size:28px;font-weight:800;color:#6EE7B7;">الحضور بالمقر (Offline)</div>
                <div style="font-size:18px;color:#ECFDF5;margin-top:8px;">انتظام يومي في الحلقات • تسميع وتقييم مباشر</div>
              </div>
            </div>
            <div style="background:rgba(255,255,255,0.08);border:2px solid #F59E0B;border-radius:24px;overflow:hidden;animation:slideUp 0.7s 1.2s ease-out both, pulseGlow 2.5s infinite;">
              <div style="height:250px;overflow:hidden;"><img src="{img_online}" style="width:100%;height:100%;object-fit:cover;animation:panImg 8s ease-out forwards;" /></div>
              <div style="padding:22px;">
                <div style="font-size:28px;font-weight:800;color:#FDE68A;">التعليم عن بُعد (Online)</div>
                <div style="font-size:18px;color:#ECFDF5;margin-top:8px;">من أي مكان • ٣ أيام أسبوعيًا بالتنسيق مع المعلم</div>
              </div>
            </div>
          </div>
        </div>"""
    elif mode == "ijazah":
        body = f"""
        <div class="orb" style="width:460px;height:460px;background:#D97706;bottom:-100px;right:-60px;"></div>
        <div style="position:relative;z-index:2;height:100%;display:grid;grid-template-columns:1.1fr 0.9fr;gap:36px;align-items:center;padding:52px 64px;">
          <div style="space-y:18px;">
            <div style="display:inline-block;background:rgba(245,158,11,0.18);border:1.5px solid #F59E0B;color:#FDE68A;padding:8px 20px;border-radius:999px;font-size:18px;font-weight:800;margin-bottom:16px;animation:slideUp 0.5s ease-out both;">
              مسار علمي رصين
            </div>
            <h1 style="font-size:44px;font-weight:900;margin-bottom:22px;animation:slideUp 0.6s 0.1s ease-out both;">الإجازات والأسانيد العلمية</h1>
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div style="background:rgba(255,255,255,0.08);border-right:5px solid #F59E0B;padding:14px 20px;border-radius:14px;font-size:21px;font-weight:700;animation:slideUp 0.6s 0.4s ease-out both;">
                • إجازة القرآن الكريم برواية العشر بالسند المتصل
              </div>
              <div style="background:rgba(255,255,255,0.08);border-right:5px solid #10B981;padding:14px 20px;border-radius:14px;font-size:21px;font-weight:700;animation:slideUp 0.6s 0.9s ease-out both;">
                • إجازات متون الحديث النبوي ومتون التجويد
              </div>
              <div style="background:rgba(255,255,255,0.08);border-right:5px solid #F59E0B;padding:14px 20px;border-radius:14px;font-size:21px;font-weight:700;animation:slideUp 0.6s 1.4s ease-out both;">
                • مكتبة علمية مدمجة بالمتون والكتب داخل المنصة
              </div>
            </div>
          </div>
          <div style="height:480px;border-radius:26px;overflow:hidden;border:2px solid #F59E0B;box-shadow:0 24px 50px rgba(0,0,0,0.45);animation:slideUp 0.8s 0.5s ease-out both;">
            <img src="{img_ijazah}" style="width:100%;height:100%;object-fit:cover;animation:panImg 9s ease-out forwards;" />
          </div>
        </div>"""
    else:  # outro
        body = """
        <div class="orb" style="width:520px;height:520px;background:#10B981;top:-120px;right:-100px;"></div>
        <div class="orb" style="width:440px;height:440px;background:#F59E0B;bottom:-120px;left:-80px;"></div>
        <div style="position:relative;z-index:2;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:60px;">
          <div style="width:120px;height:120px;border-radius:30px;background:linear-gradient(135deg,#059669,#064E3B);border:3px solid #F59E0B;display:flex;align-items:center;justify-content:center;font-size:56px;font-weight:900;color:#FDE68A;margin-bottom:26px;animation:slideUp 0.6s ease-out both, pulseGlow 2.2s infinite;">
            أ
          </div>
          <h1 style="font-size:64px;font-weight:900;color:#fff;animation:slideUp 0.7s 0.2s ease-out both;">أَكادِيمِيَّةُ أَلْوَاح</h1>
          <p style="font-size:30px;font-weight:700;color:#FDE68A;margin-top:14px;animation:slideUp 0.7s 0.4s ease-out both;">
            تأسيسٌ، وتنظيمٌ، وإتقانٌ بالإسناد
          </p>
        </div>"""

    html = f"""<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8" /><style>{common_css}</style></head><body>{body}</body></html>"""
    with open(path, "w", encoding="utf-8") as f:
        f.write(html)


def record_html(p, html_path: str, dur: float, out_mp4: str):
    vid_dir = os.path.join(TEMP_DIR, "rec")
    os.makedirs(vid_dir, exist_ok=True)
    b = p.chromium.launch(channel="msedge", headless=True)
    ctx = b.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=vid_dir, record_video_size={"width": 1280, "height": 720})
    page = ctx.new_page()
    page.goto("file:///" + html_path.replace("\\", "/"), wait_until="load")
    page.wait_for_timeout(int((dur + 0.5) * 1000))
    vpath = page.video.path()
    ctx.close()
    b.close()
    run_ffmpeg(["-i", vpath, "-t", f"{dur:.3f}", "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", out_mp4])
    os.remove(vpath)


def main():
    asyncio.run(build_voices())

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
            # 01: Animated motion-graphics roots + academy
            h1 = os.path.join(TEMP_DIR, "m01.html")
            write_animated_motion_html(h1, "roots_academy", CHAPTERS[0]["duration"])
            record_html(p, h1, CHAPTERS[0]["duration"], os.path.join(TEMP_DIR, "v01.mp4"))

            # 02: Animated motion-graphics Offline vs Online
            h2 = os.path.join(TEMP_DIR, "m02.html")
            write_animated_motion_html(h2, "modes", CHAPTERS[1]["duration"])
            record_html(p, h2, CHAPTERS[1]["duration"], os.path.join(TEMP_DIR, "v02.mp4"))

            # 03: REAL screen recording video of the platform (fast-paced walkthrough!)
            vid_dir = os.path.join(TEMP_DIR, "rec")
            b = p.chromium.launch(channel="msedge", headless=True)
            ctx = b.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=vid_dir, record_video_size={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(f"{APP_URL}/login", wait_until="networkidle")
            page.wait_for_timeout(1200)
            page.locator("input").nth(0).fill("01000000001")
            page.locator("input").nth(1).fill("Admin@123456")
            page.locator("button[type='submit']").click()
            page.wait_for_timeout(1500)
            if "/login" in page.url:
                page.locator("input").nth(1).fill("123456")
                page.locator("button[type='submit']").click()
                page.wait_for_timeout(1500)

            for route in ["/admin", "/admin/users", "/teacher/recitation", "/mushaf", "/admin/reports"]:
                page.goto(f"{APP_URL}{route}", wait_until="networkidle")
                page.wait_for_timeout(1800)
                page.mouse.wheel(0, 350)
                page.wait_for_timeout(1200)
            v03_raw = page.video.path()
            ctx.close()
            b.close()
            d03 = CHAPTERS[2]["duration"]
            run_ffmpeg(["-i", v03_raw, "-vf", "setpts=0.75*PTS,scale=1920:1080:flags=lanczos", "-t", f"{d03:.3f}", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", os.path.join(TEMP_DIR, "v03.mp4")])
            os.remove(v03_raw)

            # 04: Animated Ijazat motion graphics + real /ijazat & /admin/books screen video
            d04 = CHAPTERS[3]["duration"]
            h4 = os.path.join(TEMP_DIR, "m04.html")
            write_animated_motion_html(h4, "ijazah", d04 * 0.55)
            record_html(p, h4, d04 * 0.55, os.path.join(TEMP_DIR, "v04a.mp4"))

            b = p.chromium.launch(channel="msedge", headless=True)
            ctx = b.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=vid_dir, record_video_size={"width": 1280, "height": 720})
            page = ctx.new_page()
            page.goto(f"{APP_URL}/login", wait_until="networkidle")
            page.locator("input").nth(0).fill("01000000001")
            page.locator("input").nth(1).fill("Admin@123456")
            page.locator("button[type='submit']").click()
            page.wait_for_timeout(1200)
            if "/login" in page.url:
                page.locator("input").nth(1).fill("123456")
                page.locator("button[type='submit']").click()
                page.wait_for_timeout(1200)
            page.goto(f"{APP_URL}/ijazat", wait_until="networkidle")
            page.wait_for_timeout(3200)
            page.goto(f"{APP_URL}/admin/books", wait_until="networkidle")
            page.wait_for_timeout(3200)
            v04_raw = page.video.path()
            ctx.close()
            b.close()
            run_ffmpeg(["-i", v04_raw, "-t", f"{d04 - d04 * 0.55:.3f}", "-vf", "scale=1920:1080:flags=lanczos", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", os.path.join(TEMP_DIR, "v04b.mp4")])
            os.remove(v04_raw)
            c4 = os.path.join(TEMP_DIR, "c4.txt")
            with open(c4, "w") as f:
                f.write(f"file '{TEMP_DIR}\\v04a.mp4'\nfile '{TEMP_DIR}\\v04b.mp4'\n")
            run_ffmpeg(["-f", "concat", "-safe", "0", "-i", c4, "-c", "copy", os.path.join(TEMP_DIR, "v04.mp4")])

            # 05: Animated Outro
            h5 = os.path.join(TEMP_DIR, "m05.html")
            write_animated_motion_html(h5, "outro", CHAPTERS[4]["duration"])
            record_html(p, h5, CHAPTERS[4]["duration"], os.path.join(TEMP_DIR, "v05.mp4"))

        # Merge audio + video for all 5 chapters and concat
        all_txt = os.path.join(TEMP_DIR, "all.txt")
        with open(all_txt, "w") as f:
            for idx, ch in enumerate(CHAPTERS, 1):
                fin = os.path.join(TEMP_DIR, f"fin_{idx}.mp4")
                run_ffmpeg([
                    "-i", os.path.join(TEMP_DIR, f"v0{idx}.mp4"),
                    "-i", ch["mp3"],
                    "-t", f"{ch['duration']:.3f}",
                    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30",
                    "-c:a", "aac", "-b:a", "192k",
                    fin
                ])
                f.write(f"file '{fin}'\n")

        run_ffmpeg(["-f", "concat", "-safe", "0", "-i", all_txt, "-c", "copy", OUT_1080P])
        run_ffmpeg([
            "-i", OUT_1080P,
            "-vf", "scale=1080:-2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#032219",
            "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "copy",
            OUT_MOBILE
        ])
        print("DONE:", OUT_1080P, OUT_MOBILE)
    finally:
        server.terminate()


if __name__ == "__main__":
    main()
