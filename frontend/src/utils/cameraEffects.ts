export type BgMode =
  | 'none'
  | 'blur'
  | 'madinah_arch'
  | 'quiet_garden'
  | 'library'
  | 'home'
  | 'beach'
  | 'sky_day'
  | 'sky_night'
  | 'alwah'
  | 'masjid'
  | 'custom';

export type CamQuality = 'low' | 'sd' | 'hd' | 'fhd' | '4k';
export type FaceMask = 'none' | 'cat' | 'rabbit' | 'mustache' | 'dragon' | 'crown' | 'glasses';

export interface FaceLandmark {
  x: number;
  y: number;
  z?: number;
}

export const PHOTO_BG_URLS: Partial<Record<BgMode, string>> = {
  madinah_arch: '/backgrounds/madinah_arch.jpg',
  quiet_garden: '/backgrounds/quiet_garden.jpg',
  beach: '/backgrounds/beach.jpg',
  library: '/backgrounds/library.jpg',
  home: '/backgrounds/home.jpg',
  sky_day: '/backgrounds/sky_day.jpg',
  sky_night: '/backgrounds/sky_night.jpg',
};

export const CAM_QUALITY_CONFIG: Record<
  CamQuality,
  { width: number; height: number; fps: number; maxBitrate: number; label: string }
> = {
  low: { width: 426, height: 240, fps: 15, maxBitrate: 300_000, label: '240p (Eco)' },
  sd: { width: 640, height: 360, fps: 24, maxBitrate: 650_000, label: '360p (SD)' },
  hd: { width: 1280, height: 720, fps: 24, maxBitrate: 1_500_000, label: '720p (HD)' },
  fhd: { width: 1920, height: 1080, fps: 24, maxBitrate: 3_000_000, label: '1080p (FHD)' },
  '4k': { width: 3840, height: 2160, fps: 24, maxBitrate: 6_000_000, label: '4K UHD' },
};

export function getVideoConstraints(quality: CamQuality, deviceId?: string): MediaTrackConstraints {
  const cfg = CAM_QUALITY_CONFIG[quality];
  const dims = {
    width: { ideal: cfg.width },
    height: { ideal: cfg.height },
    frameRate: { ideal: cfg.fps, max: 30 },
  };
  return deviceId ? { deviceId: { exact: deviceId }, ...dims } : dims;
}

