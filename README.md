# TripleShorts

**Three Shorts. One Experience.**

TripleShorts is a lightweight, static web app for playing three YouTube Shorts side by side.

## Features

- Three vertical YouTube players in one view
- Accepts Shorts URLs, standard `watch?v=` URLs, and `youtu.be` links
- One-click play and pause for all loaded videos
- Individual play/pause, volume, mute, and looping
- Remembers the three URLs and player preferences in the current browser
- Responsive layout for desktop, tablets, and landscape phones
- No build step, package manager, account, or application server

## Use

1. Open the [TripleShorts website](https://akito5928.github.io/TripleShorts/).
2. Paste one YouTube URL into each of the three fields.
3. Press **読み込む** for each video, or press **3本まとめて再生** to load and request playback for all entered URLs.
4. Use the individual controls under each player to adjust playback and audio.

The **サンプル** button loads the three sample Shorts configured in the app.

## Supported URL forms

- `https://www.youtube.com/shorts/VIDEO_ID`
- `https://www.youtube.com/watch?v=VIDEO_ID`
- `https://youtu.be/VIDEO_ID`
- YouTube embed and live URL forms containing a valid video ID

A standard watch URL is accepted and its video ID is passed to the embedded player. You do not need to manually rewrite it as a Shorts URL.

## Important YouTube limitations

TripleShorts uses the official YouTube IFrame Player API. It does not download, proxy, modify, or remove advertising from videos.

- Some videos cannot be embedded because of the uploader's settings, age restrictions, or YouTube policies.
- Browser autoplay policies may block playback. Press the play control after the players are loaded if needed.
- Playback requests are issued together, but exact frame/audio synchronization is not guaranteed.
- Each video loops independently. Looping restarts the video after the player reports that playback has ended.
- Volume and mute controls apply independently to each player.

## Privacy

The three URLs and player preferences are stored in your browser's `localStorage`. They are not sent to a TripleShorts backend. YouTube receives normal requests required to load and play embedded videos.

## Development

This is a static site: edit the HTML, CSS, and JavaScript files directly. No npm install or local server is required. Open `index.html` in a browser for basic layout inspection; YouTube's embedded player requires an internet connection and may behave differently when opened from a local file.

## Deployment

GitHub Pages is configured to publish the repository root from the `main` branch. The site is available at:

https://akito5928.github.io/TripleShorts/

## License

MIT. See [LICENSE](LICENSE).
