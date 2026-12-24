"""Listen to the generated and cut audio with a speech recogniser and write down what it hears.

Run apart from the package (faster-whisper is large and only needed here):
uv run --no-project -p 3.13 --with faster-whisper --with "av<17" \\
    python prelexy/check_audio.py DIR OUT
"""

import json
import sys
from pathlib import Path

from faster_whisper import WhisperModel  # type: ignore[import-not-found, unused-ignore]

folder, out = Path(sys.argv[1]), Path(sys.argv[2])
model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8", cpu_threads=16)
heard = json.loads(out.read_text()) if out.exists() else {}
for file in sorted(folder.rglob("*.mp3")):
    key = str(file.relative_to(folder).with_suffix(""))
    if key not in heard:
        parts, _ = model.transcribe(str(file), language="nl", condition_on_previous_text=False)
        heard[key] = " ".join(p.text.strip() for p in parts)
out.write_text(json.dumps(heard, ensure_ascii=False, indent=0), "utf-8")
print(len(heard))
