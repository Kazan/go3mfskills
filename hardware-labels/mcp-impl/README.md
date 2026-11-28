# Hardware icons MCP server

A local, read-only [MCP](https://modelcontextprotocol.io) server that lets AI
agents find and retrieve the hardware icons in this folder by criteria such
as type, head, drive, thread size or length, and list the size and length
combinations available by size or by type. It runs over stdio, usually in a
locally built Docker image.

**Scope:** the server provides icons and raw catalog data only. Clients
decide the label text for each size, and how labels look and are laid out.

## Quick start

Build the image from the repository root:

```sh
docker build -f hardware-labels/mcp-impl/Dockerfile -t hardware-icons-mcp hardware-labels
```

Then add it to your MCP client. This repository's root `.mcp.json` (read by
VS Code and other MCP clients) already registers it:

```json
{
  "mcpServers": {
    "hardware-icons": {
      "type": "stdio",
      "command": "docker",
      "args": [
        "run", "-i", "--rm",
        "--network", "none",
        "--read-only",
        "--cap-drop", "ALL",
        "hardware-icons-mcp"
      ]
    }
  }
}
```

Use `-i` and **never `-t`**. A TTY corrupts the JSON-RPC stream.

Rebuild the image after changing `hardware.json` or regenerating the icons;
the data is baked into the image so every agent sees the same version.

## Goals and non-goals

**Goals**

- Search the hardware catalog by text and structured filters.
- Return the exact flattened SVG for a matching hardware type.
- List the available combinations by size (for example all `M5` hardware, or
  all 5 mm wood screws) and by type (for example the sizes and lengths of a
  countersunk screw compared with a pan-head screw).
- Run locally as a container with no network access and a read-only file
  system.

**Non-goals**

- Running `generate.mjs` or `flatten_icons.py`, or writing any files.
- Producing label text (such as `M3 x 10`), label designs, layouts or
  sheets. That belongs to the client.
- Resizing or converting icons, or doing CAD work.
- Claiming that hardware is in stock. Listed lengths are organizer
  suggestions, not inventory.
- Separate profile and head/drive glyphs. Only the combined, flattened icons
  are served.
