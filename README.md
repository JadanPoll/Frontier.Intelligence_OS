# Frontier Intelligence OS

An evolving attempt to reduce the distance between human intention and useful computational outcomes. The project explores contextual intelligence, direct manipulation, evidence collection, and lightweight interfaces—primarily through Safari userscripts.

## Working interfaces

- **Pocket** — Notes and contextual Ask, with answers returned to the page. [Overview and implementation notes](docs/Product.Pocket.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Pocket.user.js)
- **GitHub Pocket** — repository exploration, source navigation, and revision-pinned context. [Overview and implementation notes](docs/Product.GitHub_Pocket.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.GitHub_Pocket.user.js)
- **Patent Pocket** — patent search projections, source-linked drawings, citation exploration, notes and comparison. [Overview and implementation notes](docs/Product.Patent_Pocket.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Patent_Pocket.user.js)
- **YouTube Multiview** — multiple synchronized viewing and reading panes. [Overview and implementation notes](docs/Product.YouTube_Multiview.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.YouTube_Multiview.user.js)
- **FKEN Neural Coactivation** — activate relevant vocabulary, equations, questions, and resources while reading. [Overview and implementation notes](docs/Product.Neural_Coactivation.md) · [Install](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Neural_Coactivation.user.js)


## In use

<table>
  <tr>
    <td width="50%">
      <strong>GitHub Pocket</strong><br>
      <a href="Image.GithubView_2.jpeg"><img src="Image.GithubView_2.jpeg" alt="GitHub Pocket exploring a repository with semantic source regions and structured code context" width="100%"></a>
      <sub>Navigate large repositories through semantic regions, symbol context, and structured source views.</sub>
    </td>
    <td width="50%">
      <strong>Neural Coactivation</strong><br>
      <a href="Image.NeuralView.png"><img src="Image.NeuralView.png" alt="Neural Coactivation sidebar showing contextual glossary collections and related concepts" width="100%"></a>
      <sub>Bring relevant vocabulary, equations, questions, and nearby concepts into the reading context.</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <strong>YouTube Multiview</strong><br>
      <a href="Image.Youtube_Multiview_2.jpeg"><img src="Image.Youtube_Multiview_2.jpeg" alt="YouTube Multiview arranging multiple videos and synchronized transcript panes around a central reading workspace" width="100%"></a>
      <sub>Arrange multiple videos and transcript panes into a shared viewing and comparison workspace.</sub>
    </td>
  </tr>
</table>

## Repository map

| Location | Purpose |
|---|---|
| `Userscript.*.user.js` | Installable userscripts, named by type then product |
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

GitHub Pocket is assembled from the ordered modules in `GitHub-Pocket/` using its build script. The published artifact is `Userscript.GitHub_Pocket.user.js`; the `Userscript.*.user.js` prefix distinguishes installable scripts from other JavaScript files. Other userscripts are maintained as standalone installable artifacts.
