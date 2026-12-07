# Demo and local MySQL test checklist

Problem statement: AeroMaintain lets users manage and investigate aircraft
maintenance records through a web interface instead of typing SQL manually.

Run these checks in a local test copy of the database when possible. Do not delete
an actual source report for a demonstration. Use a unique A4-DEMO reference.

1. SEARCH HISTORY (complex SELECT)
   - Select CESSNA and enter serial 208B5824, then Search reports.
   - The original dataset contains report 141A202501210001.
   - Click Open to inspect the discrepancy and linked components.
   - Add a date or description filter and demonstrate how results change.
   - Explain that the query joins aircraft and reports on Make AND SerialNo.
2. ADD REPORT (INSERT)
   - Use a unique reference, e.g. A4-DEMO-001, make CESSNA, serial 208B5824,
     JASC 3414, date 2025-12-01, discrepancy "Assignment 4 demonstration".
   - Save and show the automatically reloaded stored record below the form.
   - Search that reference or reload the page and search it to prove persistence.
   - Try the same reference again: a duplicate message should appear.
   - Try an empty required field: submission should be blocked.
3. EDIT REPORT (UPDATE)
   - Load that demo reference in Edit report.
   - Change discrepancy to "Assignment 4 demonstration — updated" and save.
   - Show the reloaded result and verify it again in Search history.
   - The report reference and aircraft stay fixed.
4. STATISTICS (complex SELECT)
   - Choose the year 2025; group by operator, then by JASC code.
   - Apply an aircraft make filter and show the changed counts.
   - Explain JOIN + GROUP BY + COUNT and the distinct aircraft count.
   - Try a reversed date range: expect a clear validation error.
5. DELETE REPORT (DELETE)
   - Preview the demo reference and review its contents.
   - Enter an incorrect confirmation first: deletion should be rejected.
   - Enter the exact reference and delete.
   - Show the "no longer in the database" verification, then search the reference
     and show zero results. Aircraft and component catalogue remain intact.

Final preparation:
- Test no-match searches, unknown report lookups, pagination and a server restart.
- Leave at least one clearly labeled demo report if desired to show persistent
  application-created data; only delete the report used in the deletion demo.
- Export the final database after testing; never just rename the A3 baseline.
- Record actual outcomes, errors and fixes for the reflection slide.
- Present all five options with input, action and result visible.
- Each team member should trace a browser click to its API route and SQL.

Suggested slide outline:
1. AeroMaintain: problem, objectives, team.
2. Five functions and the two complex query features (optional support slide).
3. Developer reflection: actual AI tools, 3–5 actual prompts, testing experience
   and a real debugging example. Complete this from your actual work.
