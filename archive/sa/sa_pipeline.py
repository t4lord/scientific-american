#!/usr/bin/env python3
"""Helper pipeline for preparing and auditing Scientific American issues."""
import argparse
import json
import re
import sys

RED_FLAGS = [
    (r'\bيفعل\.', '"Do." translated literally as "يفعل." instead of "أيضاً/نفسه"'),
    (r'،\s*أنا[؛،\.]', '"Me." (Maine) translated literally as "أنا"'),
    (r'\bالجن\b', '"Gin" (cotton gin) translated literally as "الجن"'),
    (r'تدور أحداث', '"is about ..." translated literally like a story plot'),
    (r'بهذه الورقة', '"this paper" translated literally as "هذه الورقة" instead of "الصحيفة"'),
    (r'سكن الجمهور', '"public accommodation" translated literally as "سكن الجمهور"'),
    (r'إلقاء المقالات', '"articles for exhibition" translated as "إلقاء المقالات" instead of "المعروضات"'),
]


def audit(path: str) -> int:
    with open(path, encoding='utf-8') as f:
        rows = json.load(f)

    issues = 0
    for idx, row in enumerate(rows):
        ar = (row.get('ar') or '').strip()
        en = (row.get('en') or '').strip()
        tag = f"[row {idx} | p{row.get('page')} | {row.get('article')}]"

        if not ar:
            print(f"EMPTY_AR {tag}")
            issues += 1
            continue

        latin = re.findall(r'[A-Za-z]{2,}', ar)
        if latin:
            print(f"LATIN_IN_AR {tag}: {latin[:6]}")
            issues += 1

        for pat, desc in RED_FLAGS:
            if re.search(pat, ar):
                print(f"RED_FLAG {tag}: {desc}")
                issues += 1

        if len(en) > 50 and len(ar) < len(en) * 0.25:
            print(f"TOO_SHORT {tag}: en={len(en)}, ar={len(ar)}")
            issues += 1

    print(f"Audit complete: {len(rows)} rows checked, {issues} issue(s) found.")
    return 1 if issues else 0


def main() -> int:
    parser = argparse.ArgumentParser(description='Scientific American issue audit helper')
    parser.add_argument('--audit', metavar='TEXT_JSON', help='Audit a *-text.json translation file')
    args = parser.parse_args()
    if args.audit:
        return audit(args.audit)
    parser.print_help()
    return 0


if __name__ == '__main__':
    sys.exit(main())
