---

type: Project
title: okfit integration worlds
description: 'OKF projects in known states, each on its own branch, and the tool that compares okfit''s reports on them with recorded ones.'
status: draft
---

# okfit integration worlds

## Purpose

This repository holds okfit's integration worlds. Each world is a project at a fixed commit, the commands to run on it, and the reports a released okfit gave. A change in okfit's behavior shows up as a changed report. The projects on `world/<name>` branches are also there to try okfit on.

## Boundaries

It owns the projects on its `world/<name>` branches, the expected reports, which are on `main` in `worlds/`, and the tool that compares them. A world can also use a project in another repository. okfit's unit and e2e tests stay in the okfit monorepo.

## Non-goals

No okfit code, and no dependency on the packages okfit is built from: the tool must not share code with what it checks.
