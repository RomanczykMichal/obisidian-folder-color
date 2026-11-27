'use strict';

const { Plugin, Modal, Setting, PluginSettingTab, Notice } = require('obsidian');

const PRESETS = [
  { name: 'Red', value: '#e5484d' },
  { name: 'Orange', value: '#f76b15' },
  { name: 'Yellow', value: '#d4a000' },
  { name: 'Green', value: '#30a46c' },
  { name: 'Teal', value: '#12a594' },
  { name: 'Blue', value: '#0090ff' },
  { name: 'Purple', value: '#8e4ec6' },
  { name: 'Pink', value: '#d6409f' },
  { name: 'Brown', value: '#a18072' },
  { name: 'Gray', value: '#8b8d98' },
];

const DEFAULT_SETTINGS = {
  colors: {},        // path -> hex color
  style: 'text',     // 'text' | 'background' | 'both'
  inherit: true,     // items inside a colored folder take its color
  bgOpacity: 20,     // background tint strength in %
  seamless: true,    // join tinted rows into one continuous block
};

const HEX_RE = /^#[0-9a-fA-F]{3,8}$/;

function cssString(s) {
  return '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\a ') + '"';
}

function depth(path) {
  return path.split('/').length;
}

class NoteColorsPlugin extends Plugin {
  async onload() {
    await this.loadSettings();

    this.styleEl = document.createElement('style');
    this.styleEl.id = 'note-colors-dynamic';
    document.head.appendChild(this.styleEl);
    this.register(() => this.styleEl.remove());
    this.register(() => {
      document.body.style.removeProperty('--nc-base');
      document.body.style.removeProperty('--nc-step');
    });
    this.applyIndentVars();
    this.refresh();

    // Learn how far explorer rows stretch to the left at each depth, so a folder
    // block can stretch exactly as far (full-width, like the rows themselves).
    this.app.workspace.onLayoutReady(() => this.measureIndent());
    this.registerEvent(this.app.workspace.on('css-change', () => this.measureIndent()));
    this.registerEvent(this.app.workspace.on('layout-change', () => this.measureIndent()));

    // Right-click on a single file/folder
    this.registerEvent(this.app.workspace.on('file-menu', (menu, file) => {
      if (!file || !file.path || file.path === '/') return;
      this.measureIndent();
      this.addMenuItems(menu, [file]);
    }));

    // Right-click on a multi-selection
    this.registerEvent(this.app.workspace.on('files-menu', (menu, files) => {
      const list = (files || []).filter((f) => f && f.path && f.path !== '/');
      if (list.length) this.addMenuItems(menu, list);
    }));

    // Keep colors attached when items are renamed/moved inside Obsidian
    this.registerEvent(this.app.vault.on('rename', (file, oldPath) => {
      if (this.handleRename(file.path, oldPath)) this.saveSettings();
    }));

    this.registerEvent(this.app.vault.on('delete', (file) => {
      if (this.handleDelete(file.path)) this.saveSettings();
    }));

    this.addCommand({
      id: 'set-color-current-note',
      name: 'Set color for current note',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file) return false;
        if (!checking) new ColorModal(this, [file]).open();
        return true;
      },
    });

    this.addCommand({
      id: 'set-color-current-folder',
      name: 'Set color for folder of current note',
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        const parent = file && file.parent;
        if (!parent || !parent.path || parent.path === '/') return false;
        if (!checking) new ColorModal(this, [parent]).open();
        return true;
      },
    });

    this.addSettingTab(new NoteColorsSettingTab(this.app, this));
  }

  addMenuItems(menu, files) {
    menu.addItem((item) => {
      item
        .setTitle(files.length > 1 ? `Set color for ${files.length} items…` : 'Set color…')
        .setIcon('palette')
        .onClick(() => new ColorModal(this, files).open());
      if (item.setSection) item.setSection('action');
    });

    if (files.some((f) => this.settings.colors[f.path])) {
      menu.addItem((item) => {
        item
          .setTitle('Remove color')
          .setIcon('eraser')
          .onClick(() => this.setColor(files.map((f) => f.path), null));
        if (item.setSection) item.setSection('action');
      });
    }
  }

  async setColor(paths, color) {
    for (const p of paths) {
      if (color && HEX_RE.test(color)) this.settings.colors[p] = color;
      else delete this.settings.colors[p];
    }
    await this.saveSettings();
  }

  handleRename(newPath, oldPath) {
    const colors = this.settings.colors;
    let changed = false;
    for (const key of Object.keys(colors)) {
      if (key === oldPath || key.startsWith(oldPath + '/')) {
        const color = colors[key];
        delete colors[key];
        colors[newPath + key.slice(oldPath.length)] = color;
        changed = true;
      }
    }
    return changed;
  }

  handleDelete(path) {
    const colors = this.settings.colors;
    let changed = false;
    for (const key of Object.keys(colors)) {
      if (key === path || key.startsWith(path + '/')) {
        delete colors[key];
        changed = true;
      }
    }
    return changed;
  }

  buildCss() {
    const s = this.settings;
    const opacity = Math.max(5, Math.min(100, Number(s.bgOpacity) || 20));
    const entries = Object.entries(s.colors)
      .filter(([path, color]) => path && HEX_RE.test(color))
      // Shallow first, deeper later -> the closest (most specific) color wins
      .sort((a, b) => depth(a[0]) - depth(b[0]) || a[0].localeCompare(b[0]));

    const rules = [];
    for (const [path, color] of entries) {
      const exact = cssString(path);
      const prefix = cssString(path + '/');
      const selectors = [
        `.nav-folder-title[data-path=${exact}]`,
        `.nav-file-title[data-path=${exact}]`,
      ];
      if (s.inherit) {
        selectors.push(
          `.nav-folder-title[data-path^=${prefix}]`,
          `.nav-file-title[data-path^=${prefix}]`
        );
      }

      const own = selectors.slice(0, 2);
      const decl = [];
      if (s.style === 'text' || s.style === 'both') {
        decl.push(
          `--nav-item-color: ${color}`,
          `--nav-item-color-hover: ${color}`,
          `--nav-item-color-active: ${color}`,
          `--nav-collapse-icon-color: ${color}`,
          `--icon-color: ${color}`,
          `color: ${color}`
        );
      }
      if (decl.length) rules.push(`${selectors.join(',\n')} {\n  ${decl.join(';\n  ')};\n}`);

      if (s.style === 'background' || s.style === 'both') {
        if (s.seamless && s.inherit) {
          // One solid, rounded block per colored folder: the background sits on the
          // folder's container (title + all contents), so there are no seams between rows.
          // Opaque mix so nested colored folders don't blend with their parent.
          const tint = `color-mix(in srgb, ${color} ${opacity}%, var(--background-secondary))`;
          const off = `calc(var(--nc-base, 0px) + ${depth(path) - 1} * var(--nc-step, 17px))`;
          rules.push(
            `.nav-folder:has(> .nav-folder-title[data-path=${exact}]) {\n` +
            `  margin-inline-start: calc(-1 * ${off});\n` +
            `  padding-inline-start: ${off};\n` +
            `  background-color: ${tint};\n` +
            `  border-radius: var(--radius-m);\n}`
          );
          // An individually colored note
          rules.push(`.nav-file-title[data-path=${exact}] {\n  background-color: ${tint};\n}`);
        } else {
          const tint = `color-mix(in srgb, ${color} ${opacity}%, transparent)`;
          const bgSel = s.inherit ? selectors : own;
          rules.push(`${bgSel.join(',\n')} {\n  background-color: ${tint};\n}`);
        }
      }
    }
    return rules.join('\n\n');
  }

  measureIndent() {
    // Rows in the explorer get a negative left margin that grows with depth.
    // Read it from real rows: base = depth-1 offset, step = extra per level.
    const byDepth = {};
    const rows = document.querySelectorAll('.nav-files-container .tree-item-self[data-path]');
    for (const row of rows) {
      const p = row.getAttribute('data-path');
      if (!p || p === '/') continue;
      const d = depth(p);
      if (byDepth[d] !== undefined) continue;
      const cs = getComputedStyle(row);
      const m = parseFloat(cs.marginInlineStart || cs.marginLeft) || 0;
      byDepth[d] = -m;
    }
    const depths = Object.keys(byDepth).map(Number).sort((a, b) => a - b);
    if (!depths.length) return;

    const layout = Object.assign({}, this.settings.layout);
    if (byDepth[1] !== undefined) layout.base = byDepth[1];
    if (depths.length >= 2) {
      const d1 = depths[0];
      const d2 = depths[depths.length - 1];
      layout.step = (byDepth[d2] - byDepth[d1]) / (d2 - d1);
    } else if (layout.base !== undefined && depths[0] > 1) {
      layout.step = (byDepth[depths[0]] - layout.base) / (depths[0] - 1);
    }

    const old = this.settings.layout || {};
    if (layout.base !== old.base || layout.step !== old.step) {
      this.settings.layout = layout;
      this.applyIndentVars();
      this.saveData(this.settings);
    }
  }

  applyIndentVars() {
    const l = this.settings.layout || {};
    const body = document.body.style;
    if (Number.isFinite(l.base)) body.setProperty('--nc-base', `${l.base}px`);
    if (Number.isFinite(l.step)) body.setProperty('--nc-step', `${l.step}px`);
  }

  refresh() {
    if (this.styleEl) this.styleEl.textContent = this.buildCss();
  }

  async loadSettings() {
    const data = (await this.loadData()) || {};
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data);
    this.settings.colors = Object.assign({}, data.colors);
  }

  async saveSettings() {
    await this.saveData(this.settings);
    this.refresh();
  }
}

