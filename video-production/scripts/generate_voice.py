import asyncio
import json
import os
import subprocess
import edge_tts

BASE_DIR = r"C:\Users\Sibai\.gemini\antigravity\scratch\alwah-platform\video-production"
AUDIO_DIR = os.path.join(BASE_DIR, "temp", "audio")
OUT_DIR = os.path.join(BASE_DIR, "output")
os.makedirs(AUDIO_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

# Warm, dignified, classical Arabic male voice
VOICE = "ar-SA-HamedNeural"
RATE = "+42%"
PITCH = "-6Hz"

# Exact script from user prompt (8 scenes) — zero additions, zero deletions
SCENES = [
    {
        "id": 1,
        "name": "المشهد الأول — الحضانة",
        "caption": "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ. السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ. مِنْ أَجْلِ أَبْنَائِنَا، نَبْدَأُ رِحْلَةً مِنَ الرِّعَايَةِ وَالتَّأْسِيسِ، فِي حَضَانَةِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ؛ حَيْثُ نَرْعَى أَطْفَالَنَا، وَنُعَلِّمُهُمُ اللُّغَةَ، وَنُؤَسِّسُ لَهُمْ مَهَارَاتِ التَّعَلُّمِ، وَنَغْرِسُ فِي نُفُوسِهِمْ حُبَّ الْقُرْآنِ وَالْعِلْمِ.",
        "tts": "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ. السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ. مِنْ أَجْلِ أَبْنَائِنَا، نَبْدَأُ رِحْلَةً مِنَ الرِّعَايَةِ وَالتَّأْسِيسِ، فِي حَضَانَةِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ؛ حَيْثُ نَرْعَى أَطْفَالَنَا، وَنُعَلِّمُهُمُ اللُّغَةَ، وَنُؤَسِّسُ لَهُمْ مَهَارَاتِ التَّعَلُّمِ، وَنَغْرِسُ فِي نُفُوسِهِمْ حُبَّ الْقُرْآنِ وَالْعِلْمِ.",
    },
    {
        "id": 2,
        "name": "المشهد الثاني — الكُتّاب والتحفيظ الحضوري",
        "caption": "وَلَا تَنْتَهِي رِحْلَتُنَا بِانْتِهَاءِ مَرْحَلَةِ الْحَضَانَةِ؛ بَلْ نُوَاصِلُ مَعَ أَبْنَائِنَا فِي كُتَّابِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ، حَتَّى يَتَعَلَّمُوا تِلَاوَةَ الْقُرْآنِ الْكَرِيمِ، وَيُتْقِنُوا حِفْظَهُ، وَيَرْتَقُوا فِي مَرَاحِلِهِ. وَفِي الْكُتَّابِ، نَسْتَقْبِلُ طُلَّابَنَا يَوْمِيًّا، مِنَ السَّاعَةِ الْعَاشِرَةِ صَبَاحًا إِلَى السَّاعَةِ الرَّابِعَةِ مَسَاءً، مِنَ السَّبْتِ إِلَى الْأَرْبِعَاءِ.",
        "tts": "وَلَا تَنْتَهِي رِحْلَتُنَا بِانْتِهَاءِ مَرْحَلَةِ الْحَضَانَةِ؛ بَلْ نُوَاصِلُ مَعَ أَبْنَائِنَا فِي كُتَّابِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ، حَتَّى يَتَعَلَّمُوا تِلَاوَةَ الْقُرْآنِ الْكَرِيمِ، وَيُتْقِنُوا حِفْظَهُ، وَيَرْتَقُوا فِي مَرَاحِلِهِ. وَفِي الْكُتَّابِ، نَسْتَقْبِلُ طُلَّابَنَا يَوْمِيًّا، مِنَ السَّاعَةِ الْعَاشِرَةِ صَبَاحًا إِلَى السَّاعَةِ الرَّابِعَةِ مَسَاءً، مِنَ السَّبْتِ إِلَى الْأَرْبِعَاءِ.",
    },
    {
        "id": 3,
        "name": "المشهد الثالث — تقديم منصة أَلْوَاح",
        "caption": "وَلَكِنَّنَا نَعْلَمُ أَنَّ بَعْضَ الْأُسَرِ قَدْ تَشْغَلُهَا الْأَوْقَاتُ، أَوْ تَبْعُدُ عَنْ مَقَرِّ الْكُتَّابِ. وَمِنْ هُنَا جَاءَتْ فِكْرَةُ مِنَصَّةِ أَلْوَاحَ؛ لِتُيَسِّرَ عَلَى أَبْنَائِنَا مُتَابَعَةَ الْقُرْآنِ وَحِفْظَهُ عَنْ بُعْدٍ، وَتُوَفِّرَ لَهُمْ تَجْرِبَةً تَعْلِيمِيَّةً مُتَكَامِلَةً، مَعَ مُرَاعَاةِ أَوْقَاتِهِمْ وَظُرُوفِهِمْ.",
        "tts": "وَلَكِنَّنَا نَعْلَمُ أَنَّ بَعْضَ الْأُسَرِ قَدْ تَشْغَلُهَا الْأَوْقَاتُ، أَوْ تَبْعُدُ عَنْ مَقَرِّ الْكُتَّابِ. وَمِنْ هُنَا جَاءَتْ فِكْرَةُ مِنَصَّةِ، أَلْوَاحْ؛ لِتُيَسِّرَ عَلَى أَبْنَائِنَا مُتَابَعَةَ الْقُرْآنِ وَحِفْظَهُ عَنْ بُعْدٍ، وَتُوَفِّرَ لَهُمْ تَجْرِبَةً تَعْلِيمِيَّةً مُتَكَامِلَةً، مَعَ مُرَاعَاةِ أَوْقَاتِهِمْ وَظُرُوفِهِمْ.",
    },
    {
        "id": 4,
        "name": "المشهد الرابع — لوحة الطالب ومتابعة الحفظ",
        "caption": "وَمِنْ خِلَالِ أَلْوَاحَ، يَتَابِعُ الطَّالِبُ مَسِيرَتَهُ فِي الْحِفْظِ، وَيَعْرِفُ مَا أَنْجَزَهُ، وَمَا يَنْتَظِرُهُ مِنْ مُرَاجَعَةٍ وَتَسْمِيعٍ. فَيَجِدُ الْمَحْفُوظَ الْجَدِيدَ، وَالْمَاضِيَ الْقَرِيبَ، وَالْمَاضِيَ الْبَعِيدَ، مَعَ تَقْيِيمَاتٍ تُسَاعِدُهُ عَلَى مَعْرِفَةِ مُسْتَوَاهُ، وَمُتَابَعَةِ تَقَدُّمِهِ فِي الْحِفْظِ وَالْمُرَاجَعَةِ.",
        "tts": "وَمِنْ خِلَالِ، أَلْوَاحْ، يَتَابِعُ الطَّالِبُ مَسِيرَتَهُ فِي الْحِفْظِ، وَيَعْرِفُ مَا أَنْجَزَهُ، وَمَا يَنْتَظِرُهُ مِنْ مُرَاجَعَةٍ وَتَسْمِيعٍ. فَيَجِدُ الْمَحْفُوظَ الْجَدِيدَ، وَالْمَاضِيَ الْقَرِيبَ، وَالْمَاضِيَ الْبَعِيدَ، مَعَ تَقْيِيمَاتٍ تُسَاعِدُهُ عَلَى مَعْرِفَةِ مُسْتَوَاهُ، وَمُتَابَعَةِ تَقَدُّمِهِ فِي الْحِفْظِ وَالْمُرَاجَعَةِ.",
    },
    {
        "id": 5,
        "name": "المشهد الخامس — الاختبارات",
        "caption": "وَلَا يَقِفُ الْأَمْرُ عِنْدَ الْحِفْظِ وَالْمُرَاجَعَةِ؛ فَعِنْدَ إِتْمَامِ الطَّالِبِ حِفْظَ سُورَةٍ، يَنْتَظِرُهُ اخْتِبَارٌ لِقِيَاسِ إِتْقَانِهِ، وَالتَّأَكُّدِ مِنْ ثَبَاتِ مَا حَفِظَهُ، مَعَ مُسْتَوَيَاتٍ مُتَنَوِّعَةٍ تُنَاسِبُ تَقَدُّمَهُ.",
        "tts": "وَلَا يَقِفُ الْأَمْرُ عِنْدَ الْحِفْظِ وَالْمُرَاجَعَةِ؛ فَعِنْدَ إِتْمَامِ الطَّالِبِ حِفْظَ سُورَةٍ، يَنْتَظِرُهُ اخْتِبَارٌ لِقِيَاسِ إِتْقَانِهِ، وَالتَّأَكُّدِ مِنْ ثَبَاتِ مَا حَفِظَهُ، مَعَ مُسْتَوَيَاتٍ مُتَنَوِّعَةٍ تُنَاسِبُ تَقَدُّمَهُ.",
    },
    {
        "id": 6,
        "name": "المشهد السادس — المسابقات والأوائل",
        "caption": "وَتَحْفِيزًا لِأَبْنَائِنَا عَلَى الْمُوَاصَلَةِ وَالتَّمَيُّزِ، نُقَدِّمُ لَهُمْ مَسَابَقَاتٍ قُرْآنِيَّةً، وَتَرْتِيبًا لِلْأَوَائِلِ، وَجَوَائِزَ شَهْرِيَّةً، وَشَهَادَاتِ تَقْدِيرٍ؛ لِيَكُونَ التَّفَوُّقُ دَافِعًا لَهُمْ إِلَى الْمَزِيدِ مِنَ الْإِتْقَانِ وَالْإِجَادَةِ.",
        "tts": "وَتَحْفِيزًا لِأَبْنَائِنَا عَلَى الْمُوَاصَلَةِ وَالتَّمَيُّزِ، نُقَدِّمُ لَهُمْ مَسَابَقَاتٍ قُرْآنِيَّةً، وَتَرْتِيبًا لِلْأَوَائِلِ، وَجَوَائِزَ شَهْرِيَّةً، وَشَهَادَاتِ تَقْدِيرٍ؛ لِيَكُونَ التَّفَوُّقُ دَافِعًا لَهُمْ إِلَى الْمَزِيدِ مِنَ الْإِتْقَانِ وَالْإِجَادَةِ.",
    },
    {
        "id": 7,
        "name": "المشهد السابع — المكتبة العلمية",
        "caption": "وَلِأَنَّ طَلَبَ الْعِلْمِ لَا يَقْتَصِرُ عَلَى الْحِفْظِ وَالتِّلَاوَةِ، نُهَيِّئُ لِأَبْنَائِنَا مَكْتَبَةً عِلْمِيَّةً، تَضُمُّ كُتُبًا وَمَرَاجِعَ فِي التَّجْوِيدِ، وَالْعَقِيدَةِ، وَالْفِقْهِ، وَالْمُتُونِ الْعِلْمِيَّةِ؛ لِيَكُونَ الْقُرْآنُ بَابًا إِلَى الْعِلْمِ وَالْعَمَلِ.",
        "tts": "وَلِأَنَّ طَلَبَ الْعِلْمِ لَا يَقْتَصِرُ عَلَى الْحِفْظِ وَالتِّلَاوَةِ، نُهَيِّئُ لِأَبْنَائِنَا مَكْتَبَةً عِلْمِيَّةً، تَضُمُّ كُتُبًا وَمَرَاجِعَ فِي التَّجْوِيدِ، وَالْعَقِيدَةِ، وَالْفِقْهِ، وَالْمُتُونِ الْعِلْمِيَّةِ؛ لِيَكُونَ الْقُرْآنُ بَابًا إِلَى الْعِلْمِ وَالْعَمَلِ.",
    },
    {
        "id": 8,
        "name": "المشهد الثامن — الخاتمة",
        "caption": "وَمَعَ مِنَصَّةِ أَلْوَاحَ، يَسْتَطِيعُ وَلِيُّ الْأَمْرِ مُتَابَعَةَ مَسِيرَةِ ابْنِهِ، وَالِاطِّلَاعَ عَلَى تَقَدُّمِهِ، وَمَعْرِفَةَ مَا يَحْتَاجُ إِلَيْهِ مِنْ مُرَاجَعَةٍ وَتَطْوِيرٍ. أَلْوَاحُ؛ رِحْلَةٌ تَبْدَأُ مِنَ الصِّغَرِ، وَتَسْتَمِرُّ مَعَ الْقُرْآنِ وَالْعِلْمِ. بِرِعَايَةِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ، نَسْعَى إِلَى تَرْبِيَةِ جِيلٍ يُحِبُّ الْقُرْآنَ، وَيَحْفَظُهُ، وَيَعْمَلُ بِهِ.",
        "tts": "وَمَعَ مِنَصَّةِ، أَلْوَاحْ، يَسْتَطِيعُ وَلِيُّ الْأَمْرِ مُتَابَعَةَ مَسِيرَةِ ابْنِهِ، وَالِاطِّلَاعَ عَلَى تَقَدُّمِهِ، وَمَعْرِفَةَ مَا يَحْتَاجُ إِلَيْهِ مِنْ مُرَاجَعَةٍ وَتَطْوِيرٍ. أَلْوَاحُ؛ رِحْلَةٌ تَبْدَأُ مِنَ الصِّغَرِ، وَتَسْتَمِرُّ مَعَ الْقُرْآنِ وَالْعِلْمِ. بِرِعَايَةِ الْجَمْعِيَّةِ الشَّرْعِيَّةِ، نَسْعَى إِلَى تَرْبِيَةِ جِيلٍ يُحِبُّ الْقُرْآنَ، وَيَحْفَظُهُ، وَيَعْمَلُ بِهِ.",
    },
]


def get_duration(path: str) -> float:
    out = subprocess.check_output(
        ["ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", path],
        text=True,
    )
    return float(json.loads(out)["format"]["duration"])


def fmt_srt_time(sec: float) -> str:
    ms = int(round(sec * 1000))
    h, rem = divmod(ms, 3600000)
    m, rem = divmod(rem, 60000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def fmt_ass_time(sec: float) -> str:
    cs = int(round(sec * 100))
    h, rem = divmod(cs, 360000)
    m, rem = divmod(rem, 6000)
    s, cs = divmod(rem, 100)
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


async def synth_scene(scene: dict):
    mp3_path = os.path.join(AUDIO_DIR, f"scene_{scene['id']}.mp3")
    wb_path = os.path.join(AUDIO_DIR, f"scene_{scene['id']}_wb.json")

    if os.path.exists(mp3_path) and os.path.getsize(mp3_path) > 1000 and os.path.exists(wb_path):
        with open(wb_path, "r", encoding="utf-8") as f:
            boundaries = json.load(f)
        return mp3_path, boundaries

    for attempt in range(6):
        try:
            comm = edge_tts.Communicate(scene["tts"], VOICE, rate=RATE, pitch=PITCH)
            audio_bytes = bytearray()
            boundaries = []
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    audio_bytes.extend(chunk["data"])
                elif chunk["type"] == "WordBoundary":
                    boundaries.append({
                        "start": chunk["offset"] / 10_000_000.0,
                        "dur": chunk["duration"] / 10_000_000.0,
                        "text": chunk["text"],
                    })
            with open(mp3_path, "wb") as f:
                f.write(audio_bytes)
            with open(wb_path, "w", encoding="utf-8") as f:
                json.dump(boundaries, f, ensure_ascii=False, indent=2)
            return mp3_path, boundaries
        except Exception as exc:
            if attempt == 5:
                raise exc
            await asyncio.sleep(4.0)
    raise RuntimeError("Unreachable")


def build_phrases_from_caption(caption_text: str, boundaries: list[dict], clip_offset: float, clip_dur: float):
    """Aligns exact caption words to WordBoundary timestamps in chunks of ~5 words for crisp progressive RTL display."""
    words = caption_text.split()
    n_words = len(words)
    if not boundaries:
        # Fallback proportional
        chunk_size = 5
        chunks = [" ".join(words[i:i + chunk_size]) for i in range(0, n_words, chunk_size)]
        step = clip_dur / max(1, len(chunks))
        return [
            {"start": clip_offset + i * step, "end": clip_offset + (i + 1) * step, "text": ch}
            for i, ch in enumerate(chunks)
        ]

    # Group caption words into 5-word chunks and map proportionally to boundary timestamps
    chunk_size = 5
    chunks = [" ".join(words[i:i + chunk_size]) for i in range(0, n_words, chunk_size)]
    total_b = len(boundaries)
    results = []
    for idx, chunk_text in enumerate(chunks):
        b_start_idx = min(total_b - 1, int(idx * total_b / len(chunks)))
        b_end_idx = min(total_b - 1, max(b_start_idx, int((idx + 1) * total_b / len(chunks)) - 1))
        st = clip_offset + boundaries[b_start_idx]["start"]
        en = clip_offset + boundaries[b_end_idx]["start"] + boundaries[b_end_idx]["dur"] + 0.08
        if idx + 1 < len(chunks):
            next_b_idx = min(total_b - 1, int((idx + 1) * total_b / len(chunks)))
            en = min(en, clip_offset + boundaries[next_b_idx]["start"])
        results.append({"start": st, "end": max(st + 0.35, en), "text": chunk_text})
    return results


async def main():
    scene_meta = []
    all_phrases = []
    cursor = 0.0
    gap = 0.20

    cmd = ["ffmpeg", "-y"]
    clip_inputs = []

    for sc in SCENES:
        mp3_path, boundaries = await synth_scene(sc)
        dur = get_duration(mp3_path)
        start_s = cursor
        voice_at = cursor + 0.08
        end_s = voice_at + dur + gap

        phrases = build_phrases_from_caption(sc["caption"], boundaries, voice_at, dur)
        all_phrases.extend(phrases)

        scene_meta.append({
            "id": sc["id"],
            "name": sc["name"],
            "start": round(start_s, 3),
            "voice_at": round(voice_at, 3),
            "voice_dur": round(dur, 3),
            "end": round(end_s, 3),
        })
        clip_inputs.append((voice_at, mp3_path))
        cursor = end_s
        await asyncio.sleep(1.8)

    total_dur = round(cursor + 0.4, 3)

    # Mix voiceover only (ZERO music)
    cmd.extend(["-f", "lavfi", "-i", f"anullsrc=r=24000:cl=mono:d={total_dur}"])
    for _, p in clip_inputs:
        cmd.extend(["-i", p])

    filter_parts = ["[0:a]volume=0[bg]"]
    mix_inputs = ["[bg]"]
    for idx, (vat, _) in enumerate(clip_inputs, start=1):
        delay_ms = int(vat * 1000)
        filter_parts.append(f"[{idx}:a]adelay={delay_ms}|{delay_ms},volume=1.18[v{idx}]")
        mix_inputs.append(f"[v{idx}]")

    fc = ";".join(filter_parts) + f";{''.join(mix_inputs)}amix=inputs={len(mix_inputs)}:duration=first:normalize=0[out]"
    out_mp3 = os.path.join(OUT_DIR, "alwah_voiceover.mp3")
    out_wav = os.path.join(OUT_DIR, "alwah_voiceover.wav")

    subprocess.run(cmd + ["-filter_complex", fc, "-map", "[out]", "-c:a", "libmp3lame", "-b:a", "192k", out_mp3], check=True)
    subprocess.run(["ffmpeg", "-y", "-i", out_mp3, out_wav], check=True)

    # Write SRT
    srt_path = os.path.join(OUT_DIR, "alwah_captions.srt")
    with open(srt_path, "w", encoding="utf-8") as f:
        for i, ph in enumerate(all_phrases, start=1):
            f.write(f"{i}\n{fmt_srt_time(ph['start'])} --> {fmt_srt_time(ph['end'])}\n{ph['text']}\n\n")

    # Write ASS (1920x1080, Cairo Bold, crisp dark pill background, RTL)
    ass_path = os.path.join(OUT_DIR, "alwah_captions.ass")
    ass_header = """[Script Info]
Title: Alwah Promo Captions
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Cairo,52,&H00FFFFFF,&H000000FF,&H00022C22,&HC0022C22,-1,0,0,0,100,100,0,0,3,12,0,2,80,80,55,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    with open(ass_path, "w", encoding="utf-8") as f:
        f.write(ass_header)
        for ph in all_phrases:
            f.write(f"Dialogue: 0,{fmt_ass_time(ph['start'])},{fmt_ass_time(ph['end'])},Default,,0,0,0,,{ph['text']}\n")

    meta_path = os.path.join(BASE_DIR, "temp", "timeline_meta.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump({"total_duration": total_dur, "scenes": scene_meta}, f, ensure_ascii=False, indent=2)

    print(f"DONE! Total duration: {total_dur:.2f}s | Phrases: {len(all_phrases)}")


if __name__ == "__main__":
    asyncio.run(main())
