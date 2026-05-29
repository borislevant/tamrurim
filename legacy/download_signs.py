#!/usr/bin/env python3
"""
============================================================
סקריפט הורדת תמרורי ישראל מויקישיתוף - גרסה משופרת
============================================================
- הורדה סדרתית (אחד אחרי השני) למניעת 429
- השהייה בין בקשות
- ניסיון חוזר עם backoff על שגיאות 429
- User-Agent מלא לפי דרישות ויקימדיה
"""

import os
import sys
import subprocess
import shutil
import hashlib
import time

# ============================================================
# רשימת כל הקודים של תמרורים רשמיים
# ============================================================
# קודים אלה מסונכרנים עם signs.js (נבנה ממקור סמכותי - ויקיפדיה).
# 189 תמרורים - כל אחד עם תמונת SVG בוויקישיתוף.
# קודים שאין להם תמונה זמינה הוסרו במכוון - לא נוצרים placeholders.
# שימו לב לסיומות וריאנטים: a, b, c, L, R, p (לטיני, לא פ' עברית).
SIGN_CODES = [
    # אזהרה והתראה (101-152)
    '101', '102', '103', '104', '105', '106', '107', '108', '109', '110',
    '111', '112L', '112R', '113', '114', '115', '116', '117', '118', '119',
    '120', '121', '122', '123', '124', '125', '126', '127a', '127b', '128a',
    '129a', '130', '131', '132', '133', '134', '135', '136', '137', '138',
    '140', '141', '142', '143', '144', '145', '146a', '146b', '147', '148',
    '149', '150', '151', '152a', '152b',

    # הוריה (201-231)
    '201', '202', '203', '204', '205', '206', '207', '208', '209', '210',
    '211', '212', '213', '214', '215', '217', '219', '220', '221', '222',
    '223', '224', '225', '226', '227', '228', '229', '230a', '230b', '231a',
    '231b',

    # זכות קדימה (301-310)
    '301', '302', '303', '304', '305', '306', '307', '308', '309', '310',

    # איסורים והגבלות (401-441)
    '401', '402', '403', '404', '405', '406', '407', '408', '409', '410',
    '411', '412', '413', '414', '414a', '415', '416', '417', '418', '419',
    '420', '421', '422', '423', '424', '425', '428', '429', '430', '431',
    '432', '433', '434', '437', '438', '439', '441',

    # תחבורה ציבורית (501-510)
    '501', '502', '504', '505', '506', '507', '508', '510',

    # מודיעין והדרכה (601-637)
    '601a', '601b', '602a', '602b', '607a', '608', '610a', '610b', '616a', '616b',
    '617a', '617b', '617c', '618', '619', '620', '621', '622', '623', '624',
    '625', '626', '628', '629a', '629b', '629c', '629p', '630', '631', '632',
    '633', '634', '635', '636', '637',

    # תמרורים באתר עבודה (901-935)
    '901', '902', '903', '904', '905', '906', '907', '908', '909', '910',
    '911', '912', '913', '914a', '914b', '915a', '916', '917', '929', '935',
]

# תיקיית יעד
OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'signs')

# הורדה ישירות מ-upload.wikimedia.org (ה-CDN הסטטי) במקום
# Special:FilePath, שהוא endpoint של MediaWiki ומגביל קצב באגרסיביות.
# הנתיב נגזר מ-md5 של שם הקובץ: /{md5[0]}/{md5[:2]}/{filename}
def _upload_url(code):
    filename = f'Israel_road_sign_{code}.svg'
    h = hashlib.md5(filename.encode('utf-8')).hexdigest()
    return f'https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{filename}'


# User-Agent מלא לפי דרישות ויקימדיה
# https://meta.wikimedia.org/wiki/User-Agent_policy
USER_AGENT = 'IsraeliRoadSignsApp/1.0 (https://github.com/; educational use - theory test practice)'

# הגדרות הורדה
DELAY_BETWEEN = 0.3      # שניות המתנה בין בקשות
MAX_TIME = 20            # שניות מקסימום לבקשה (curl --max-time) - הורג חיבורים תקועים
CONNECT_TIMEOUT = 8      # שניות מקסימום לחיבור TCP
CURL_RETRIES = 4         # ניסיונות חוזרים אוטומטיים של curl על שגיאות זמניות

# ============================================================

