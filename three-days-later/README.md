# Three Days Later: Sound Reason audio visualizer

Audio-reactive visualizer for *Three Days Later*, in Sound Reason branding.

| Output | Size | Length |
|---|---|---|
| `renders/three-days-later_16x9.mp4` | 1920x1080, 30 fps | full song, 4:34 |
| `renders/three-days-later_9x16_short.mp4` | 1080x1920, 30 fps | 30 s (final chorus, 220.78 s to 250.78 s) with a "full song on the channel" end card |

## What moves with the music

- **Wings:** a mirrored radial spectrum (low frequencies at the top) drawn as cream, gold, orange and vermilion bands. Outer bands hold the shape from a few frames back, so peaks leave a colored trail.
- **SR disc:** scales with the bass and splits into red and gold ghosts on kick hits.
- **Crown:** floats above the disc and lifts on the bass.
- **Camera:** punch-in on the bass, small shake on kicks.
- **Sunburst rays:** the dashed rays from the logo rotate slowly and brighten with the bass.
- **Dust:** cream and gold motes stream outward and surge on hits.

The background is a code-drawn walled-city silhouette, mirrored, against an ember horizon. No lyrics are shown, so nothing depends on lyric timing.

## Rebuild

Media is not committed. Put the song at `audio/three-days-later.mp3`, then:

```bash
python3 tools/prep_logo.py assets/logo/sound-reason-logo.webp assets/logo
python3 tools/analyze_audio.py audio/three-days-later.mp3 data/features.npz
python3 tools/render_all.py
```

Needs Python 3 with numpy and Pillow, plus ffmpeg. `tools/render.py --still out.png --from N` renders a single frame for checking a look.

Each frame is a pure function of its index and the precomputed features, so `render_all.py` renders four frame ranges in parallel and joins them losslessly.

## Credits

- Font: Bebas Neue (SIL Open Font License, `assets/fonts/OFL-BebasNeue.txt`).
- Layout inspired by the radial-spectrum style of channel visualizers. No third-party branding is used.
- Built with help from ideas in [herk-edit-kit](https://github.com/nateherkai/herk-edit-kit) (MIT).
