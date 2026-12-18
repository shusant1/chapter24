PROJECT 30 — MINERAL KINETIC BLUR

WHAT'S NEW
- Calendar uses animated, cursor-responsive mineral blur in teal, sage,
  stone, steel blue and restrained warm amber.
- Existing compact calendar layout, click reactions and browser storage keys
  are retained.
- Unnecessary intro and decorative copy are removed.
- Motion switches have been removed from both pages; animations are enabled
  by default, unless your device requests reduced motion for accessibility.
- Analytics retains the Warm Kinetic Blur design and cumulative calculations.

CALENDAR
- A date cycles: Unmarked -> Good -> Missed -> Unmarked.
- Use arrows to change months; 'This month' returns to the current month.
- Calendar and Analytics use the same localStorage date records.
- No backend or account is required.

ANALYTICS
- The cumulative graph starts in December 2026 and continues to the
  selected month, without resetting each month.
- Good / missed statistics are based on marked calendar days. Unmarked
  days never count as failures.

DATA SAFETY
- To preserve existing saved entries, use the same website origin
  (domain + protocol + port) and the same browser/profile.
- Opening HTML directly from file:// may isolate localStorage on some
  browsers. A simple local server is recommended.
- Browser storage is not a backup. Clearing site data can erase entries.

RUN LOCALLY
1. Extract the ZIP.
2. In the Timeline folder, run: python -m http.server 8000
3. Open http://localhost:8000/index.html

External Google Font (Space Grotesk) loads when online; no additional
frameworks or CDN dependencies are required.


New: each fresh browser/tab session randomizes a coordinated color theme for Calendar and Analytics while keeping the same theme as you move between pages.


CHAPTER (THIRD PAGE, ADDED)
- chapter.html is the new manga-editorial quote page.
- For the full 200-entry library follow CHAPTER-SETUP.txt.
- Existing Calendar / Analytics scripts and theme logic are preserved.