def download_one(code):
    """
    מוריד תמרור יחיד דרך curl. curl מטפל ב-keep-alive, retry, timeout
    מוחלט ומיפוי HTTP errors בצורה אמינה יותר מ-urllib.
    מחזיר tuple (success, message)
    """
    url = _upload_url(code)
    out_path = os.path.join(OUT_DIR, f'{code}.svg')

    # אם כבר קיים - דלג
    if os.path.exists(out_path) and os.path.getsize(out_path) > 100:
        return (True, 'cached')

    # curl -f: נכשל ב-HTTP error במקום לכתוב את ה-error body
    # --retry + --retry-all-errors: ניסיון חוזר אוטומטי כולל על 429
    # --max-time: הריגה מוחלטת אחרי N שניות (פתרון להאנגים)
    # -w '%{http_code}': מחזיר את קוד ה-HTTP ב-stdout כדי לזהות 404
    cmd = [
        'curl', '-sS', '-L',
        '--fail-with-body',
        '--connect-timeout', str(CONNECT_TIMEOUT),
        '--max-time', str(MAX_TIME),
        '--retry', str(CURL_RETRIES),
        '--retry-delay', '2',
        '--retry-all-errors',
        '-A', USER_AGENT,
        '-o', out_path,
        '-w', '%{http_code}',
        url,
    ]

    try:
        result = subprocess.run(
            cmd, capture_output=True, text=True,
            # תקרה קשיחה: אם curl איכשהו לא יחזיר אחרי כל הניסיונות
            timeout=MAX_TIME * (CURL_RETRIES + 1) + 10,
        )
    except subprocess.TimeoutExpired:
        # הסר קובץ חלקי אם נוצר
        if os.path.exists(out_path):
            try: os.remove(out_path)
            except OSError: pass
        return (False, 'תקוע - timeout מוחלט')

    http_code = (result.stdout or '').strip()

    if result.returncode == 0:
        size = os.path.getsize(out_path) if os.path.exists(out_path) else 0
        if size < 100:
            try: os.remove(out_path)
            except OSError: pass
            return (False, 'empty file')
        return (True, f'{size//1024}KB')

    # נכשל - נקה קובץ חלקי
    if os.path.exists(out_path):
        try: os.remove(out_path)
        except OSError: pass

    if http_code == '404':
        # הקובץ פשוט לא קיים בויקישיתוף. לא יוצרים placeholder -
        # ה-SIGN_CODES כאן אמור להכיל רק קודים שלוויקישיתוף יש להם תמונה.
        # 404 פה אומר שמשהו בסנכרון בין signs.js לרשימה הזאת נשבר.
        return (False, '404 - לא קיים בויקישיתוף (בדוק סנכרון SIGN_CODES)')
    if http_code == '429':
        return (False, '429 - rate limited (גם אחרי retry)')
    if http_code and http_code != '000':
        return (False, f'HTTP {http_code}')

    # curl exit codes: 6=DNS, 7=connect, 28=timeout, 56=recv error
    stderr_snippet = (result.stderr or '').strip().split('\n')[-1][:60]
    return (False, f'curl exit {result.returncode}: {stderr_snippet}')


def main():
    print("=" * 64)
    print("  סקריפט הורדת תמרורי ישראל מויקישיתוף")
    print("=" * 64)
    print()

    if shutil.which('curl') is None:
        print("שגיאה: curl לא מותקן.")
        print("ב-macOS curl מותקן כברירת מחדל. ב-Linux: apt install curl / yum install curl")
        sys.exit(1)

    os.makedirs(OUT_DIR, exist_ok=True)
    print(f"  תיקיית יעד:    {OUT_DIR}")
    print(f"  סה\"כ להורדה:    {len(SIGN_CODES)} תמרורים")
    print(f"  קצב הורדה:      ~{1/DELAY_BETWEEN:.1f} קבצים/שנייה (סדרתי, מנומס)")
    print(f"  זמן משוער:      ~{len(SIGN_CODES) * DELAY_BETWEEN / 60:.1f} דקות")
    print()
    print("מתחיל הורדה...")
    print()

    success = []
    failed = []
    cached = []

    for i, code in enumerate(SIGN_CODES, 1):
        ok, msg = download_one(code)
        status = "✓" if ok else "✗"
        progress = f"[{i:3d}/{len(SIGN_CODES)}]"
        print(f"  {progress} {status} {code:6s} - {msg}")

        if ok:
            if msg == 'cached':
                cached.append(code)
            else:
                success.append(code)
        else:
            failed.append((code, msg))

        # cached לא דורש round-trip, אז אין צורך להמתין אחריו.
        hit_network = ok and msg != 'cached'
        if hit_network and i < len(SIGN_CODES):
            time.sleep(DELAY_BETWEEN)

    # סיכום
    print()
    print("=" * 64)
    print(f"  הושלם!")
    print(f"  ✓ הורדו עכשיו:   {len(success)}")
    print(f"  ◯ היו כבר:        {len(cached)}")
    print(f"  ✗ נכשלו:          {len(failed)}")
    print("=" * 64)

    if failed:
        print()
        print(f"תמרורים שכשלו ({len(failed)}):")
        for code, msg in failed:
            print(f"  - {code}: {msg}")
        print()
        print("  💡 הרץ את הסקריפט שוב כדי לנסות שוב את הקבצים שכשלו.")
        print("     הסקריפט ידלג על קבצים שכבר הורדו בהצלחה.")

    print()
    print("עכשיו פתח את index.html בדפדפן (מומלץ דרך שרת מקומי):")
    print("  python3 -m http.server 8000")
    print("ואז גש לכתובת: http://localhost:8000")
    print()


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        print("\n\nהופסק על ידי המשתמש.")
        print("הקבצים שכבר הורדו נשמרו. הרץ שוב כדי להמשיך מהמקום שהפסקת.")
        sys.exit(1)
