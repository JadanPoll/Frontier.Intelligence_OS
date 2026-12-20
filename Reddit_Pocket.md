# Reddit Pocket

[Install Reddit Pocket](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Reddit_Pocket.user.js)

## Reading

The feed is a compact table. Select a thumbnail or disclosure arrow to preview text, images, galleries and available video. Gallery arrows move between images. Titles open the thread. Sort by column, filter loaded posts, or use the star for local bookmarks.

Threads show a compact post and comment list with superscript counts. The minus beside a comment collapses its replies. The original-post and comment-control icons restore Reddit's native interactions. The **Reddit 0.3.1** pill switches between Database and Original; the adjacent left and right icons independently toggle their sidebars. There is no settings dialog.

## Data and limits

Media is read from Reddit's page markup where available. Opening a missing preview and opening a thread can request Reddit's same-origin JSON endpoint. Reddit may block or rate-limit it. If thread data is unavailable, native comments remain visible. Load more also uses Reddit JSON; switch to Original for native pagination. Live Safari behavior has not been verified.

## Design

The table and reversible original view follow Patent Pocket and Devpost. Compact rows prioritize titles and media, with metadata and controls kept small. Existing local bookmarks and filter preferences are retained.
