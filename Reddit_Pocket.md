# Reddit Pocket

[Install the userscript](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Reddit_Pocket.user.js)

Reddit Pocket keeps Reddit's native navigation, voting, saving, and comment controls. Tap **◈ Reddit** to adjust the compact layout, side panels, promoted content, folded feed media, reading width, and local filters. Turn Pocket off to restore the page. Defaults also hide the desktop navigation sidebar, suggested posts marked by Reddit, award buttons, app prompts and header extras. Each group can be restored in settings. The extra cleanup applies to reading pages. **Alt+Shift+J/K** moves between posts or top-level comments.

## Research

| Project | Useful idea | Decision |
| --- | --- | --- |
| [Shreddit](https://github.com/the1truedan/shreddit) | Compact rows, media modes, reduced indentation | Adopt reversible density and media folding. |
| [Reddit Enhancer](https://github.com/joelacus/RedditEnhancer) | Separate filters for communities and keywords | Keep filters editable and limited to feeds. |
| [Reddit JSON Reader](https://github.com/leoric/reddit-json-reader) | Full replacement interface | Preserve native actions to retain voting and comment functionality. |
| [Reddit Compact userscript](https://github.com/chupakraw/reddit_compact_userscript) | Redirect to old mobile interface | Keep the current interface and URL. |

The supplied modern Reddit page exposed `shreddit-post`, `shreddit-comment`, `shreddit-comments-page-ad`, `shreddit-sidebar-ad`, and `#right-rail-experience-root`. The script uses these elements and watches for dynamically added posts. Reddit can change its markup. Suggested posts are hidden when Reddit exposes a recognized attribute. App prompts and other extras are hidden where matching elements are present. Media folding depends on exposed media slots. Live Safari behavior has not been verified.
