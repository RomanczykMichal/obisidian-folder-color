**This project was co-created with AI**

# Note and Folder Colors

Color notes and folders in the file explorer from the right-click menu. Pick a preset or custom color, show it as text or a background tint, and let folders pass their color to everything inside.

<!-- Add a screenshot of the file explorer here, e.g. ![Screenshot](docs/screenshot.png) -->

## Features

- **Right-click to color**: choose **Set color…** on any note or folder in the file explorer. This also works on multiple selected items.
- **10 preset colors** and a **custom color picker**.
- **Three styles**: text color, background tint, or both.
- **Folder blocks**: a colored folder and its contents show as one solid block with rounded corners. Colored subfolders appear as their own block inside it.
- **Color inheritance**: notes and subfolders inside a colored folder take its color unless they have their own.
- **Colors follow your files**: renaming or moving a note or folder inside Obsidian keeps its color. Deleting it removes the color.
- **Commands** for the current note and its folder, so you can use hotkeys.
- Works with light and dark themes, on desktop and mobile.

## Usage

### Set a color

1. Right-click a note or folder in the file explorer.
2. Choose **Set color…**.
3. Click a preset, or pick a custom color and select **Apply**.

To remove a color, right-click the item and choose **Remove color**, or open **Set color…** and select **Remove color**.

### Commands

Open the command palette (`Ctrl/Cmd + P`):

| Command | What it does |
| --- | --- |
| Set color for current note | Opens the color picker for the note you're viewing. |
| Set color for folder of current note | Opens the color picker for that note's folder. |

You can assign hotkeys to both in **Settings → Hotkeys**.

## Settings

| Setting | Description | Default |
| --- | --- | --- |
| Color style | Text color, background tint, or both. | Text color |
| Background strength | How strong the background tint is. | 20% |
| Folder blocks | Show each colored folder and its contents as one solid, rounded block. Applies to the background styles. | On |
| Color folder contents | Notes and subfolders inside a colored folder take its color. | On |

The settings tab also lists every colored item. From there you can change or remove a color, or clear them all at once.

## Installation

### From Community plugins

1. Open **Settings → Community plugins**.
2. Select **Browse** and search for **Note and Folder Colors**.
3. Select **Install**, then **Enable**.

### Manually

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](../../releases/latest).
2. Copy them into `<your vault>/.obsidian/plugins/note-colors/`.
3. Reload Obsidian and enable **Note and Folder Colors** in **Settings → Community plugins**.

### With BRAT

1. Install the [BRAT](https://github.com/TfTHacker/obsidian42-brat) plugin.
2. Run **BRAT: Add a beta plugin for testing** and enter `<your-github-username>/note-colors`.
3. Enable **Note and Folder Colors** in **Settings → Community plugins**.

## Notes and limitations

- Colors are stored by file path in the plugin's `data.json` in your vault's plugin folder.
- If you rename or move files **outside** Obsidian, for example in your system file manager or with Git, Obsidian sees them as new files and their colors are lost.
- Heavily customized themes may style the file explorer differently. If something looks off, please [open an issue](../../issues) with your theme's name and a screenshot.

## Privacy

The plugin works entirely offline. It reads only file and folder paths, never the contents of your notes. It makes no network requests and collects no data.

## Contributing

Bug reports and feature requests are welcome in [Issues](../../issues). Pull requests are welcome too.

## License

[MIT](LICENSE)
