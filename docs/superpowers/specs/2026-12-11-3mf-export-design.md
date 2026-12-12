# 3MF export: design (short)

Date: 2026-12-11. Status: waiting for Azad's approval.

## Intent
After a job is saved, the operator can download one 3MF that holds the model and the settings Print Master chose. Which slicer opens it is the operator's choice, so the file must open anywhere and must not be built for one slicer.

## Goals
- A "Download 3MF" button on the Traveler once step 40 is stamped OK.
- The 3MF opens in any slicer that reads 3MF (core spec only).
- The settings travel inside the file in two places: the 3MF's own metadata, and a readable `Metadata/Print settings.txt`.

## Non-goals
- No slicer-specific settings files (Bambu/Orca/Prusa configs). Settings are not applied automatically; the operator copies them from the sheet. (Approach A, chosen by Azad.)
- No export for older rows. The uploaded model is not stored, and storing uploads is a bigger change.
- No change to the AI flow, and no AI cost for an export.

## Anti-goals
- A file that a slicer cannot open.
- Settings in the file that differ from the saved row.

## Approaches
- **A. Portable file: model + metadata + readable settings sheet.** Opens everywhere, settings copied by hand. Low risk. **Chosen.**
- B. A plus Bambu/Orca and PrusaSlicer settings files so settings load on their own. Risk of a slicer refusing a partial config, and it favours some slicers. Not chosen.

## Design (my calls, open to correction)
- **Where it is built: on the server.** The mesh parsers in `lib/mesh` take a Node `Buffer`, so the browser cannot reuse them. New route `POST /api/export` takes `file` and `orderId`, re-parses the model with the existing parsers, reads the row for `orderId` from Supabase (the database is the source of truth for the settings), and answers with the 3MF as a download. Same 4 MB limit and file-type checks as `/api/chat`. 404 when the order does not exist, 400 for a bad file, a JSON error for anything else.
- **Writer:** `lib/export/build3mf.ts`, pure and unit-tested, using `fflate.zipSync`. Parts: `[Content_Types].xml`, `_rels/.rels`, `3D/3dmodel.model` (one object, vertices de-duplicated, `unit="millimeter"`, core metadata Title, Application, CreationDate, Description) and `Metadata/Print settings.txt`. A multi-body or multi-object input becomes one object (positions kept, since the parsers return world coordinates).
- **The settings sheet** lists, as saved: order id, file, material, color, size, layer height, infill, walls, temperatures (nozzle/bed), speed, supports, orientation, risk, Reader verdict and notes, plus a line saying Print Master does not slice.
- **File name:** `<original name without extension>-<order id>.3mf`, sanitized.
- **Front end:** the button sends the file still held in the page plus the order id, then saves the response. A failure shows a short message under the button.
- **Tests first:** writer (valid zip, all parts present, re-parses with our own `parse3mf` to the same size, XML-escaped metadata), route (404 unknown order, 400 bad file, 200 with `content-disposition` attachment), then the button. Then a live export on Production, re-opened with `parse3mf`.

## Left to the builder
Exact wording of the sheet, button placement within the Traveler head.