export async function setSenderVideoBitrate(sender: RTCRtpSender | null | undefined, quality: CamQuality) {
  if (!sender || typeof sender.getParameters !== 'function') return;
  try {
    const cfg = CAM_QUALITY_CONFIG[quality];
    const params = sender.getParameters();
    if (!params.encodings || params.encodings.length === 0) {
      params.encodings = [{}];
    }
    params.encodings[0]!.maxBitrate = cfg.maxBitrate;
    params.encodings[0]!.maxFramerate = cfg.fps;
    (params as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference = 'balanced';
    await sender.setParameters(params);
  } catch {
    // ignore browsers that restrict setParameters
  }
}

export function preferOpusDtx(sdp?: string): string | undefined {
  if (!sdp) return sdp;
  const lines = sdp.split('\r\n');
  const opusLine = lines.find((l) => l.startsWith('a=rtpmap:') && /opus\/48000/i.test(l));
  if (!opusLine) return sdp;
  const pt = opusLine.slice('a=rtpmap:'.length).split(' ')[0];
  if (!pt) return sdp;
  const fmtpPrefix = `a=fmtp:${pt} `;
  let patched = false;
  const out = lines.map((line) => {
    if (line.startsWith(fmtpPrefix)) {
      patched = true;
      let next = line;
      if (!next.includes('usedtx=')) next += ';usedtx=1';
      if (!next.includes('useinbandfec=')) next += ';useinbandfec=1';
      if (!next.includes('maxaveragebitrate=')) next += ';maxaveragebitrate=40000';
      return next;
    }
    return line;
  });
  if (!patched) {
    const idx = out.findIndex((l) => l === opusLine);
    if (idx !== -1) {
      out.splice(idx + 1, 0, `${fmtpPrefix}minptime=10;useinbandfec=1;usedtx=1;maxaveragebitrate=40000`);
    }
  }
  return out.join('\r\n');
}

export function drawCoverImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement, W: number, H: number) {
  const iw = img.naturalWidth || W;
  const ih = img.naturalHeight || H;
  const scale = Math.max(W / iw, H / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

export function renderStaticBackdrop(bctx: CanvasRenderingContext2D, mode: BgMode, W: number, H: number) {
  if (mode === 'beach') {
    const sky = bctx.createLinearGradient(0, 0, 0, H * 0.58);
    sky.addColorStop(0, '#0284C7');
    sky.addColorStop(1, '#BAE6FD');
    bctx.fillStyle = sky;
    bctx.fillRect(0, 0, W, H * 0.58);
    const sea = bctx.createLinearGradient(0, H * 0.56, 0, H * 0.78);
    sea.addColorStop(0, '#0369A1');
    sea.addColorStop(1, '#22D3EE');
    bctx.fillStyle = sea;
    bctx.fillRect(0, H * 0.56, W, H * 0.22);
    const sand = bctx.createLinearGradient(0, H * 0.76, 0, H);
    sand.addColorStop(0, '#FDE68A');
    sand.addColorStop(1, '#D97706');
    bctx.fillStyle = sand;
    bctx.fillRect(0, H * 0.76, W, H * 0.24);
    return;
  }
  if (mode === 'library') {
    const wall = bctx.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#291D14');
    wall.addColorStop(1, '#1C130D');
    bctx.fillStyle = wall;
    bctx.fillRect(0, 0, W, H);
    const bookColors = ['#991B1B', '#065F46', '#1E3A8A', '#92400E', '#581C87'];
    const shelfH = H / 4;
    for (let s = 0; s < 4; s++) {
      const sy = (s + 1) * shelfH - 10;
      for (let bx = 18; bx < W - 28; bx += 22) {
        bctx.fillStyle = bookColors[(bx + s) % bookColors.length]!;
        bctx.fillRect(bx, sy - shelfH * 0.65, 18, shelfH * 0.65);
      }
      bctx.fillStyle = '#451A03';
      bctx.fillRect(0, sy, W, 10);
    }
    return;
  }
  if (mode === 'madinah_arch' || mode === 'quiet_garden') {
    const g = bctx.createLinearGradient(0, 0, W, H);
    if (mode === 'madinah_arch') {
      g.addColorStop(0, '#064E3B');
      g.addColorStop(0.5, '#0F766E');
      g.addColorStop(1, '#1E293B');
    } else {
      g.addColorStop(0, '#14532D');
      g.addColorStop(0.6, '#15803D');
      g.addColorStop(1, '#DCFCE7');
    }
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, W, H);
    return;
  }
  if (mode === 'home') {
    const wall = bctx.createLinearGradient(0, 0, W, H);
    wall.addColorStop(0, '#F5F0E6');
    wall.addColorStop(1, '#E7DFD1');
    bctx.fillStyle = wall;
    bctx.fillRect(0, 0, W, H);
    return;
  }
  if (mode === 'sky_day') {
    const sky = bctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0284C7');
    sky.addColorStop(1, '#E0F2FE');
    bctx.fillStyle = sky;
    bctx.fillRect(0, 0, W, H);
    return;
  }
  if (mode === 'sky_night') {
    const sky = bctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#020617');
    sky.addColorStop(1, '#1E1B4B');
    bctx.fillStyle = sky;
    bctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 65; i++) {
      bctx.fillStyle = i % 5 === 0 ? '#FEF08A' : 'rgba(255,255,255,0.8)';
      bctx.beginPath();
      bctx.arc(((i * 197 + 31) % 997) / 997 * W, ((i * 313 + 17) % 613) / 613 * H * 0.85, (i % 2) + 0.8, 0, Math.PI * 2);
      bctx.fill();
    }
    return;
  }

  const grad = bctx.createLinearGradient(0, 0, W, H);
  if (mode === 'alwah') {
    grad.addColorStop(0, '#022C22');
    grad.addColorStop(0.5, '#065F46');
    grad.addColorStop(1, '#064E3B');
  } else {
    grad.addColorStop(0, '#0F172A');
    grad.addColorStop(0.5, '#1E293B');
    grad.addColorStop(1, '#3B0F1E');
  }
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, W, H);
  bctx.save();
  bctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
  bctx.font = `bold ${Math.round(H * 0.08)}px Tahoma, Arial, sans-serif`;
  bctx.textAlign = 'center';
  bctx.fillText(mode === 'alwah' ? 'أكاديمية ألواح' : 'المقرأة الإلكترونية', W / 2, H * 0.16);
  bctx.strokeStyle = 'rgba(251, 191, 36, 0.25)';
  bctx.lineWidth = 3;
  bctx.strokeRect(18, 18, W - 36, H - 36);
  bctx.restore();
}

