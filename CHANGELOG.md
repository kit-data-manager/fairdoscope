# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- `fairdoscope-next`: Next.js rewrite with light/dark mode, responsive layout, static export, and pid-component integration
- Extensible type detection (detectors), value renderers, and PID resolvers
- Unit tests for the detection, graph, badge, and history logic
- `fairdoscope-next`: renderers for dates, durations, locales, SPDX licenses, and JSON (pid-component tree viewer)
- `fairdoscope-next`: date parsing for compact, day-first, RFC 2822, zone-abbreviation and epoch formats
- `fairdoscope-next`: graph focuses on the current FDO (1 hop by default) with a dimmed history trail, labels, hover highlighting, relation filters, fit, reset and fullscreen
- `fairdoscope-next`: FDO profiles are shown by name instead of PID
- `fairdoscope-next`: Badge, PID Component, and Messages cards are collapsed by default

### Fixed
- airdoscope-next: clicking a graph node no longer reshuffles the graph. Nodes keep their place, new neighbours are placed once next to their parent, and the view only moves when something would be out of sight
- airdoscope-next: graph labels show the relation and the profile name (e.g. hasMetadata: HelmholtzKIP for Annotation) instead of the PID
- airdoscope-next: JSON stored in a string (e.g. schemaLocation) is rendered as JSON for every type
- Badge links now use the `pid` query parameter in the rewrite

## [0.0.1] - tba

### Added
- First public version

### Changed
- none

### Removed
- none

### Deprecated
- none

### Fixed
- none

### Security
- none
