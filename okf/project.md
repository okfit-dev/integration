---
type: Project
title: okfit integration worlds
description: 'End-to-end worlds that pin okfit''s behavior: bundle sets on their own branches, each with the report okfit must produce.'
status: draft
---

# okfit integration worlds

## Purpose

This repository holds okfit's integration worlds. Each world is a branch with a bundle set and the report okfit is expected to produce on it, so a change in okfit's behavior shows up as a changed report.

## Boundaries

It owns the worlds and their expected reports. okfit's unit and e2e tests stay in the okfit monorepo.

## Non-goals

No okfit code. No worlds yet: `main` documents the layout, and the per-world check comes with the first world.
