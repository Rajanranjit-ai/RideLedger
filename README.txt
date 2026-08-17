RideLedger V1 - Uber + DiDi Bookkeeping PWA

WHAT WORKS
- Import Uber PDF
- Import DiDi PDF
- Import Bank PDF
- Client-side PDF text extraction using PDF.js from a CDN
- DiDi monthly summary field detection
- Uber annual summary field detection for review/reconciliation
- Manual review before any imported numbers are saved
- Camera receipt capture on iPhone/Android
- Receipt photo + vendor/category/amount/GST
- Expense transaction created from saved receipt
- IndexedDB local storage
- Monthly Uber / DiDi / expense / net dashboard
- Quarterly G1 / 1A / 1B estimate from confirmed transaction fields
- Duplicate statement detection
- CSV export
- JSON backup
- Home Screen install via GitHub Pages

IMPORTANT LIMITATIONS
- Bank PDFs vary widely. The app extracts text but requires manual review.
- Some PDFs may be scanned images and cannot be read automatically by this V1.
- Receipt photo OCR is not automatic in V1; the photo is captured and the user confirms the fields.
- Uber annual summaries are for year-end reconciliation and should not be blindly used as a quarterly BAS record.
- GST classifications are intentionally review-based rather than guessed.

GITHUB
1. Create a new public repository, e.g. rideledger.
2. Upload all files from this folder to the repository root.
3. Commit.
4. Settings > Pages > Deploy from a branch > main > /(root).
5. Open the live site in Safari > Share > Add to Home Screen.


MASTER V2 UBER WEEKLY STATEMENT FIX
- Supports the supplied Uber Weekly Statement format.
- Detects statement period, Your earnings, Fare, Service Fee, Tips, Refunds & Expenses, Payouts and balances.
- Uber Gross dashboard uses Fare + Tips when available.
- Uber Service Fee and Refunds/Expenses are saved separately as business expenses after review.
- GST stays review-based because the weekly statement does not show every BAS GST figure needed.

MASTER V3
- This Week / This Month / Quarter / Financial Year / All Time
- Real Take-Home and Driver Score
- Uber vs DiDi best platform
- Smart GST/cost insight
- Full PDF Report
- Accountant Pack PDF
- G1 / 1A / 1B / Estimated GST Payable