- HTTP hosting, authentication, or remote deployment (see
  [Later options](#later-options)).

## What the data means

The source of truth is [`hardware.json`](../hardware.json), described in the
[hardware labels README](../README.md), including the search fields
`category`, `head`, `drive` and `aliases`.

- There are 18 hardware types. Each has one generated, flattened SVG at
  `icons/<id>.svg`: one black path with real holes, 10 mm tall, with a
  physical width and a `viewBox`.
- Screws and bolts combine a profile view and a head/drive view into one icon.
  Threaded inserts have two views; nuts and washers have one.
- **Icons identify hardware types, not dimensions.** An M3 and an M8
  socket-head cap screw use the same SVG. Sizes and lengths only decide
  which catalog entries match.
- Machine threads (`M5`, sizing `thread-length` or `thread`) and wood-screw
  diameters (`5`, sizing `diameter-length`) are separate size systems. The
  server reports them as `size_system` `metric_thread` or `wood_diameter`.

The server reads the icons as they are and never regenerates them.

## MCP interface

Three tools and one resource template. All tools are annotated read-only,
idempotent and closed-world.

| Tool | Answers |
|---|---|
| `search_icons` | "Which hardware type is this?" |
| `get_icon` | "Give me the icon for this type." |
| `list_combinations` | "What sizes and lengths exist for this size or type?" |

Mistakes the agent can fix, such as an unknown size or conflicting filters,
come back as tool results with `isError: true` and a message that lists the
valid values.

### Tool: `search_icons`

Finds hardware types that match the request.

**Inputs** (all optional, at least one required):

| Input | Meaning |
|---|---|
| `query` | Free text matched against IDs, names, aliases, head, drive and notes |
| `category` | `screw`, `bolt`, `insert`, `nut` or `washer` |
| `head` | `socket`, `button`, `low_profile`, `countersunk`, `pan`, `hex` or `round` |
| `drive` | `hex_socket`, `phillips`, `pozidriv`, `external_hex` or `none` |
| `thread` | Machine thread, for example `M3` (case-insensitive) |
| `diameter_mm` | Wood-screw nominal diameter |
| `length_mm` | A suggested catalog length |

**Output:**

```json
{
  "matches": [
    {
      "id": "socket_head_cap_screw",
      "name": "Socket-head cap screw",
      "note": "Hex socket; length below head",
      "category": "screw",
      "head": "socket",
      "drive": "hex_socket",
      "size_system": "metric_thread",
      "icon_uri": "hardware-icons://icons/socket_head_cap_screw.svg",
      "sizes": ["M2.5", "M3", "…"],
      "match_reasons": ["alias matches allen", "name matches socket, head, cap, screw"]
    }
  ],
  "ignored_terms": ["m3", "x", "10"]
}
```

Search results don't include SVG content. When nothing matches, `matches` is
empty and `explanation` says why, naming any words that appear nowhere in
the catalog.

**Rules:**

- Text is lowercased, split on punctuation, and plural `s` is dropped, so
  "Socket-head screws" matches "socket head screw".
- **Every** query word must match the same type, so "lock washer" finds the
  split and serrated washers but not the nyloc (lock) nut. Words such as
  "the", "for" and "with" are ignored.
- Sizes typed into the text ("M3 x 10") are ignored when they match nothing
  in the catalog, and reported in `ignored_terms`; use `thread`,
  `diameter_mm` and `length_mm` instead.
- Head and drive values have everyday synonyms: `allen` and `inbus` for a hex
  socket drive, `cross` and `ph` for Phillips, `pz` and `pozi` for Pozidriv,
  `csk` and `flat` for countersunk heads, `dome` for round heads, and `wafer`
  or `thin` for low-profile heads.
- Ranking: an exact ID, name or alias phrase first, then by how many words
  matched important fields (name 3, alias, category, head and drive 2, note
  1). Ties keep catalog order.
- Structured filters are strict. `thread` never matches wood screws and
  `diameter_mm` never matches machine hardware. `length_mm` must exist for the
  given size (or any size when none is given), so it drops nuts and washers.
- Filter combinations that can't apply are errors rather than ignored:
  `thread` with `diameter_mm`, or a nut or washer with `head`, `drive`,
  `diameter_mm` or `length_mm`. So are sizes not in the catalog.
- No fuzzy guessing: "Torx screw" returns no match rather than the closest
  icon.

### Tool: `get_icon`

Returns one hardware type by its exact `id`; unknown IDs fail input
validation with the list of valid IDs.

**Output:** the type summary (as in `search_icons`, without sizes) plus
`mime_type` (`image/svg+xml`), `width_mm`, `height_mm`, `view_box` and the
**original SVG text**, unchanged, in `svg`. The content also carries the SVG
as an embedded resource, so agents don't depend on their client supporting
resource reads.

### Tool: `list_combinations`

Lists the size and length combinations in the catalog, either for one size
across all types or for one or more types across all sizes. It returns raw
sizes and lengths; turning them into label text is up to the client.

**Inputs** (exactly one is required):

| Input | Meaning |
|---|---|
| `thread` | Machine thread, for example `M5`. Lists every type that has it. |
| `diameter_mm` | Wood-screw diameter, for example `5`. Lists every wood-screw type that has it. |
| `ids` | One or more hardware IDs, for example `["countersunk_screw", "pan_head_screw"]`. Lists every size of each type. |

**Output** (`thread: "M5"`, shortened):

```json
{
  "query": { "thread": "M5" },
  "types": [
    {
      "id": "countersunk_screw",
      "name": "Countersunk screw",
      "note": "Hex socket; length includes head",
      "category": "screw",
      "head": "countersunk",
      "drive": "hex_socket",
      "size_system": "metric_thread",
      "icon_uri": "hardware-icons://icons/countersunk_screw.svg",
      "sizing": "thread-length",
      "sizes": [{ "size": "M5", "lengths_mm": [8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50] }]
    },
    {
      "id": "hex_nut",
      "…": "…",
      "sizing": "thread",
      "sizes": [{ "size": "M5", "lengths_mm": null }]
    }
  ],
  "related": [
    { "diameter_mm": 5, "note": "5 mm wood screws use a separate size system; ask with diameter_mm: 5." }
  ],
  "notice": "Lengths are suggested organizer sizes, not a confirmed inventory."
}
```

The same shape is used for every input. With `ids`, `sizes` lists every size
of each type.

**Rules:**

- Types keep catalog order; sizes and lengths are in ascending order.
  Duplicate IDs are listed once.
- Sizes and lengths are data only, with no formatted label text.
  `lengths_mm` is `null` for types sized by thread alone.
- Each type includes its `note`, because it says how length is measured
  (below the head, or including it).
- Threads and wood diameters stay separate. When the other system has the
  same nominal size, `related` says how to ask for it.
- A size or ID that doesn't exist is an error listing the valid values.
- No SVG content. Use `get_icon` for that.

### Resource template

```text
hardware-icons://icons/{id}.svg
```

Serves the same bytes as `get_icon`, for clients that use resources.
Listing resources returns all 18 icons, and the `id` variable supports
completion.

## Runtime rules

- stdio transport only. stdout carries MCP messages only; logs go to stderr.
- The data is found relative to the server, not the caller's working
  directory. `HARDWARE_LABELS_DIR` overrides it.
- At startup the server validates `hardware.json` with the shared
  [`catalog.mjs`](../catalog.mjs) and reads every referenced icon, checking it
  has a size in mm and a `viewBox` and is flattened (no white shapes). If
  anything is wrong it prints every problem to stderr and exits with code 1.
- Only icons listed in the catalog are served; stale files in `icons/` are
  ignored. Requests take hardware IDs, never paths or URLs.
- The server shuts down cleanly when stdin closes or on `SIGINT`/`SIGTERM`.

## Implementation

Node.js with TypeScript and the official MCP TypeScript SDK.

| Option | Official SDK (latest stable on 2026-11-25) | Trade-off |
|---|---|---|
| **Node/TypeScript** (chosen) | [`@modelcontextprotocol/server` v2.4.0](https://github.com/modelcontextprotocol/typescript-sdk/releases/tag/v2.4.0) | Same language as `generate.mjs`, so catalog validation is shared |
| Go | [`github.com/modelcontextprotocol/go-sdk` v1.8.0](https://github.com/modelcontextprotocol/go-sdk/releases/tag/v1.8.0) | Single binary, but needs a second copy of the catalog validation |

`@modelcontextprotocol/sdk` is the older v1 package line; this server uses
the v2 `@modelcontextprotocol/server` package. Versions are pinned exactly.

There is no build step. Node 24+ runs the TypeScript directly by stripping
types, so the code uses `.ts` import extensions and erasable syntax only
(no enums or parameter properties). `tsc` only type-checks.

| Path | What it is |
|---|---|
| [`src/catalog.ts`](./src/catalog.ts) | Loads and validates `hardware.json` and the icons |
| [`src/query.ts`](./src/query.ts) | Search, combinations and icon lookup as pure functions |
| [`src/server.ts`](./src/server.ts) | MCP tools and resource template over a loaded catalog |
| [`src/main.ts`](./src/main.ts) | stdio entry point |
| [`test/`](./test) | Unit, stdio integration and Docker smoke tests |
| [`Dockerfile`](./Dockerfile) | Image definition; the build context is `hardware-labels/` |
| [`Dockerfile.dockerignore`](./Dockerfile.dockerignore) | Allowlist for the build context (Docker reads it because it sits next to the Dockerfile) |

## Development

Run these from this folder. You need Node 24 or later.

```sh
npm install
npm start               # run the server over stdio
npm run typecheck       # tsc, no output files
npm test                # unit and stdio integration tests
npm run docker:build    # build the hardware-icons-mcp image
npm run test:docker     # run the built image through an MCP client
```

To run the server without Docker, point the client at
`node /absolute/path/to/hardware-labels/mcp-impl/src/main.ts`.

### Docker image

- Two stages on `node:26-slim`: the first installs production dependencies
  with `npm ci --omit=dev`; the second copies them with `hardware.json`,
  `catalog.mjs`, `icons/` and `src/`.
- The image mirrors the repository layout under `/app/hardware-labels`,
  because the server imports `../../catalog.mjs`.
- Runs as the non-root `node` user. Building on Apple Silicon gives a native
  arm64 image.

To use the current files without rebuilding, mount the folder read-only and
point the server at it (the image's own `catalog.mjs` still does the
validation):

```sh
docker run -i --rm --network none --read-only --cap-drop ALL \
  -v "$PWD/hardware-labels:/data:ro" -e HARDWARE_LABELS_DIR=/data \
  hardware-icons-mcp
```

| Concern | Effect | Mitigation |
|---|---|---|
| Stale data | Changes to `hardware.json` or the icons don't appear until the image is rebuilt | Rebuild after regenerating, or use the read-only mount during development |
| Startup time | A container starts for each session, usually in under a second | Acceptable for stdio |
| Docker dependency | Docker must be running for the server to start | Run `src/main.ts` with Node directly |

## Acceptance checks

These are covered by the tests.

| Request | Result |
|---|---|
| "M3 x 10 Allen socket-head cap screw" | Socket-head cap screw; `m3`, `x` and `10` reported as ignored |
| "Phillips countersunk wood screw", `diameter_mm: 4`, `length_mm: 30` | PH countersunk wood screw only |
| "Coach bolt", `thread: "M6"`, `length_mm: 40` | Carriage bolt |
| "Lock washer", `thread: "M4"` | Split and serrated lock washers, not the nyloc nut |
| "Torx screw" | No match, with an explanation naming "torx" |
| `list_combinations` with `thread: "M5"` | Every M5 type, including carriage bolts; no wood screws; a `related` hint for diameter 5 |
| `list_combinations` with `diameter_mm: 5` | Both wood-screw types with their 5 mm lengths only |
| `list_combinations` with `thread: "M2.5"` | No carriage bolt, because it starts at M5 |
| `list_combinations` with `ids` | Every size of each type, in numeric order |
| `list_combinations` with `thread: "M12"` | Error listing the valid threads |

The tests also check that served SVGs are byte-for-byte identical to the
files, that the server works from any working directory, that a missing
catalog exits with code 1 and nothing on stdout, that broken or unflattened
icons are all reported at once, and that the Docker image serves icons
through `docker run -i`.

## Later options

- **Streamable HTTP** in a long-running container, only if a shared or
  remote server is needed. That would also need authentication.
- **Publishing the image** to a registry with multi-platform builds.
- **Separate glyphs** (profile and head/drive) if CAD workflows need them.
  Only the combined icons are flattened today.
