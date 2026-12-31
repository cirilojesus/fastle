<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://fastle-ui.web.app/brand/png/logo-dk.png">
    <img src="https://fastle-ui.web.app/brand/png/logo.png" alt="Fastle" width="300">
  </picture>
</p>

54 web components for React, Vue, Angular, Svelte or HTML. And the same pieces with just CSS classes.

**[Documentation](https://fastle-ui.web.app/docs/)** · **[Components](https://fastle-ui.web.app/docs/components/)** · **[Gallery](https://fastle-ui.web.app/gallery/)** · **[Español](https://fastle-ui.web.app/es/)**

- **One look in any framework**, with types, events and `v-model` or `bind:value`.
- **You only load what you use.** A button is 11 KB compressed; the whole library, 182 KB.
- **Light and dark theme**, and your own colors with one line.
- **More than 2,500 icons** by name, without importing them.
- **English and Spanish**, plus any language you add.
- **It doesn't change your page:** your styles always win over Fastle's.

## Installation

```bash
npm install fastle-ui
```

Import the variables once, where your app starts:

```js
import 'fastle-ui/variables.css';
```

In Angular, add `fastle-ui/variables.css` to the `styles` in `angular.json`. In Next.js, set `transpilePackages: ['fastle-ui']` in the config.

## Usage

### React

```jsx
import { useState } from 'react';
import { Button, Input } from 'fastle-ui/react';

export default function Profile() {
  const [name, setName] = useState('');
  return (
    <>
      <Input label="Name" value={name} onInput={(e) => setName(e.target.value)} />
      <Button icon="check" disabled={!name}>Save</Button>
    </>
  );
}
```

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { Button, Input } from 'fastle-ui/vue';

const name = ref('');
</script>

<template>
  <Input label="Name" v-model="name" />
  <Button icon="check" :disabled="!name">Save</Button>
</template>
```

### Angular

```ts
import { Component, signal } from '@angular/core';
import { Button, Input } from 'fastle-ui/angular';

@Component({
  selector: 'app-profile',
  imports: [Button, Input],
  template: `
    <fs-input label="Name" [value]="name()" (input)="onType($event)"></fs-input>
    <fs-button icon="check" [disabled]="!name()">Save</fs-button>
  `,
})
export class Profile {
  protected readonly name = signal('');

  onType(event: Event) {
    this.name.set((event.target as HTMLInputElement).value);
  }
}
```

### Svelte

```svelte
<script>
  import { Button, Input } from 'fastle-ui/svelte';

  let name = $state('');
</script>

<Input label="Name" bind:value={name} />
<Button icon="check" disabled={!name}>Save</Button>
```

### HTML

```js
import 'fastle-ui/button'; // one by one
import 'fastle-ui/input';
```

```html
<fs-input label="Name"></fs-input>
<fs-button icon="check">Save</fs-button>
```

With `import 'fastle-ui/auto'`, each component is downloaded when it appears on the page. With `import 'fastle-ui'`, you have them all.

### With just CSS classes

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/fastle-ui/dist/fastle.css">

<button class="btn btn-danger">Delete</button>
```

To open modals, menus or tabs, add the script too. It's optional:

```html
<script src="https://cdn.jsdelivr.net/npm/fastle-ui/dist/fastle.js" defer></script>
```

## Components

| | |
|---|---|
| **Buttons** | Button, HoldButton, SlideButton |
| **Forms** | Input, Checkbox, Switch, RadioGroup, Select, SearchInput, Slider, DatePicker, Label, Form, FileUpload, ColorPicker |
| **Feedback and loading** | Alert, Toast, Spinner, Progress, Skeleton, Badge |
| **Overlays** | Modal, Menu, Tooltip |
| **Layout and motion** | Card, Collapse, Accordion, Carousel, Breadcrumbs, ReadMore, Stagger, Tabs |
| **Data** | Table, Filter, AsyncList, Chart, Tree |
| **Content and media** | Icon, RichTextEditor, ImageViewer, ImageEditor, PDFViewer, Avatar |

PDFViewer uses the browser's viewer. For zoom and search, [add pdf.js](https://fastle-ui.web.app/docs/components/pdf-viewer/).

## Theme, language and icons

```js
import { setColors, setIconDefaults, setLang, setTheme } from 'fastle-ui';

setTheme('dark');                        // light, dark or system
setColors({ primary: '#0F766E' });       // works out its shades
setLang('en');                           // a language you have loaded with initTranslate
setIconDefaults({ variant: 'duotone' }); // the style of every icon
```

More in the [theme](https://fastle-ui.web.app/docs/theme/), [CSS variables](https://fastle-ui.web.app/docs/variables/) and [languages](https://fastle-ui.web.app/docs/languages/) guides. The icons come from [youricons](https://www.npmjs.com/package/youricons).

## Supported versions

React 18, Vue 3.3, Angular 19 and Svelte 5.7, or later.

## Development

```bash
npm install
npm run generate      # builds dist from src
npm run web           # the website, at http://localhost:5181
npm test              # the tests
npm run test:browser  # the ones that need Chrome
npm run test:rules    # the comment rules (needs Java 17)
```

| Folder | What's inside |
|---|---|
| `src` | The components, and in `src/classes` the script for the classes |
| `src/frameworks` | The base for React, Vue, Angular and Svelte |
| `scripts` | What builds `dist` |
| `tests` | The tests |
| `website` | The website and the documentation |

## More from the same author

- **[easynat](https://easynat.web.app)**: React Native components for iOS, Android and web.
- **[youricons](https://youricons-3af51.web.app)**: 2,515 free icons in 11 styles, for web and apps.

## License

[MIT](LICENSE)
