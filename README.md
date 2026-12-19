# Frontier Intelligence OS

An evolving attempt to reduce the distance between human intention and useful computational outcomes. The project explores contextual intelligence, direct manipulation, evidence collection, and lightweight interfaces—primarily through Safari userscripts.

## Working interfaces

- **Pocket** — Notes and contextual Ask, with answers returned to the page. [Overview and implementation notes](docs/Product.Pocket.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Pocket.user.js)
- **GitHub Pocket** — repository exploration, source navigation, and revision-pinned context. [Overview and implementation notes](docs/Product.GitHub_Pocket.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/GitHub-Pocket.user.js)
- **YouTube Multiview** — multiple synchronized viewing and reading panes. [Overview and implementation notes](docs/Product.YouTube_Multiview.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/YouTube-Multiview.user.js)
- **FKEN Neural Coactivation** — activate relevant vocabulary, equations, questions, and resources while reading. [Overview and implementation notes](docs/Product.Neural_Coactivation.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Neural_Coactivation.user.js)

## Repository map

| Location | Purpose |
|---|---|
| Root userscripts | Installable userscripts; kept at stable URLs |
| `GitHub-Pocket/` | Modular source files and build for GitHub Pocket |
| `multiview/` | YouTube Multiview interface, evidence, and feature research |
| `research/` | Experiments, source investigations, datasets, and prototypes |
| `docs/` | Product documentation and cross-project direction |
| `vendor/` | Small vendored compatibility assets |
| `.github/workflows/` | Automated builds and repository workflows |

Research is grouped with dot-structured filenames where that keeps related material together without creating another directory level. Experimental projects with genuinely distinct internal structure retain their own shallow subdirectory.

## Product direction

The central objective is to make intelligence and computational capabilities available at the point of intention, without forcing constant application switching, context reconstruction, or mechanical interface work. The primary environment is Safari, especially on iPadOS. See [product direction and engineering](docs/Direction.md) and [the speed-of-thought thesis](Can_I_Operate_At_The_Speed_Of_Thought.md).

## Research entry points

- [GitHub implementation research](Research.GitHub.md)
- [Adaptive program projections](research/Adaptive.Program.Projections/)
- [Neural coactivation research](docs/Product.Neural_Coactivation.md)
- [Multiview feature matrix](multiview/Feature_Matrix.md)
- [Multiview research and evidence](multiview/Research.md)

## Development

GitHub Pocket is assembled from the ordered modules in `GitHub-Pocket/` using its build script. The published userscript remains at the repository root for a stable installation URL. Other userscripts are maintained as standalone installable artifacts.
