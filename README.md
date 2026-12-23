# Press Palette Lab

An offline digital palette proofing prototype for illustrators designing limited-color artwork. Compare an untextured nearest-color proof to an error-diffused version, inspect exactly how many pixels use each palette color, and save a reduced-color RGB PNG plus an evidence report.


## Run

**Windows:** extract this repository ZIP, then double-click `index.html` to open it in a recent Chrome, Edge, or Firefox browser. No installation, internet connection, server, API key, or login is required.

1. Choose Evening estuary or Autumn orchard.
2. Select a preset, or enter 3–6 distinct RGB hex colors.
3. Compare the source, flat-color and error-diffusion plates, and color usage.
4. Choose the proof to export and press **Download PNG**. Download the palette report for JSON containing both sets of exact counts and error metrics.

The default 144 × 96 Evening estuary (13,824 pixels) with the Coastal poster palette yields:

| Method | Pixel error, lower is better | Local tone error, lower is better |
|---|---:|---:|
| Flat | 8.48 | 8.84 |
| Error diffusion | 11.65 | 3.76 |

Diffusion reduces the local tone error by 57.5%, while increasing pixel error. This is a tradeoff: grain is not always preferable to flat areas. The metrics apply only to the generated sample, not every image.

## Implementation

Convert 8-bit sRGB to linear-light RGB. Transform to OKLab and choose the nearest color by squared Euclidean distance (ties select the first color). For diffusion, visit left-to-right, top-to-bottom. Clip the working linear RGB channels to [0,1] before matching; scatter the clipped sample minus selected color residual right (7/16), lower left (3/16), down (5/16), and lower right (1/16). Discard out-of-bounds contributions without renormalizing. Output remains exactly on the selected palette. The browser exports a true-color PNG using only the chosen RGB values, not an indexed file.

Pixel error is 100 × root mean squared Euclidean OKLab distance per pixel. Local tone error is 100 × root mean squared linear RGB channel difference between nonoverlapping 4 × 4 block means, weighting partial edge blocks by pixel count. Both metrics are unitless; they measure different tradeoffs and are not directly comparable to each other.

## Source and tests

- `core.js`: pure mapping and metric functions
- `illustration.js`: deterministic procedural RGB samples
- `app.js`: browser controls, Canvas drawing and PNG/JSON export
- `template.html`, `style.css`: interface source
- `build.js`: generates the standalone `index.html`
- `tests.js`: Node standard-library tests

Install Node.js 20+ for development, then use PowerShell in this folder:

```powershell
node --test tests.js
node build.js
start index.html
```

No npm dependencies or Python packages required. Nine tests cover known color reference values, exact palette preservation, 320 randomized mappings compared to an independent gather-based scalar oracle, default regression, exact counts, local metric edge weighting, determinism and invalid inputs.

## Limitations and provenance

AI-assisted portfolio prototype, using synthetic artwork only. It does not load or modify externally supplied images, perform physical ink separation, use ICC/CMYK printer profiles, or guarantee real printed results. RGB color-count reduction is not a prediction of ink coverage or cost. The intended result is a reproducible digital comparison. Learn, inspect and modify the source before representing personal contributions in a portfolio.
