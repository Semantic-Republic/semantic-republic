# The Semantic Republic: Official Seal Asset Kit

## Contents
| Folder / file | What it is | Use it for |
|---|---|---|
| `png/seal-fullcolor-{size}.png` | Full-color seal on its own disc (the paper fill inside the circle is kept; outside is transparent) | Websites, documents and slides on any background |
| `png/seal-sepia-{size}.png` | Ink only, sepia brown #3B2A1A, transparent paper | Default on white or cream paper; letterheads |
| `png/seal-black-{size}.png` | Ink only, black | One-color printing, faxes and photocopies, laser engraving |
| `png/seal-white-{size}.png` | Ink only, white (reversed) | Dark backgrounds, video overlays |
| `png/seal-gold-{size}.png` | Ink only, gold #B8912F | Foil-stamping previews, certificates |
| `png/seal-wax-red-{size}.png` | Ink only, deep red #7A1E1E with a subtle emboss | Wax-seal previews only (not a production file) |
| `png/seal-stamp-{size}.png` | One color, high-contrast, slightly bold | Rubber stamps, embossers, low-resolution printing |
| `vector/seal-black.svg`, `.pdf`, `.eps` | One-color potrace vector of the ink | Stamps, engraving, die-cut wax-seal dies, embroidery digitizing, vinyl cutting |
| `mark/mark-detailed-{size}.png` | Shield on a circle (detailed) | Avatars and icons from 64 px up |
| `mark/mark-simple-{size}.png` | Simplified shield on a circle | Anything below 64 px: tabs, app badges |
| `web/favicon.ico` | 16, 32 and 48 px (simple mark) | Browser favicon |
| `web/apple-touch-icon.png` | 180 px (detailed mark) | iOS home screen |
| `mockups/letterhead-header.png` | Letterhead header (300 dpi, US Letter width) | Template reference |
| `mockups/contact-sheet.png` | Every variant on light and dark backgrounds | Quick review |
| `source/seal-master-render.jpg` | The master render | Archive only |
| `tools/build-all.sh` (+ `*.py`) | Regenerates the whole kit from `source/` only: `bash tools/build-all.sh` (needs Python 3 with Pillow + numpy, ImageMagick, potrace, Ghostscript) | Rebuilds |

Every PNG variant comes at 4096, 2048, 1024, 512 and 256 px, on a transparent background.

## Clear space
Keep clear space of **at least 10% of the seal's diameter** on every side. Nothing (text, edges or other marks) may enter it.

## Minimum sizes
- **Full seal:** 96 px on screen, or 0.75 in (19 mm) in print. Below that, the lettering is illegible.
- **Below 96 px or 0.75 in:** use the **mark**. Use the detailed mark from 64 px and the simple mark below 64 px.
- **Stamps and embossers:** the full seal needs at least a 1.5 in (38 mm) die. Use `seal-stamp` or the vector file.

## Colors
| Name | Hex | RGB | CMYK (approx.) | Pantone (approximate suggestion) |
|---|---|---|---|---|
| Sepia ink | #3B2A1A | 59 42 26 | 0 29 56 77 | ≈ PMS 4625 C |
| Parchment | #F4EBDD | 244 235 221 | 0 4 9 4 | ≈ PMS 7527 C (lighter tint) |
| Gold (foil) | #B8912F | 184 145 47 | 0 21 74 28 | ≈ PMS 7557 C; metallic ≈ PMS 871 C |
| Wax red | #7A1E1E | 122 30 30 | 0 75 75 52 | ≈ PMS 7623 C |
| Black | #000000 | 0 0 0 | 0 0 0 100 (rich black 60 40 40 100) | Black 6 C |
| White | #FFFFFF | 255 255 255 | 0 0 0 0 | — |

CMYK and Pantone values are approximations. Confirm them against a physical swatch and a proof from the printer.

## Don'ts
- Don't stretch, skew, rotate or crop the seal (the mark is the only approved crop).
- Don't recolor it outside the palette, or add gradients, drop shadows, glows or outlines (the wax preview is a preview only).
- Don't place ink-only versions on busy photos or low-contrast backgrounds. Use the white version on dark backgrounds, or the full-color disc.
- Don't re-type, translate or edit the lettering or mottos.
- Don't use the full seal below its minimum size.
- Don't use the seal in a way that suggests a government office, a government document or official government status.

## About the lettering (important)
Seal artwork: The Semantic Republic Builders. The master render was upscaled about 5.8× (Lanczos), so fine engraving detail is soft at the largest sizes. The lettering also has small irregularities: the condensed side mottos use a different typeface from the ring lettering, the spacing is uneven, and "SAPIENS" sits close to the inner ring. **Before official print runs, wax-seal dies, embossers or rubber stamps, have a designer vector-redraw the lettering** (and ideally the whole seal) for exact spelling, kerning and line weights. Treat the potrace vector as an interim production file.

## Lettering check
Checked visually at 2048 px:
- top ring: THE SEMANTIC REPUBLIC
- left motto: CIVIS LIBER ET SAPIENS
- right motto: SUI IPSIUS RECTOR
- bottom ring: CIVIS EX VERITATE

All spellings are correct.
