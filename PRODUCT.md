# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
A print-farm operator (and an instructor reviewing the demo) at a desk, under bright light. They hold a 3D model file (STL, OBJ or 3MF) and need to know in seconds whether it can print on a 256 mm printer, and which slicer settings to use.

## Product Purpose
Print Master measures an uploaded model in code, lets an AI team (Reader, Settings, Print Master) judge it and choose settings, saves one settings row, and replies in 3 to 5 lines. Success: the operator drops a file and gets a trustworthy answer plus a saved row without reading a manual.

## Positioning
Every number comes from code that measured the file; the AI only judges and explains. A neighbouring chatbot could not truthfully say that.

## Operating Context
Course project (MPD 442, Assignment 5) deployed on Vercel. Agents run as Claude Managed Agents; rows are saved in Supabase. Runs take about 15 to 20 seconds and stream progress.

## Capabilities and Constraints
Accepts STL, OBJ, 3MF up to 4 MB. Streams events: progress, message, done, error. Table shows recent saved rows (order id, file, material, color, size, layer height, infill, walls, supports, risk, reader verdict). No sample data. No accounts. Session id kept in localStorage.

## Brand Commitments
Name: Print Master. The client's brief: it should look like Apple, Google and Microsoft collaborated on one product.

## Evidence on Hand
No testimonials or benchmarks; none to be invented. Real runs exist for a cube and an overhanging slab (docs/compare-n8n.md).

## Product Principles
1. Numbers come from code; say so by showing them.
2. One job per screen: drop, watch, read, review.
3. Never show the AI as a chat toy; it is a job runner with a log.
4. Empty states teach the next action.
