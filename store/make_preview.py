#!/usr/bin/env python3
"""Turn a raw iOS Simulator screen recording into an App Store app preview for iPhone.

Output meets Apple's app preview specs (App Store Connect Help, "App preview specifications"):
  886 x 1920 portrait (accepted size for every Dynamic Island / Face ID iPhone group, incl. 6.9" and 6.3"),
  15-30 s, H.264 High Profile <= Level 4.0, progressive, constant 30 fps, ~11 Mbit/s (target 10-12),
  stereo AAC 256 kbit/s at 48 kHz (a silent track is added if the recording has no sound), .mp4, < 500 MB.

Needs ffmpeg + ffprobe with libx264 and drawtext (libfreetype). On a Mac: `brew install ffmpeg`.

Usage:
  python3 make_preview.py <recording.mov> [-o preview.mp4] [--icon ../assets/icon.png]
                          [--start 1.0] [--duration 22] [--captions captions.txt] [--no-captions]
                          [--caption-y 390] [--intro] [--endcard] [--pad]

Record with:  xcrun simctl io booted recordVideo --codec=h264 raw.mov   (Ctrl-C to stop)
on an iPhone 17 Pro Max / 16 Pro Max simulator (1320x2868) or iPhone 17 Pro (1206x2622).

--captions: text file, one caption per line: start,end,TEXT  (seconds, after --start trimming).
            Lines starting with # are ignored. Default captions follow the shot list in listing-copy.md.
--intro:    opening title for the first 2.5 s, like Progressive Overload's preview: over the dimmed
            app footage, the icon, "NO ADS. / NO SIGN-UP. / JUST CHEAP DRINKS." and a yellow band
            with the name and tagline. Captions that would start under it are moved to after it.
--endcard:  for the last 2.5 s, dims the app footage and puts the icon + name on top
            (the footage stays visible underneath, so the preview is still all real app capture).
--pad:      if the clip is shorter than 15 s, hold the last frame to reach 15 s instead of failing.
"""
import argparse, json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 886, 1920, 30
NAVY, YELLOW = "0x006BB6", "0xFF8200"

DEFAULT_CAPTIONS = [
    (0.3, 3.6, "CHEAP DRINKS NEAR YOU"),
    (4.0, 7.6, "WHAT'S ON RIGHT NOW"),
    (8.0, 11.8, "EVERY DEAL CITES ITS SOURCE"),
    (12.2, 15.8, "PLAN FOR LATER TONIGHT"),
    (16.2, 19.4, "SEARCH ANY DRINK"),
]


def run(cmd):
    print("+", " ".join(cmd))
    subprocess.run(cmd, check=True)


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type,width,height",
                          "-of", "json", path], check=True, capture_output=True, text=True).stdout
    j = json.loads(out)
    dur = float(j["format"]["duration"])
    has_audio = any(s.get("codec_type") == "audio" for s in j.get("streams", []))
    v = next(s for s in j["streams"] if s.get("codec_type") == "video")
    return dur, has_audio, v["width"], v["height"]


def load_captions(path):
    caps = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            s, e, text = line.split(",", 2)
            caps.append((float(s), float(e), text.strip()))
    return caps


def esc(path):
    # escape a file path for use inside an ffmpeg filter argument
    return path.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\\'")


def rounded_icon(icon, tmp, size=360):
    """Icon with iOS-style rounded corners (alpha) for the end card."""
    from PIL import Image, ImageDraw
    im = Image.open(icon).convert("RGBA").resize((size, size), Image.LANCZOS)
    m = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1), int(size * 0.225) * 4, fill=255)
    im.putalpha(m.resize((size, size), Image.LANCZOS))
    out = os.path.join(tmp, "icon_rounded.png")
    im.save(out)
    return out


INTRO_LEN = 2.5
INTRO_LINES = [("NO ADS.", (255, 255, 255)), ("NO SIGN-UP.", (255, 255, 255)), ("JUST CHEAP DRINKS.", (0xFF, 0x82, 0x00))]
SANS_CANDIDATES = ["/System/Library/Fonts/Helvetica.ttc", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]


def _sans(size):
    from PIL import ImageFont
    for p in SANS_CANDIDATES:
        if not os.path.exists(p):
            continue
        if p.endswith(".ttc"):
            for i in range(12):
                try:
                    f = ImageFont.truetype(p, size, index=i)
                except Exception:
                    break
                if f.getname()[1].strip().lower() == "bold":
                    return f
            continue
        return ImageFont.truetype(p, size)
    return ImageFont.load_default(size)


