#!/usr/bin/env python3
"""R12/S15 gate — source-chip date integrity: every on-screen source chip must
cite a publication dated on or before the build date. Parses the S1-S21 chip
strings in src/lib/engine/script-data.ts for "Mon YYYY" / "D Mon YYYY" /
"YYYY" patterns and fails the render if any date is in the future — the
retention device (sourced chips) only works if the citations are verifiable
at publish time (the audit's S15 finding).
"""
import datetime as dt
import re
import sys

MONTHS = {m.lower(): i for i, m in enumerate(
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], 1)}

def main():
    src = open('src/lib/engine/script-data.ts', encoding='utf-8').read()
    today = dt.date.today()
    chips = re.findall(r"const (S\d+) = '([^']+)'", src)
    bad = []
    checked = 0
    for sid, text in chips:
        # find month-year tokens like "Jan 2026" / "Jun 7 2026" / "2026"
        for m in re.finditer(r'\b([A-Z][a-z]{2})\s+(\d{1,2},\s*)?(\d{4})\b', text):
            mon = MONTHS.get(m.group(1).lower())
            year = int(m.group(3))
            if not mon:
                continue
            day = int(m.group(2).rstrip(', ')) if m.group(2) else 1
            d = dt.date(year, mon, day)
            checked += 1
            if d > today:
                bad.append((sid, m.group(0), d.isoformat()))
        for m in re.finditer(r'\b(20\d{2})\b', text):
            checked += 1
            if int(m.group(1)) > today.year:
                bad.append((sid, m.group(0), m.group(1)))
    if bad:
        print('SOURCE DATE GATE FAILED — chips cite future-dated sources:')
        for sid, tok, d in bad:
            print(f'  {sid}: "{tok}" ({d}) is after the build date {today.isoformat()}')
        sys.exit(1)
    print(f'source date gate clean — {len(chips)} chips, {checked} dated tokens, all <= {today.isoformat()}')

if __name__ == '__main__':
    main()
