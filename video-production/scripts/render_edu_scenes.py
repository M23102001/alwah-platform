import json
import os
import subprocess
from playwright.sync_api import sync_playwright

BASE_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production"
CLIPS_DIR = os.path.join(BASE_DIR, "temp", "clips")
META_PATH = os.path.join(BASE_DIR, "temp", "timeline_meta.json")
os.makedirs(CLIPS_DIR, exist_ok=True)

HTML_SCENE_1 = """<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800&display=swap" rel="stylesheet">
<style>
  * { box-sizing: border-box; }
  body { margin:0; width:1920px; height:1080px; overflow:hidden; font-family:'Cairo',sans-serif;
         background:linear-gradient(135deg,#064E3B 0%,#047857 55%,#065F46 100%); color:#fff; position:relative; }
  .grid { position:absolute; inset:0; background-image:radial-gradient(rgba(251,191,36,0.22) 2px, transparent 2px); background-size:44px 44px; animation:pan 18s linear infinite; }
  @keyframes pan { from{background-position:0 0;} to{background-position:88px 88px;} }
  .wrap { position:relative; z-index:2; height:100%; display:flex; align-items:center; justify-content:space-between; padding:80px 110px; gap:60px; }
  .left { flex:1.1; }
  .tag { display:inline-block; background:rgba(245,158,11,0.2); border:2px solid #F59E0B; color:#FCD34D; padding:12px 32px; border-radius:999px; font-size:28px; font-weight:800; margin-bottom:28px; animation:fadeUp 1s ease forwards; }
  h1 { font-size:74px; font-weight:800; line-height:1.3; margin:0 0 22px; animation:fadeUp 1.2s ease forwards; }
  p { font-size:34px; color:#D1FAE5; line-height:1.65; margin:0; animation:fadeUp 1.4s ease forwards; }
  .right { flex:0.9; display:grid; grid-template-columns:1fr 1fr; gap:24px; }
  .tile { background:rgba(255,255,255,0.1); backdrop-filter:blur(8px); border:2px solid rgba(253,230,138,0.35); border-radius:28px; padding:34px 24px; text-align:center; animation:float 4s ease-in-out infinite; }
  .tile:nth-child(2){ animation-delay:0.6s; } .tile:nth-child(3){ animation-delay:1.2s; } .tile:nth-child(4){ animation-delay:1.8s; }
  .letter { font-size:68px; font-weight:800; color:#FCD34D; margin-bottom:8px; }
  .lbl { font-size:26px; font-weight:700; color:#ECFDF5; }
  @keyframes float { 0%,100%{transform:translateY(0);} 50%{transform:translateY(-14px);} }
  @keyframes fadeUp { from{opacity:0;transform:translateY(24px);} to{opacity:1;transform:translateY(0);} }
</style></head><body>
  <div class="grid"></div>
  <div class="wrap">
    <div class="left">
      <div class="tag">حَضَانَةُ الْجَمْعِيَّةِ الشَّرْعِيَّةِ</div>
      <h1>رِعَايَةٌ وَتَأْسِيسٌ مُنْذُ الصِّغَرِ</h1>
      <p>نَرْعَى أَطْفَالَنَا، وَنُعَلِّمُهُمُ اللُّغَةَ وَمَهَارَاتِ التَّعَلُّمِ، وَنَغْرِسُ فِي نُفُوسِهِمْ حُبَّ الْقُرْآنِ وَالْعِلْمِ.</p>
    </div>
    <div class="right">
      <div class="tile"><div class="letter">أ ب ت</div><div class="lbl">تَعْلِيمُ اللُّغَةِ</div></div>
      <div class="tile"><div class="letter">📖</div><div class="lbl">حُبُّ الْقُرْآنِ</div></div>
      <div class="tile"><div class="letter">🌱</div><div class="lbl">مَهَارَاتُ التَّعَلُّمِ</div></div>
      <div class="tile"><div class="letter">🤍</div><div class="lbl">رِعَايَةٌ تَرْبَوِيَّةٌ</div></div>
    </div>
  </div>
</body></html>"""