def intro_card(icon, font_path, tmp):
    """Full-frame RGBA title card: navy dim layer (footage shows through), icon,
    three lines of big text, opaque yellow band at the bottom with name + tagline."""
    from PIL import Image, ImageDraw, ImageFont
    navy, yellow = (0x00, 0x3A, 0x63), (0xFF, 0x82, 0x00)
    im = Image.new("RGBA", (W, H), navy + (int(255 * 0.80),))
    d = ImageDraw.Draw(im)
    band_top = int(H * 0.80)
    d.rectangle((0, band_top, W, H), fill=yellow + (255,))

    def cap(f):
        b = f.getbbox("H")
        return b[1], b[3] - b[1]

    def centred(text, f, y_top, fill):
        off, _ = cap(f)
        d.text(((W - d.textlength(text, font=f)) / 2, y_top - off), text, font=f, fill=fill)

    size = 150
    while size > 40:
        big = ImageFont.truetype(font_path, size)
        if all(d.textlength(t, font=big) <= W - 110 for t, _ in INTRO_LINES):
            break
        size -= 2
    _, ch = cap(big)
    gap = int(size * 0.2)
    isz = 210
    block = isz + 90 + len(INTRO_LINES) * ch + (len(INTRO_LINES) - 1) * gap
    y = (band_top - block) // 2
    ic = Image.open(rounded_icon(icon, tmp, isz)).convert("RGBA")
    im.alpha_composite(ic, ((W - isz) // 2, y))
    y += isz + 90
    for t, col in INTRO_LINES:
        centred(t, big, y, col + (255,))
        y += ch + gap
    name, tag = ImageFont.truetype(font_path, 96), _sans(28)
    _, nh = cap(name)
    _, th = cap(tag)
    by = band_top + ((H - band_top) - (nh + 30 + th)) // 2
    centred("FIVE DOLLAR PINT", name, by, (255, 255, 255, 255))
    centred("THE CHEAP DRINK MAP FOR NYC", tag, by + nh + 30, (255, 255, 255, 255))
    out = os.path.join(tmp, "intro.png")
    im.save(out)
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("recording")
    ap.add_argument("-o", "--out", default="app_preview_886x1920.mp4")
    ap.add_argument("--icon", default=os.path.join(HERE, "..", "assets", "icon.png"))
    ap.add_argument("--font", default=os.path.join(HERE, "Anton-Regular.ttf"))
    ap.add_argument("--start", type=float, default=0.0, help="seconds to cut from the start")
    ap.add_argument("--duration", type=float, help="length to keep (15-30); default: all, capped at 30")
    ap.add_argument("--captions")
    ap.add_argument("--no-captions", action="store_true")
    ap.add_argument("--caption-y", type=int, default=390, help="top of the caption box, in 1920-high pixels")
    ap.add_argument("--intro", action="store_true")
    ap.add_argument("--endcard", action="store_true")
    ap.add_argument("--pad", action="store_true")
    a = ap.parse_args()

    src_dur, has_audio, sw, sh = probe(a.recording)
    avail = src_dur - a.start
    dur = min(a.duration or avail, avail, 30.0)
    pad = 0.0
    if dur < 15.0:
        if not a.pad:
            sys.exit(f"Clip is {dur:.1f}s after trimming; Apple needs 15-30s. Record longer, or use --pad.")
        pad = 15.0 - dur
    total = round(dur + pad, 3)
    if abs(sw / sh - W / H) > 0.03:
        print(f"warning: source is {sw}x{sh}; it will be cropped to 9:19.5. Use a Face ID / Dynamic Island iPhone simulator.")

    caps = [] if a.no_captions else (load_captions(a.captions) if a.captions else DEFAULT_CAPTIONS)
    tmp = tempfile.mkdtemp(prefix="fdp_preview_")
    if a.intro:
        # keep captions off the title card: start them just after it
        caps = [(max(s, INTRO_LEN + 0.1), e, t) for s, e, t in caps if e - max(s, INTRO_LEN + 0.1) >= 1.5]

    v = [f"fps={FPS}", f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos", f"crop={W}:{H}", "setsar=1"]
    if pad:
        v.append(f"tpad=stop_mode=clone:stop_duration={pad}")
    font = esc(os.path.abspath(a.font))
    fs = 64
    for i, (s, e, text) in enumerate(caps):
        e = min(e, total)
        if s >= total:
            continue
        tf = os.path.join(tmp, f"cap{i}.txt")
        with open(tf, "w", encoding="utf-8") as f:
            f.write(text)
        fade = f"if(lt(t,{s}+0.25),(t-{s})/0.25,if(gt(t,{e}-0.25),({e}-t)/0.25,1))"
        v.append(
            f"drawtext=fontfile='{font}':textfile='{esc(tf)}':fontsize={fs}:fontcolor={YELLOW}"
            f":box=1:boxcolor={NAVY}@0.92:boxborderw=30:x=(w-text_w)/2:y={a.caption_y}"
            f":alpha='{fade}':enable='between(t,{s},{e})'"
        )
    end_s = max(0.0, total - 2.5)
    if a.endcard:
        v.append(f"drawbox=x=0:y=0:w=iw:h=ih:color={NAVY}@0.82:t=fill:enable='gte(t,{end_s})'")
        name = os.path.join(tmp, "name.txt")
        with open(name, "w") as f:
            f.write("FIVE DOLLAR PINT")
        tag = os.path.join(tmp, "tag.txt")
        with open(tag, "w") as f:
            f.write("CHEAP BEERS & COCKTAILS, NYC")
        v.append(f"drawtext=fontfile='{font}':textfile='{esc(name)}':fontsize=104:fontcolor=white"
                 f":x=(w-text_w)/2:y=1080:enable='gte(t,{end_s})'")
        v.append(f"drawtext=fontfile='{font}':textfile='{esc(tag)}':fontsize=54:fontcolor={YELLOW}"
                 f":x=(w-text_w)/2:y=1230:enable='gte(t,{end_s})'")
    vchain = ",".join(v)

    cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "warning", "-ss", str(a.start), "-t", str(dur), "-i", a.recording]
    inputs = 1
    if a.intro:
        cmd += ["-loop", "1", "-framerate", str(FPS), "-t", str(INTRO_LEN), "-i", intro_card(a.icon, a.font, tmp)]
        intro_idx = inputs
        inputs += 1
    if a.endcard:
        cmd += ["-loop", "1", "-t", str(total), "-i", rounded_icon(a.icon, tmp)]
        icon_idx = inputs
        inputs += 1
    if not has_audio or pad:
        cmd += ["-f", "lavfi", "-t", str(total), "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
        audio_map = f"{inputs}:a"
        inputs += 1
    else:
        audio_map = "0:a:0"

    fc = f"[0:v]{vchain}[base0];"
    last = "base0"
    if a.intro:
        # title card fades out over its last 0.3 s, revealing the footage
        fc += (f"[{intro_idx}:v]format=rgba,fade=t=out:st={INTRO_LEN - 0.3}:d=0.3:alpha=1[intro];"
               f"[{last}][intro]overlay=0:0:eof_action=pass[base1];")
        last = "base1"
    if a.endcard:
        fc += (f"[{icon_idx}:v]format=rgba[ic];"
               f"[{last}][ic]overlay=x=(W-w)/2:y=660:enable='gte(t,{end_s})'[base2];")
        last = "base2"
    fc += f"[{last}]format=yuv420p[v]"

    cmd += ["-filter_complex", fc, "-map", "[v]", "-map", audio_map, "-t", str(total),
            "-c:v", "libx264", "-preset", "medium", "-profile:v", "high", "-level:v", "4.0",
            "-b:v", "11M", "-maxrate", "12M", "-bufsize", "24M", "-r", str(FPS), "-pix_fmt", "yuv420p",
            "-x264-params", "threads=2:keyint=30:min-keyint=30:scenecut=0",
            "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2",
            "-movflags", "+faststart", a.out]
    run(cmd)

    # verify against the spec
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries",
                          "format=duration,size:stream=codec_name,profile,level,width,height,avg_frame_rate,r_frame_rate,pix_fmt,sample_rate,channels,bit_rate",
                          "-of", "json", a.out], check=True, capture_output=True, text=True).stdout
    j = json.loads(out)
    vs = next(s for s in j["streams"] if s["codec_name"] == "h264")
    au = next(s for s in j["streams"] if s["codec_name"] == "aac")
    d = float(j["format"]["duration"])
    mb = int(j["format"]["size"]) / 1e6
    checks = {
        "886x1920": (vs["width"], vs["height"]) == (W, H),
        "H.264 High <= L4.0": vs["profile"] == "High" and int(vs["level"]) <= 40,
        "30 fps": vs["avg_frame_rate"] == "30/1",
        "15-30 s": 15.0 <= d <= 30.05,
        "stereo AAC 48k": au["channels"] == 2 and au["sample_rate"] == "48000",
        "< 500 MB": mb < 500,
    }
    print(f"\n{a.out}: {vs['width']}x{vs['height']} {vs['profile']} L{vs['level']} {vs['avg_frame_rate']} fps, "
          f"{d:.2f}s, audio {au['channels']}ch {au['sample_rate']}Hz, {mb:.1f} MB")
    for k, ok in checks.items():
        print(("  OK   " if ok else "  FAIL ") + k)
    if not all(checks.values()):
        sys.exit(1)


if __name__ == "__main__":
    main()
