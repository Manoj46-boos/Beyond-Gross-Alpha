# U10 — Kaggle render + Hugging Face publish (free tier, unattended)

Everything in this repo renders with free tools only. The browser studio
remains the fastest path; this document is the headless path for Kaggle.

## One-time project prep (any machine with network)

```bash
npm install                      # canvas + typescript + edge-tts deps
node tools/prepare-tts.mjs       # generates .render-assets/tts/*.mp3 + manifest.json
                                 # (~180 Edge neural clips, word timings included)
```

Copy `.render-assets/` to the Kaggle dataset for the notebook (or regenerate
on Kaggle — network is available there and the cache is written to disk).

## Full episode on Kaggle (CPU session)

```bash
git clone https://github.com/Manoj46-boos/Beyond-Gross-Alpha
cd Beyond-Gross-Alpha && npm install
cp -r /kaggle/input/render-assets/.render-assets .
node tools/render-video.mjs --fps 30 --out /kaggle/working/episode.mp4
```

- Measured CPU cost (audit sandbox): ~2–4 fps at 1920×1080 → the 22.8-min
  episode (41,063 frames at 30fps, measured from buildTimeline) is 3–4 h on one
  session — inside the 12 h CPU limit.
- Split across 2–4 notebook workers with `--from N --to M` (frame indices),
  then `ffmpeg -f concat -i list.txt -c copy episode.mp4`.
- The same QA gates that run in the audit run during the render
  (`caption-pill contract`); the job prints a count if any frame violates.

## Publish to Hugging Face

Store the HF token as a Kaggle Secret named `HF_TOKEN` (never printed, never
committed):

```python
import os
from huggingface_hub import HfApi
api = HfApi(token=os.environ["HF_TOKEN"])
api.upload_file(
    path_or_fileobj="/kaggle/working/episode.mp4",
    path_in_repo="episodes/after-tax-returns.mp4",
    repo_id="YOUR_USER/beyond-gross-alpha",   # create the repo once in the UI
    repo_type="model",
)
```

CRF 18 at 1080p30 puts the full episode under ~2 GB (Hugging Face LFS cap
5 GB/file) — no splitting needed.

## What must NOT change

- Runtime: the timeline is built from the measured TTS clips — identical to
  the browser studio render (same length, same English script, 1920×1080@30).
- The QA gates are part of the pipeline, not an optional extra: a render that
  fails the caption-pill or text-collision gate is not publishable.