HTML_SCENE_2 = """<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800&display=swap" rel="stylesheet">
<style>
  body { margin:0; width:1920px; height:1080px; overflow:hidden; font-family:'Cairo',sans-serif;
         background:linear-gradient(135deg,#022C22 0%,#065F46 60%,#047857 100%); color:#fff; display:flex; align-items:center; justify-content:center; }
  .box { width:1620px; display:flex; align-items:center; justify-content:space-between; gap:70px; }
  .info { flex:1.1; }
  .badge { display:inline-block; background:#F59E0B; color:#022C22; padding:12px 34px; border-radius:999px; font-size:28px; font-weight:800; margin-bottom:28px; }
  h1 { font-size:70px; font-weight:800; margin:0 0 24px; line-height:1.3; }
  p { font-size:33px; color:#D1FAE5; line-height:1.7; margin:0 0 36px; }
  .sched { background:rgba(255,255,255,0.1); border:2px solid #FCD34D; border-radius:24px; padding:26px 36px; font-size:30px; font-weight:700; color:#FDE68A; animation:pulse 3s infinite; }
  @keyframes pulse { 0%,100%{box-shadow:0 0 0 rgba(245,158,11,0.2);} 50%{box-shadow:0 0 35px rgba(245,158,11,0.45);} }
  .visual { flex:0.85; background:rgba(255,255,255,0.08); border:3px solid rgba(251,191,36,0.4); border-radius:40px; padding:50px; text-align:center; }
  .quran { font-size:110px; margin-bottom:20px; animation:float 3.5s ease-in-out infinite; }
  .vtext { font-size:34px; font-weight:800; color:#FCD34D; }
  @keyframes float { 0%,100%{transform:translateY(0);} 50%{transform:translateY(-12px);} }
</style></head><body>
  <div class="box">
    <div class="info">
      <div class="badge">كُتَّابُ الْجَمْعِيَّةِ الشَّرْعِيَّةِ</div>
      <h1>مُوَاصَلَةُ الرِّحْلَةِ مَعَ الْقُرْآنِ</h1>
      <p>يَتَعَلَّمُ أَبْنَاؤُنَا تِلَاوَةَ الْقُرْآنِ الْكَرِيمِ، وَيُتْقِنُونَ حِفْظَهُ مَعَ مُعَلِّمِيهِمْ فِي بِيئَةٍ إِيمَانِيَّةٍ مُنَظَّمَةٍ.</p>
      <div class="sched">⏰ مِنَ السَّبْتِ إِلَى الْأَرْبِعَاءِ • 10:00 صَبَاحًا – 4:00 مَسَاءً</div>
    </div>
    <div class="visual">
      <div class="quran">🕌 📖</div>
      <div class="vtext">تِلَاوَةٌ • حِفْظٌ • إِتْقَانٌ</div>
    </div>
  </div>
</body></html>"""

HTML_SCENE_3 = """<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800&display=swap" rel="stylesheet">
<style>
  body { margin:0; width:1920px; height:1080px; overflow:hidden; font-family:'Cairo',sans-serif;
         background:linear-gradient(145deg,#064E3B 0%,#065F46 50%,#0F172A 100%); color:#fff; display:flex; align-items:center; justify-content:center; text-align:center; }
  .wrap { max-width:1360px; padding:40px; }
  .logo { width:140px; height:140px; margin:0 auto 30px; border-radius:36px; background:#064E3B; border:4px solid #F59E0B; display:flex; align-items:center; justify-content:center; font-size:76px; font-weight:800; color:#FCD34D; animation:zoomIn 1.4s ease forwards; }
  h1 { font-size:78px; font-weight:800; margin:0 0 24px; }
  p { font-size:36px; color:#D1FAE5; line-height:1.7; margin:0 0 42px; }
  .pill { display:inline-block; background:#F59E0B; color:#022C22; padding:18px 46px; border-radius:999px; font-size:30px; font-weight:800; }
  @keyframes zoomIn { from{transform:scale(0.8);opacity:0;} to{transform:scale(1);opacity:1;} }
</style></head><body>
  <div class="wrap">
    <div class="logo">أ</div>
    <h1>مِنَصَّةُ أَلْوَاحَ الرَّقْمِيَّةُ</h1>
    <p>مُتَابَعَةُ الْقُرْآنِ وَحِفْظُهُ عَنْ بُعْدٍ مِنْ أَيِّ مَكَانٍ، بِتَجْرِبَةٍ تَعْلِيمِيَّةٍ مُتَكَامِلَةٍ تُنَاسِبُ أَوْقَاتَ الْأُسْرَةِ</p>
    <div class="pill">💻 حَلَقَاتٌ عَنْ بُعْدٍ • مُتَابَعَةٌ يَوْمِيَّةٌ</div>
  </div>
</body></html>"""

