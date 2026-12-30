<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://fastle-ui.web.app/brand/png/logo-dk.png">
    <img src="https://fastle-ui.web.app/brand/png/logo.png" alt="Fastle" width="300">
  </picture>
</p>

54 componentes web para React, Vue, Angular, Svelte o HTML. Y las mismas piezas solo con clases CSS.

**[Documentación](https://fastle-ui.web.app/docs/)** · **[Componentes](https://fastle-ui.web.app/docs/componentes/)** · **[Galería](https://fastle-ui.web.app/galeria/)**

- **Un solo aspecto en cualquier framework**, con tipos, eventos y `v-model` o `bind:value`.
- **Solo cargas lo que usas.** Un botón son 11 KB comprimidos; la librería entera, 182 KB.
- **Tema claro y oscuro**, y tus colores con una línea.
- **Más de 2.500 iconos** por su nombre, sin importarlos.
- **Español e inglés**, y los idiomas que añadas.
- **No cambia tu página:** tus estilos siempre ganan a los de Fastle.

## Instalación

```bash
npm install fastle-ui
```

Importa las variables una vez, al empezar tu aplicación:

```js
import 'fastle-ui/variables.css';
```

En Angular, añade `fastle-ui/variables.css` a los `styles` de `angular.json`. En Next.js, pon `transpilePackages: ['fastle-ui']` en la configuración.

## Uso

### React

```jsx
import { useState } from 'react';
import { Button, Input } from 'fastle-ui/react';

export default function Perfil() {
  const [nombre, setNombre] = useState('');
  return (
    <>
      <Input label="Nombre" value={nombre} onInput={(e) => setNombre(e.target.value)} />
      <Button icon="check" disabled={!nombre}>Guardar</Button>
    </>
  );
}
```

### Vue

```vue
<script setup>
import { ref } from 'vue';
import { Button, Input } from 'fastle-ui/vue';

const nombre = ref('');
</script>

<template>
  <Input label="Nombre" v-model="nombre" />
  <Button icon="check" :disabled="!nombre">Guardar</Button>
</template>
```

### Angular

```ts
import { Component, signal } from '@angular/core';
import { Button, Input } from 'fastle-ui/angular';

@Component({
  selector: 'app-perfil',
  imports: [Button, Input],
  template: `
    <fs-input label="Nombre" [value]="nombre()" (input)="escribir($event)"></fs-input>
    <fs-button icon="check" [disabled]="!nombre()">Guardar</fs-button>
  `,
})
export class Perfil {
  protected readonly nombre = signal('');

  escribir(event: Event) {
    this.nombre.set((event.target as HTMLInputElement).value);
  }
}
```

### Svelte

```svelte
<script>
  import { Button, Input } from 'fastle-ui/svelte';

  let nombre = $state('');
</script>

<Input label="Nombre" bind:value={nombre} />
<Button icon="check" disabled={!nombre}>Guardar</Button>
```

### HTML

```js
import 'fastle-ui/button'; // uno a uno
import 'fastle-ui/input';
```

```html
<fs-input label="Nombre"></fs-input>
<fs-button icon="check">Guardar</fs-button>
```

Con `import 'fastle-ui/auto'`, cada componente se descarga cuando aparece en la página. Con `import 'fastle-ui'`, los tienes todos.

### Solo con clases CSS

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/fastle-ui/dist/fastle.css">

<button class="btn btn-danger">Borrar</button>
```

Para abrir ventanas, menús o pestañas, añade también el script. Es opcional:

```html
<script src="https://cdn.jsdelivr.net/npm/fastle-ui/dist/fastle.js" defer></script>
```

## Componentes

| | |
|---|---|
| **Botones** | Button, HoldButton, SlideButton |
| **Formularios** | Input, Checkbox, Switch, RadioGroup, Select, SearchInput, Slider, DatePicker, Label, Form, FileUpload, ColorPicker |
| **Avisos y carga** | Alert, Toast, Spinner, Progress, Skeleton, Badge |
| **Capas** | Modal, Menu, Tooltip |
| **Disposición** | Card, Collapse, Accordion, Carousel, Breadcrumbs, ReadMore, Stagger, Tabs |
| **Datos** | Table, Filter, AsyncList, Chart, Tree |
| **Multimedia** | Icon, RichTextEditor, ImageViewer, ImageEditor, PDFViewer, Avatar |

PDFViewer usa el visor del navegador. Para tener zoom y búsqueda, [añade pdf.js](https://fastle-ui.web.app/docs/componentes/pdf-viewer/).

## Tema, idioma e iconos

```js
import { setColors, setIconDefaults, setLang, setTheme } from 'fastle-ui';

setTheme('dark');                        // light, dark o system
setColors({ primary: '#0F766E' });       // calcula sus tonos
setLang('en');                           // un idioma que hayas cargado con initTranslate
setIconDefaults({ variant: 'duotone' }); // el estilo de todos los iconos
```

Más en las guías de [tema](https://fastle-ui.web.app/docs/tema/), [variables CSS](https://fastle-ui.web.app/docs/variables/) e [idiomas](https://fastle-ui.web.app/docs/idiomas/). Los iconos son de [youricons](https://www.npmjs.com/package/youricons).

## Versiones compatibles

React 18, Vue 3.3, Angular 19 y Svelte 5.7, o posteriores.

## Desarrollo

```bash
npm install
npm run generate      # crea dist a partir de src
npm run web           # la web, en http://localhost:5181
npm test              # las pruebas
npm run test:browser  # las que necesitan Chrome
npm run test:rules    # las reglas de los comentarios (necesita Java 17)
```

| Carpeta | Qué hay |
|---|---|
| `src` | Los componentes, y en `src/classes` el script de las clases |
| `src/frameworks` | La base para React, Vue, Angular y Svelte |
| `scripts` | Lo que genera `dist` |
| `tests` | Las pruebas |
| `website` | La web y la documentación |

## Licencia

[MIT](LICENSE)
