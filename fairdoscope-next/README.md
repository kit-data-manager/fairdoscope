# FAIR-DOscope (Next.js)

A modern rewrite of FAIR-DOscope. It resolves a PID, shows its record as a table, and draws a graph of related FAIR Digital Objects (FDOs).

It has everything the original `index.html` app has, plus light/dark mode, a responsive layout, and an extensible type detection and rendering system.

## Run, test, build

```bash
npm install
npm run dev        # development server on http://localhost:3000
npm test           # unit tests (vitest)
npm run typecheck  # tsc --noEmit
npm run lint
npm run build      # static export to ./out
```

The app is a static export. All PID resolution happens in the browser, so `out/` can be hosted anywhere. To serve it from a sub-path such as GitHub Pages, set the base path at build time:

```bash
NEXT_PUBLIC_BASE_PATH=/fairdoscope npm run build
```

To try the build locally, run `npx serve out`.

`next dev` can leave the page blank in some automated browsers. If that happens, test against the static build.

## Features

- PID input with `?pid=` deep links and a history in localStorage (`fdoHistory`) used for autocomplete.
- Record table in two modes: *Plain* (raw record) and *Interactive* (values rendered by detected type).
- FDO detection through the profile key `21.T11148/076759916209e5d62bd5`.
- d3 arc graph. Nodes are coloured by profile and links by relation type. Zoom, drag, and click to load an FDO.
- shields.io badge with HTML and Markdown copy.
- Message log with remove all, remove info, and remove errors.
- Rich preview using the [pid-component](https://github.com/kit-data-manager/pid-component) web component.
- Typed PID Maker resolver: PIDs starting with `sandboxed` are loaded from `http://localhost:8090/api/v1/pit/pid/<pid>`.

## Architecture

```
src/
  app/            Next.js entry (layout, page, theme)
  components/     UI: explorer, search bar, record table, graph, badge, messages
  hooks/          use-explorer (loading flow and state), use-messages
  renderers/      React components that display a value (the renderer registry)
  lib/
    resolvers/    PID -> normalized record (handle, tpm)
    typing/       type knowledge, detectors, type registry lookup
    graph.ts      graph building, an explicit data step (not a render side effect)
```

Loading a PID works like this:

1. A resolver turns the PID into a normalized record.
2. `classifyRecord` marks it as an FDO (has a profile), a data type (`0.TYPE/DOIPService`), or a plain record.
3. For each value, `detect()` chooses a renderer.
4. `discoverChildren` finds referenced handles that are FDOs and adds them to the graph.

## Extending

### Add a known type or profile

Edit `src/lib/typing/known-types.ts`.

```ts
"21.T11148/xxxx": t("myAttribute", "tag", "url"),   // name, icon key, renderer key
```

Profiles get a name and a colour in `knownProfiles`. Icons are the keys of `ICONS` in `src/components/icons.ts`.

### Add a renderer

Write a component in `src/renderers/index.tsx`, then add it to `valueRenderers` under a new key. Point to that key from a known type or a detector.

### Add a detector

A detector looks at a value and its type context. It either proposes a renderer or abstains. Detectors run in ascending priority and the first proposal wins.

```ts
import { registerDetector } from "@/lib/typing/detect";

registerDetector({
  id: "chemical-formula",
  priority: 35,
  detect: (value) => (typeof value === "string" && /^([A-Z][a-z]?\d*)+$/.test(value) ? { renderer: "text", hint: "chem" } : undefined),
});
```

Built-in detectors, in priority order:

| Priority | Id | Decides by |
| --- | --- | --- |
| 5 | `known-profile` | value is a profile PID in `knownProfiles`, shown by name |
| 10 | `known-type` | `knownTypes` table |
| 20 | `structured-value` | non-string values become JSON |
| 25 | `json-string` | string holds a JSON object or array |
| 30 | `type-registry` | name of the type in the data type registry (e.g. license, locale, language), only if the value fits |
| 35 | `date` | string matches a format of `src/lib/typing/dates.ts` (see below) |
| 40 | `pid-component` | the offline `quickCheck()` heuristics of pid-component (ORCID, DOI, ROR, dates, durations, ...) |
| – | fallback | plain text |

In Interactive mode, hovering a value shows which detector decided.

### Built-in renderers

| Key | Shows |
| --- | --- |
| `text`, `url`, `email`, `handle` | plain text, links, and handles that load into the record view |
| `date` | dates and date-times in many formats (see below), formatted by pid-component |
| `duration` | ISO 8601 duration with the pid-component duration calculator |
| `locale` | language and region with flag (pid-component locale visualization) |
| `profile` | FDO profile by name; the PID is in the tooltip and the link opens the registry |
| `license` | SPDX identifier or URL as pid-component license card, other URLs as links |
| `json` | small objects inline, larger ones in the pid-component JSON tree viewer |
| `pid-component` | rich preview for identifiers such as ORCID, DOI and ROR |

### Date formats

`parseDate()` in `src/lib/typing/dates.ts` normalises dates to ISO 8601 before they reach pid-component. It accepts ISO 8601 (also with a space instead of `T`), compact forms (`20220605 19:48:04 UTC`, `20220605T194804Z`), day-first numeric dates (`05.06.2022`, `5/6/2022`), English month names (`Sun, 05 Jun 2022 19:48:04 GMT`), zones as `Z`, `UTC`, `+0200` or unambiguous abbreviations (`CET`, `PST`), and Unix epoch seconds or milliseconds. Ambiguous zones such as `IST` and `CST` are rejected. Digit-only values (`20220605`, epoch timestamps) count as dates only if the type is known to be a date, otherwise IDs would be shown as dates. Values without a time zone are shown in the local time of the viewer. The original value is kept in the tooltip.

## Interface

The graph shows the current FDO and its neighbours within 1 hop by default (switch to 2 hops or all). Clicking a node opens it and moves the focus. The graph does not move when you click: nodes keep their positions, new neighbours appear next to their parent, and the view is only adjusted when something would end up out of sight (use Fit to see everything). Nodes are labelled with the relation and the profile name, e.g. `hasMetadata: HelmholtzKIP for Annotation`. FDOs you opened earlier stay visible, dimmed, when they are outside of the focus. Hovering a node highlights its neighbours, the legend entries for relations toggle those links, and the toolbar has Fit, Reset (forget the trail, keep the current FDO and its neighbours) and fullscreen.

The FDO Badge, PID Component and Messages cards are collapsed by default and open on demand. The Messages header shows the message count and the number of errors.

### Add a resolver

Implement the `Resolver` interface in `src/lib/resolvers/index.ts` (`matches` and `resolve`) and add it to the `resolvers` list. The first resolver that matches wins. The handle resolver is the default.

## Notes

- pid-component is used through its npm package (`@kit-data-manager/react-pid-component`), not the sibling checkout. The package is newer than the sources in `../pid-component`.
- Data type information comes from the registry linked in the `10320/loc` value of a type's handle record. The old README's `dtr-test.pidconsortium.eu` host is gone. Current registries are `dtr-test.pidconsortium.net` and `typeregistry.lab.pidconsortium.net`.

## License

Apache-2.0