export function drawFaceMask(
  ctx: CanvasRenderingContext2D,
  landmarks: FaceLandmark[],
  mask: FaceMask,
  W: number,
  H: number
) {
  if (mask === 'none' || landmarks.length < 468) return;
  const p = (idx: number) => ({ x: landmarks[idx]!.x * W, y: landmarks[idx]!.y * H });
  const leftEye = p(33);
  const rightEye = p(263);
  const nose = p(1);
  const upperLip = p(0);
  const forehead = p(10);

  const eyeDist = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y);
  if (eyeDist < 10) return;
  const angle = Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x);

  const drawRotated = (cx: number, cy: number, fn: () => void) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
    ctx.shadowBlur = eyeDist * 0.1;
    ctx.shadowOffsetY = eyeDist * 0.04;
    fn();
    ctx.restore();
  };

  if (mask === 'cat') {
    drawRotated(forehead.x, forehead.y, () => {
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * eyeDist * 0.72, -eyeDist * 0.12);
        ctx.rotate(side * 0.24);
        const earW = eyeDist * 0.44;
        const earH = eyeDist * 0.56;
        ctx.beginPath();
        ctx.moveTo(-earW * 0.52, 0);
        ctx.quadraticCurveTo(-earW * 0.25, -earH * 0.7, 0, -earH);
        ctx.quadraticCurveTo(earW * 0.25, -earH * 0.7, earW * 0.52, 0);
        ctx.closePath();
        ctx.fillStyle = '#1E293B';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-earW * 0.28, -earH * 0.06);
        ctx.quadraticCurveTo(0, -earH * 0.7, earW * 0.28, -earH * 0.06);
        ctx.closePath();
        ctx.fillStyle = '#FB7185';
        ctx.fill();
        ctx.restore();
      });
    });
    drawRotated(nose.x, nose.y, () => {
      const nw = eyeDist * 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, nw * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#FB7185';
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(1.2, eyeDist * 0.02);
      [-1, 1].forEach((side) => {
        [-0.16, 0, 0.16].forEach((dy) => {
          ctx.beginPath();
          ctx.moveTo(side * eyeDist * 0.24, dy * eyeDist * 0.45);
          ctx.lineTo(side * eyeDist * 0.9, dy * eyeDist * 0.85);
          ctx.stroke();
        });
      });
    });
  } else if (mask === 'rabbit') {
    drawRotated(forehead.x, forehead.y, () => {
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * eyeDist * 0.5, -eyeDist * 0.1);
        ctx.rotate(side * 0.16);
        ctx.beginPath();
        ctx.ellipse(0, -eyeDist * 0.46, eyeDist * 0.23, eyeDist * 0.52, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, -eyeDist * 0.44, eyeDist * 0.12, eyeDist * 0.34, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#F472B6';
        ctx.fill();
        ctx.restore();
      });
    });
  } else if (mask === 'mustache') {
    const mx = (nose.x + upperLip.x) / 2;
    const my = (nose.y + upperLip.y) / 2 + eyeDist * 0.03;
    drawRotated(mx, my, () => {
      const mw = eyeDist * 0.6;
      const mh = eyeDist * 0.22;
      ctx.fillStyle = '#1C1917';
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(side * mw * 0.35, -mh, side * mw * 0.85, -mh * 0.3, side * mw, -mh * 0.65);
        ctx.bezierCurveTo(side * mw * 0.9, mh * 0.55, side * mw * 0.35, mh * 0.55, 0, mh * 0.16);
        ctx.closePath();
        ctx.fill();
      });
    });
  } else if (mask === 'dragon') {
    drawRotated(forehead.x, forehead.y, () => {
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(side * eyeDist * 0.6, -eyeDist * 0.08);
        ctx.rotate(side * 0.28);
        const grad = ctx.createLinearGradient(0, 0, 0, -eyeDist * 0.88);
        grad.addColorStop(0, '#450A0A');
        grad.addColorStop(0.55, '#DC2626');
        grad.addColorStop(1, '#FDE047');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-eyeDist * 0.16, 0);
        ctx.quadraticCurveTo(side * eyeDist * 0.2, -eyeDist * 0.5, side * eyeDist * 0.04, -eyeDist * 0.88);
        ctx.quadraticCurveTo(-side * eyeDist * 0.07, -eyeDist * 0.45, eyeDist * 0.16, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    });
  } else if (mask === 'crown') {
    drawRotated(forehead.x, forehead.y - eyeDist * 0.2, () => {
      const cw = eyeDist * 0.96;
      const ch = eyeDist * 0.52;
      const grad = ctx.createLinearGradient(-cw * 0.5, -ch, cw * 0.5, 0);
      grad.addColorStop(0, '#B45309');
      grad.addColorStop(0.4, '#FDE047');
      grad.addColorStop(0.8, '#F59E0B');
      grad.addColorStop(1, '#92400E');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(1.4, eyeDist * 0.024);
      ctx.beginPath();
      ctx.moveTo(-cw * 0.5, 0);
      ctx.lineTo(-cw * 0.56, -ch * 0.85);
      ctx.lineTo(-cw * 0.25, -ch * 0.42);
      ctx.lineTo(0, -ch);
      ctx.lineTo(cw * 0.25, -ch * 0.42);
      ctx.lineTo(cw * 0.56, -ch * 0.85);
      ctx.lineTo(cw * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      [
        { x: 0, y: -ch * 0.42, c: '#EF4444' },
        { x: -cw * 0.28, y: -ch * 0.22, c: '#10B981' },
        { x: cw * 0.28, y: -ch * 0.22, c: '#3B82F6' },
      ].forEach((j) => {
        ctx.beginPath();
        ctx.arc(j.x, j.y, eyeDist * 0.06, 0, Math.PI * 2);
        ctx.fillStyle = j.c;
        ctx.fill();
      });
    });
  } else if (mask === 'glasses') {
    const cx = (leftEye.x + rightEye.x) / 2;
    const cy = (leftEye.y + rightEye.y) / 2;
    drawRotated(cx, cy, () => {
      const gw = eyeDist * 0.46;
      const gh = eyeDist * 0.28;
      const offset = eyeDist * 0.47;
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = Math.max(2, eyeDist * 0.04);
      [-1, 1].forEach((side) => {
        const lx = side * offset - gw * 0.5;
        const ly = -gh * 0.5;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(lx, ly, gw, gh, gh * 0.28);
        ctx.fill();
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(-offset + gw * 0.5, -gh * 0.1);
      ctx.lineTo(offset - gw * 0.5, -gh * 0.1);
      ctx.stroke();
    });
  }
}
