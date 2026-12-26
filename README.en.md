# NeoHand Studio

**[Download for Windows and macOS](https://github.com/kirilherbakov2021-max/neohand-studio/releases/download/v0.1.0-preview.1/NeoHand-Studio-v0.1.0-preview.1.zip)** · [v0.1.0-preview.1](https://github.com/kirilherbakov2021-max/neohand-studio/releases/tag/v0.1.0-preview.1) · [MIT](LICENSE)

**Turn your own handwriting into single-line SVG pages for pen plotters.** Crop a letter, check its pen path, then compose a page from your handwriting samples.

[Русский](README.md) · [A4 practice sheets](forms.pdf) · [Letter connections](joins.pdf) · [Calibration](calibration.svg)

![Cropping a drawn letter, checking its centerline and saving a draft](docs/demo.gif)

*Screen capture using a synthetic drawing. [Still image](docs/preview.png).*

## Run locally

1. Download **NeoHand-Studio-v0.1.0-preview.1.zip** under **Releases**, or use **Code → Download ZIP** for source.
2. Extract the archive. Open **Start.cmd** on Windows or **Start.command** on macOS. You can also open **NeoHand.html** from the release or **index.html** from source directly in your browser.
3. Follow the walkthrough or select **Пропустить** to skip. Use **Обучение** to reopen it.

The UI is in Russian. No server, account, model download or network connection is required.

## Try a single letter

Write seven independent copies of a lowercase “a”. Drop a JPEG, PNG or WebP of the sheet into the window. Under **Образцы** (Samples), select a single letter and click **Вырезать знак** (Crop). Check the centerline, node positions and stroke order. Label the letter and confirm each genuine sample separately.

In **Письмо** (Writing), type `aa a`. Change the seed to compare arrangements. Select **Скачать SVG** to save the page. Only the characters in the text require seven confirmed samples each. Rotated or resized duplicates do not qualify. Review sample independence yourself.

- **Tracing** extracts the centerline of the ink. Stroke order and join permissions remain editable.
- **Composition** alternates approved glyphs, wraps words across pages and previews pen-up travel. A fixed seed reproduces the layout with the same library order and settings.
- **Output** uses paths in millimetres. Download one SVG per page or a ZIP of pages. Ruling stays in the preview by default.
- **Libraries** are local. Export each collection as JSON before moving files or clearing browser data. Importing JSON creates a separate collection. Horus v1 libraries are supported. TTF and OTF are not.

Keep JSON backups private. They contain actual cropped images. Please use synthetic examples in issues.

## Try a virtual pen run

Open **Плоттер → Открыть симулятор** or launch `simulator.html` directly. Play the calibration sheet, then drop in an exported NeoHand SVG. Scrub through the strokes and check pen-up travel, distances and page bounds. [Verification results](docs/verification.md) cover 208 software runs. Machine dynamics and firmware are outside the simulation.

![Local pen path simulation](docs/simulator.png)

## Hardware status

Preview targeting Windows and macOS, including Intel Macs with Ventura 13. Real Mac and Horus Neo hardware verification is pending. The app never sends commands to a machine. G-code export stays locked until a device profile is completed and confirmed. Verify your controller documentation before use. The [calibration sheet](calibration.svg) includes a 20 × 20 mm square.

Built with HTML, CSS and JavaScript. [Tracing](vision.js) · [Sample registry](registry.js) · [Layout and export](core.js) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE).