class ColorModal extends Modal {
  constructor(plugin, files) {
    super(plugin.app);
    this.plugin = plugin;
    this.files = files;
  }

  onOpen() {
    const { contentEl, titleEl } = this;
    const files = this.files;
    const current = files.length === 1 ? this.plugin.settings.colors[files[0].path] : null;
    let custom = current || '#0090ff';

    titleEl.setText(files.length === 1 ? `Color for "${files[0].name}"` : `Color for ${files.length} items`);
    contentEl.addClass('nc-modal');

    const grid = contentEl.createDiv({ cls: 'nc-swatches' });
    for (const preset of PRESETS) {
      const btn = grid.createEl('button', {
        cls: 'nc-swatch',
        attr: { 'aria-label': preset.name, title: preset.name },
      });
      btn.style.backgroundColor = preset.value;
      if (current && current.toLowerCase() === preset.value) btn.addClass('is-selected');
      btn.addEventListener('click', () => this.apply(preset.value));
    }

    new Setting(contentEl)
      .setName('Custom color')
      .addColorPicker((cp) => cp.setValue(custom).onChange((v) => { custom = v; }))
      .addButton((b) => b.setButtonText('Apply').setCta().onClick(() => this.apply(custom)));

    new Setting(contentEl)
      .addButton((b) => b.setButtonText('Remove color').setWarning().onClick(() => this.apply(null)));
  }

