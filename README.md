# Pediatric lab reader

Reads a child's lab report from a screenshot, photo or PDF, checks each result against the range for that age and sex, explains it, and gives a problem-based assessment.

- **Private:** reports are read on your own device. Nothing is uploaded or saved.
- **Careful:** pictures are read twice. Any disagreement is flagged, and each value is shown beside the line it came from.
- **Consistent:** high, low and the assessment come from fixed rules, not AI.
- **Offline:** works without a connection after the first use.

## Getting updates

The page checks for a new version whenever it opens and offers it when one is ready. For an email with each new version, choose **Watch**, then **Custom**, then **Releases** on this page. Changes are listed in [CHANGELOG.md](CHANGELOG.md).

## Sources and limits

Reference limits are from The Harriet Lane Handbook, 23rd edition. The page shows the page number for each one and lists the corrections made to misprinted tables. The handbook itself is not included here, and this project is not connected with its authors or publisher. Explanations and assessments are original summaries that combine the handbook with general pediatric practice.

This is a support for health professionals and students. It is not a medical device, it does not diagnose, and it knows nothing about the history or examination. Check every value against the original report, and prefer the reporting lab's own pediatric range.

## Files

- `index.html`, `sw.js`, `version.json`: the app
- `src/`: source. `tests.json` holds the ranges, `info.js` the explanations, `engine.js` the rules and text reader, `assess.js` the assessments
- `vendor/`: pdf.js, Tesseract.js and its English data (Apache 2.0), and the Red Hat fonts (SIL Open Font License)

Run the checks from `src/` with `node scenarios.js` and `node reader-tests.js`.
