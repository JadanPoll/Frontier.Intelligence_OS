# Reddit Pocket

[Install the userscript](https://raw.githubusercontent.com/JadanPoll/Frontier.Intelligence_OS/main/Userscript.Reddit_Pocket.user.js)

## Reading

The default Database view turns feed posts into compact rows with title, community, author, score, comment count and age. Tap a heading to sort, filter loaded posts, expand text inline, or save a local bookmark. Open a title for the thread. Threads retain Reddit's comments and show a compact post header and text. **Native post** reveals Reddit's original post, including media and voting controls.

**Original** restores Reddit's layout. Use **⋯** on the database toolbar or **◈ Reddit** in Original view to change settings and return to Database. Settings control sidebars, extras, suggested posts, and hidden communities and title keywords. Bookmarks are stored locally. **Alt+Shift+J/K** moves between table rows.

## Loading

**Load more** requests the next page through Reddit's JSON endpoint. Reddit may reject or rate-limit these requests. Original view retains native pagination. The table uses the modern `shreddit-post` markup; unrecognized posts remain visible in the original layout. Live Safari behavior remains unverified.

## Design references

The compact database and Original toggle follow Patent Pocket and the Devpost userscript. The supplied Reddit HTML exposed post titles, permalinks, scores, comment counts and timestamps on `shreddit-post` elements. Suggested and promoted posts are identified when Reddit exposes matching attributes.
