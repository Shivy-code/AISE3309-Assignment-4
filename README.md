# AeroMaintain — Assignment 4

A local web interface for the final Assignment 3 MySQL database. Five user
functions: search maintenance history, add a report, edit a report, delete a
report, and calculate statistics. No account/login system or public deployment
is required for this local demonstration. The server binds to 127.0.0.1.

## Start on Windows

1. Install Node.js with npm if not already installed. This project requires
   Node.js 20 or newer. Keep MySQL running as used for Assignment 3.
2. Extract this ZIP completely. Open the AeroMaintain_A4 folder in VS Code.
3. In its terminal, run:

   ```powershell
   npm ci
   Copy-Item .env.example .env
   ```

4. Open `.env` in VS Code. Enter your own local MySQL username and password.
   Keep DB_NAME=aerospace_maintainer if that is your existing database.
   If the password contains #, spaces, or other special characters, wrap its
   complete value in double quotes. Never share or submit `.env`.
5. If your final Assignment 3 database is already present, use it directly.
   DO NOT re-import the supplied baseline dump over your existing work.
   If setting up a fresh database instead, see the restore instructions below.
6. Run:

   ```powershell
   npm start
   ```

7. Leave the terminal running. Open http://localhost:3000 in your browser.
   The page should say "MySQL connected". Press Ctrl+C in the terminal to stop.
8. Follow docs/DEMO_AND_TESTING.md to verify all five functions against MySQL.

## Fresh database only

DUMP/aerospace_maintainer_A3_BASELINE.sql is the original final Assignment 3
export, copied unchanged. It is NOT a new post-testing Assignment 4 dump.
The dump contains DROP TABLE/VIEW statements. Import only into a new empty
schema when preserving an existing database.

In Workbench, create a new schema, for example:

```sql
CREATE DATABASE aerospace_maintainer_a4
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

Use Server > Data Import > Import from Self-Contained File, select the baseline
SQL, choose that new schema, and start import. Set DB_NAME to the chosen schema
in `.env`. Alternatively, select it with USE and run the SQL dump in Workbench.
The application uses the lowercase table names in this export, which also
work with the team's Windows case-insensitive table configuration.

## Implementation

- public/index.html: five tabs and forms.
- public/app.js: browser fetch requests, rendering and result verification.
- public/style.css: responsive desktop/mobile layout.
- server.js: reads .env, creates a MySQL pool and starts the local server.
- app.js: HTTP routes, parameterized SQL and error responses.
- validation.js: required fields, lengths, real dates and date-range checks.
- test/app.test.js: automated API/validation tests with a stub database.

All writes are individual atomic SQL statements using InnoDB/autocommit.
The database enforces foreign keys and unique report references. Existing
reports' aircraft/reference cannot be changed through the edit form, preserving
their component associations. New reports do not automatically link components.
Deleting a report cascades only to its report_component rows.

Search performs a JOIN on BOTH aircraft key columns (Make and SerialNo).
Statistics performs a JOIN, GROUP BY, COUNT(*) and a distinct aircraft count.
These are the two required complex queries. Search includes multiple filters
and keyword matching, beyond simply listing records to validate an insert.
Statistics counts reports, not failures or risk rates. Operator grouping uses
the recorded aircraft operator, not a reconstructed ownership history.
Synthetic prediction records are retained in the baseline but not used by the UI.

## Checks and limitations

`npm test` runs ten automated checks with a stub database. They do not establish
live MySQL connectivity or real MySQL query execution. JavaScript syntax has
also been checked. Consult docs/TEST_STATUS.md for browser test status.
Run the manual checklist on your computer before presenting. Multi-user editing
uses last-write-wins; this is a local course demo, not an audited production
maintenance system. The app does not add triggers or change your A3 schema.

## Troubleshooting

- Connection unavailable: check MySQL service, DB_HOST, DB_PORT, DB_USER,
  DB_PASSWORD and DB_NAME. Restart the server after changing .env.
- ER_NO_SUCH_TABLE: verify the correct populated database was selected.
- Duplicate reference: use a different reference or edit the existing report.
- EADDRINUSE: stop another local server or set PORT=3001 and visit that port.
- No statistics: try 2025-01-01 through 2025-12-31 for the A3 source dataset.
- Do not run the old A3 CREATE TABLE or demo INSERT scripts to start this app.

## Submission

After testing, export the connected database through Workbench > Server > Data
Export (structure AND data, including both existing views) to a new file such as
DUMP/aerospace_maintainer_A4_FINAL.sql. Replace the baseline in the submission
archive with that final dump to avoid confusing the two versions.

Submit source, package.json, package-lock.json, .env.example, and final dump.
Do not submit `.env` or `node_modules`. Include documentation if useful.
The provided archive is a development package until you have verified the live
MySQL workflows and supplied the required post-testing dump.
