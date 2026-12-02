# TrueShift — Logo Pack v1.0

Wordmark: **trueshift.** in Sora ("true" SemiBold 600, "shift" ExtraBold 800), with an amber full stop. Every letter is converted to vector outlines, so you don't need the font installed.
App mark: **t.** (white "t" + amber square dot) on navy.

| Colour | Hex |
|---|---|
| Navy (primary) | #17365D |
| Safety Amber (dot) | #F5A524 |
| White | #FFFFFF |

## Folders
- `01-logo/` — wordmark in primary / white / black / mono-white (SVG + PNG at 512, 1024, 2048 px wide, transparent background), plus the app-icon mark.
- `02-android/res/` — copy into `android/app/src/main/res/` (merge):
  - `mipmap-*/ic_launcher.png`, `ic_launcher_round.png` (legacy icons)
  - `mipmap-*/ic_launcher_foreground.png`, `_background.png`, `_monochrome.png` + `mipmap-anydpi-v26/*.xml` (adaptive and Android 13 themed icon)
  - `drawable-*/ic_stat_trueshift.png` (white notification icon)
  - `values/ic_launcher_colors.xml` (navy background + splash colour)
- `02-android/master/` — 1024 px masters for flutter_launcher_icons.
- `03-play-store/` — 512×512 store icon, 1024×500 feature graphic.
- `04-splash/` — splash_logo.png (centre logo), splash_branding.png (tagline), android12/splash_icon_android12.png (960×960, fits the 640 px safe circle), and full-screen mockups.

## Flutter (pubspec.yaml)
```yaml
dev_dependencies:
  flutter_launcher_icons: ^0.14.0
  flutter_native_splash: ^2.4.0

flutter_launcher_icons:
  android: true
  ios: false
  image_path: "assets/brand/ic_launcher_1024.png"
  adaptive_icon_background: "#17365D"
  adaptive_icon_foreground: "assets/brand/ic_launcher_foreground_1024.png"
  adaptive_icon_monochrome: "assets/brand/ic_launcher_monochrome_1024.png"

flutter_native_splash:
  color: "#17365D"
  image: assets/brand/splash_logo.png
  branding: assets/brand/splash_branding.png
  android_12:
    color: "#17365D"
    image: assets/brand/splash_icon_android12.png
```
Then run:
```
dart run flutter_launcher_icons
dart run flutter_native_splash:create
```
Notification icon in code: `AndroidInitializationSettings('ic_stat_trueshift')`.

## Usage rules
- Keep clear space around the wordmark at least the height of the dot on every side.
- On light backgrounds use the primary version; on navy or photos use the white version.
- Don't recolour the dot, stretch the logo or add effects.
- Smallest sizes: wordmark 80 px wide, mark 16 px.
