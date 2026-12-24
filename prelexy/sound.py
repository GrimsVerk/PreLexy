"""Audio through external tools (ffmpeg, piper), packed so a browser can slice it by byte offset."""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path

PIPER = ["uvx", "-p", "3.13", "--from", "piper-tts", "piper"]


def _mp3(args: list[str], out: Path, kbps: int) -> None:
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", *args, "-ac", "1", "-ar", "24000"]
        + ["-codec:a", "libmp3lame", "-b:a", f"{kbps}k", "-write_xing", "0", "-id3v2_version", "0"]
        + [str(out)],
        check=True,
    )


def speak(lines: list[str], voice: Path, out_dir: Path) -> list[Path]:
    """One mp3 per line, silence trimmed and loudness evened out."""
    out_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        text = Path(tmp, "in.txt")
        text.write_text("\n".join(lines) + "\n", "utf-8")
        wavs = Path(tmp, "wav")
        wavs.mkdir()
        subprocess.run(
            [*PIPER, "-m", str(voice), "-c", f"{voice}.json", "-i", str(text)]
            + ["--output-dir", str(wavs), "--length-scale", "1.08"],
            check=True,
            capture_output=True,
        )
        made = sorted(wavs.glob("*.wav"), key=lambda p: (len(p.stem), p.stem))
        if len(made) != len(lines):
            raise RuntimeError(f"piper made {len(made)} files for {len(lines)} lines")
        outs = []
        trim = "silenceremove=start_periods=1:start_threshold=-45dB"
        for i, wav in enumerate(made):
            out = out_dir / f"{i:04d}.mp3"
            tail = "areverse," + trim + ",areverse,adelay=40,apad=pad_dur=0.08"
            _mp3(["-i", str(wav), "-af", f"{trim},{tail},loudnorm=I=-18:TP=-2"], out, 48)
            outs.append(out)
        return outs


def cut(source: Path, start: int, end: int, out: Path) -> Path:
    """A clip in milliseconds, with a little air and a soft edge."""
    begin, length = max(0, start - 140) / 1000, (end - start + 260) / 1000
    fade = f"afade=t=in:d=0.05,afade=t=out:st={max(0.0, length - 0.12):.3f}:d=0.12"
    window = ["-ss", f"{begin:.3f}", "-t", f"{length:.3f}", "-i", str(source)]
    _mp3([*window, "-af", f"{fade},loudnorm=I=-18:TP=-2"], out, 56)
    return out


def bundle(files: list[Path], out: Path) -> list[tuple[int, int]]:
    """Join mp3s end to end; returns (offset, length) in bytes of each."""
    spans, offset = [], 0
    with out.open("wb") as joined:
        for file in files:
            data = file.read_bytes()
            joined.write(data)
            spans.append((offset, len(data)))
            offset += len(data)
    return spans