HTML_SCENE_8 = """<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@600;800&display=swap" rel="stylesheet">
<style>
  body { margin:0; width:1920px; height:1080px; overflow:hidden; font-family:'Cairo',sans-serif;
         background:linear-gradient(155deg,#022C22 0%,#065F46 55%,#047857 100%); color:#fff; display:flex; align-items:center; justify-content:center; text-align:center; }
  .wrap { max-width:1400px; padding:40px; }
  .logo { width:160px; height:160px; margin:0 auto 32px; border-radius:40px; background:#064E3B; border:4px solid #F59E0B; display:flex; align-items:center; justify-content:center; font-size:84px; font-weight:800; color:#FCD34D; box-shadow:0 0 60px rgba(245,158,11,0.4); }
  h1 { font-size:74px; font-weight:800; margin:0 0 22px; }
  p { font-size:36px; color:#D1FAE5; line-height:1.7; margin:0 0 40px; }
  .footer { font-size:32px; font-weight:800; color:#FCD34D; }
</style></head><body>
  <div class="wrap">
    <div class="logo">أ</div>
    <h1>أَلْوَاحُ — رِحْلَةٌ تَبْدَأُ مِنَ الصِّغَرِ</h1>
    <p>بِرِعَايَةِ مَكْتَبِ تَحْفِيظِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ، نَسْعَى إِلَى تَرْبِيَةِ جِيلٍ يُحِبُّ الْقُرْآنَ، وَيَحْفَظُهُ، وَيَعْمَلُ بِهِ</p>
    <div class="footer">مَكْتَبُ تَحْفِيظِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ • مَنَصَّةُ أَلْوَاحَ</div>
  </div>
</body></html>"""


def record_html_clip(playwright, html: str, duration_s: float, out_mp4: str):
    tmp_vid_dir = os.path.join(CLIPS_DIR, "tmp_rec")
    os.makedirs(tmp_vid_dir, exist_ok=True)
    browser = playwright.chromium.launch(channel="msedge", headless=True)
    context = browser.new_context(
        viewport={"width": 1920, "height": 1080},
        record_video_dir=tmp_vid_dir,
        record_video_size={"width": 1920, "height": 1080},
    )
    page = context.new_page()
    page.set_content(html, wait_until="networkidle")
    page.wait_for_timeout(int(duration_s * 1000))
    vid_path = page.video.path()
    context.close()
    browser.close()

    subprocess.run([
        "ffmpeg", "-y", "-i", vid_path, "-t", f"{duration_s:.3f}",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-r", "30", "-an", out_mp4
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(vid_path)


def main():
    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)

    scenes_by_id = {s["id"]: s for s in meta["scenes"]}
    with sync_playwright() as p:
        for sid, html in [(1, HTML_SCENE_1), (2, HTML_SCENE_2), (3, HTML_SCENE_3), (8, HTML_SCENE_8)]:
            sc = scenes_by_id[sid]
            dur = sc["end"] - sc["start"]
            out_mp4 = os.path.join(CLIPS_DIR, f"scene_{sid}.mp4")
            record_html_clip(p, html, dur, out_mp4)
            print(f"Rendered educational scene {sid} ({dur:.2f}s) -> {out_mp4}")


if __name__ == "__main__":
    main()