  async apply(color) {
    await this.plugin.setColor(this.files.map((f) => f.path), color);
    this.close();
  }

  onClose() {
    this.contentEl.empty();
  }
}

class NoteColorsSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    const plugin = this.plugin;
    containerEl.empty();

    new Setting(containerEl)
      .setName('Color style')
      .setDesc('How colors are shown in the file explorer.')
      .addDropdown((d) => d
        .addOption('text', 'Text color')
        .addOption('background', 'Background tint')
        .addOption('both', 'Text + background')
        .setValue(plugin.settings.style)
        .onChange(async (v) => { plugin.settings.style = v; await plugin.saveSettings(); }));

    new Setting(containerEl)
      .setName('Background strength')
      .setDesc('Tint strength for the background styles.')
      .addSlider((s) => s
        .setLimits(5, 60, 5)
        .setValue(plugin.settings.bgOpacity)
        .setDynamicTooltip()
        .onChange(async (v) => { plugin.settings.bgOpacity = v; await plugin.saveSettings(); }));

    new Setting(containerEl)
      .setName('Folder blocks')
      .setDesc('Show each colored folder and its contents as one solid block with rounded corners (needs "Color folder contents").')
      .addToggle((t) => t
        .setValue(plugin.settings.seamless)
        .onChange(async (v) => { plugin.settings.seamless = v; await plugin.saveSettings(); }));

    new Setting(containerEl)
      .setName('Color folder contents')
      .setDesc('Notes and subfolders inside a colored folder take its color (unless they have their own).')
      .addToggle((t) => t
        .setValue(plugin.settings.inherit)
        .onChange(async (v) => { plugin.settings.inherit = v; await plugin.saveSettings(); }));

    const entries = Object.entries(plugin.settings.colors).sort((a, b) => a[0].localeCompare(b[0]));
    new Setting(containerEl).setName(`Colored items (${entries.length})`).setHeading();

    if (!entries.length) {
      containerEl.createEl('p', {
        text: 'Nothing colored yet. Right-click a note or folder in the file explorer and choose "Set color…".',
        cls: 'setting-item-description',
      });
      return;
    }

    for (const [path, color] of entries) {
      new Setting(containerEl)
        .setName(path)
        .addColorPicker((cp) => cp.setValue(color).onChange(async (v) => {
          await plugin.setColor([path], v);
        }))
        .addExtraButton((b) => b
          .setIcon('trash')
          .setTooltip('Remove color')
          .onClick(async () => { await plugin.setColor([path], null); this.display(); }));
    }

    new Setting(containerEl)
      .addButton((b) => b
        .setButtonText('Clear all colors')
        .setWarning()
        .onClick(async () => {
          plugin.settings.colors = {};
          await plugin.saveSettings();
          new Notice('All colors cleared');
          this.display();
        }));
  }
}

module.exports = NoteColorsPlugin;
