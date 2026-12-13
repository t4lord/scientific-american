---
description: Rules for translating and editing Scientific American (العلوم الأمريكية) issues in this repository.
---

# Scientific American Translation & Editorial Rule

Whenever the user asks to translate, review, fix, or add an issue of **Scientific American (`archive/sa/*`)**:

1. **Always read the cumulative guide first**:
   Read `archive/sa/TRANSLATION_GUIDE.md` before translating or editing any `archive/sa/*-text.json` file.
2. **Follow the writer profiles & glossary**:
   Apply the active writer profile (e.g., Rufus Porter for 1845 issues, Patent lists, 1845 Advertisements) and strictly avoid the documented literal-translation pitfalls (`Do.`, `Me.`, `Gin`, `Paper`, `Articles`, `Public accommodation`).
3. **Minimize token waste on layout**:
   Use `archive/sa/sa_pipeline.py` (or Ghostscript + `cwebp` + `tesseract` + Wikisource API) to generate page images and bounding boxes automatically instead of estimating boxes with vision tokens.
4. **Audit & update cumulatively**:
   - Run `python3 archive/sa/sa_pipeline.py --audit archive/sa/<NNN>-text.json` after editing translations.
   - Whenever you discover a new writer style, recurring abbreviation, or technical term, append it to `archive/sa/TRANSLATION_GUIDE.md` and log it in its Changelog.
