# FAIR-DOscope

![License](https://img.shields.io/github/license/kit-data-manager/fairdoscope.svg)

<img src="/images/logo.png" alt="FAIR-DOscope" width="200"/>

FAIR-DOscope is an easy-to-use, generic FAIR Digital Object viewer and browser accepting PIDs of FAIR DOs and 
presenting the associated PID record in a graphical and user-friendly way. It offers a tabular view of the 
contents of a PID record and a graphical representation of related FAIR DOs. 

### :white_check_mark: Features

* Type-driven rendering of PID record elements
* Search history functionality including suggestion mode for PID input
* Two different ways of rendering PID records (plain or interactive) 
* Extensible by additional types
* On-the-fly creation of FAIR DO graph

### :star: Planned Features

* Rendering of additional information in FAIR DO graph, e.g., record preview
* Optional integration of FDO search index as backend service for PID input

### :grey_exclamation: Limitations

* Currently, only FAIR DOs following the RDA Recommendations ([Weigel et al.](https://doi.org/10.15497/rda00031)) are properly detected. This requires, that the first key of the PID Record has the value [21.T11148/076759916209e5d62bd5](https://dtr-test.pidconsortium.eu/#objects/21.T11148/076759916209e5d62bd5).
* Currently, only PIDs resolvable via [https://handle.net/](https://handle.net/) are supported
* Data Type resolution is based on the Data Type Registry testing instance hosted at GWDG (see [https://dtr-test.pidconsortium.eu/](https://dtr-test.pidconsortium.eu/))

## How to start

```bash
npm install
npm run dev        # development server on http://localhost:3000
npm test           # unit tests (vitest)
npm run typecheck  # tsc --noEmit
npm run lint
npm run build      # static export to ./out
```

The app is a static export. All PID resolution happens in the browser, so `out/` can be hosted anywhere. 
To serve it from a sub-path such as GitHub Pages, set the base path at build time:

```bash
NEXT_PUBLIC_BASE_PATH=/fairdoscope npm run build
```

To try the build locally, run `npx serve out`.

`next dev` can leave the page blank in some automated browsers. If that happens, test against the static build.

## Usage 

<img src="/images/screenshot.png" alt="FAIR-DOscope"/>

Using FAIR-DOscope is relatively straightforward. On the upper left you'll find an input field for typing in PIDs of FAIR DOs.
After clicking the magnifying glass, the PID is resolved, its PID record is presented in the table on the lower left and the 
PID graph of (directly) referenced FDOs is drawn to the right. 

You may now click a single nodes in the PID graph to navigate to related FDOs. If new relationships are detected, the graph will
be extended dynamically. Alternatively, opening FDO links (marked with a pointer icon) in the table will have the same effect. 
Other external links, e.g., links to data types, data, or other digital assets present as URL, are opened in a new browser tab.

Last, but not least, For the PID record table you can switch between two modes:

* Plain Record: Presents the PID record as received from the PID resolving service, which can be used for fast preview.
* Interactive Record: Tries to render table cells according to the detected data type in the PID record.


## License

The KIT Data Manager is licensed under the Apache License, Version 2.0.
