import { t } from '../i18n';
import { code, p } from '../templates/html';
import { frameworkTabs } from '../templates/tabs';

/** Cómo empezar en cada sitio. La pestaña elegida es la misma que en los ejemplos */
export const installTabs = () => frameworkTabs([
    { id: 'html', label: 'HTML', content: [
        code('bash', 'npm i fastle-ui', 'Terminal'),
        p('Importa la librería una vez, con Vite o parecido:'),
        code('js', "import 'fastle-ui/variables.css'; // colores, medidas y modo oscuro\nimport 'fastle-ui';", 'main.js'),
        code('html', `<fs-button icon="heart">Me gusta</fs-button>
<fs-switch checked>Avisos</fs-switch>`, 'index.html'),
    ].join('') },
    { id: 'css', label: 'CSS', content: [
        p('Para usar solo las clases basta con un archivo:'),
        code('html', '<link rel="stylesheet" href="fastle.css">\n\n<button class="btn btn-danger">Borrar</button>', 'index.html'),
        p('Si quieres que hagan lo mismo que los componentes, añade `fastle.js`. Es opcional:'),
        code('html', '<link rel="stylesheet" href="fastle.css">\n<script src="fastle.js" defer></script>', 'index.html'),
        p('Con Vite o parecido:'),
        code('js', "import 'fastle-ui/fastle.css';\nimport 'fastle-ui/fastle.js';  // opcional\nimport 'fastle-ui/icons.css'; // solo si usas iconos, con npm i youricons-css: <i class=\"yi yi-heart\"></i>", 'main.js'),
        `<p>${t('Qué añade el script está en <a href="/docs/clases/#fastle-js">Clases CSS</a>.')}</p>`,
    ].join('') },
    { id: 'react', label: 'React', content: [
        code('bash', 'npm i fastle-ui', 'Terminal'),
        p('Importa las variables una vez, al empezar:'),
        code('js', "import 'fastle-ui/variables.css';", 'main.jsx'),
        p('Después, cada componente por su nombre. Solo se cargan los que uses:'),
        code('jsx', `import { useRef, useState } from 'react';
import { Button, Modal, Table } from 'fastle-ui/react';

export default function Pedidos({ columnas, pedidos }) {
  const [elegidos, setElegidos] = useState([]);
  const modal = useRef(null);
  return (
    <>
      <Table columns={columnas} data={pedidos} selectable
        onSelectionChange={(e) => setElegidos(e.detail.rows)} />
      <Button colorScheme="danger" onClick={() => modal.current.show()}>Borrar</Button>
      <Modal ref={modal} heading="¿Borrar los pedidos?">Son {elegidos.length}.</Modal>
    </>
  );
}`, 'Pedidos.jsx'),
        p('Con `ref` llamas a sus métodos, como `show()`. En Next.js añade `transpilePackages: [\'fastle-ui\']` a la configuración.'),
    ].join('') },
    { id: 'vue', label: 'Vue', content: [
        code('bash', 'npm i fastle-ui', 'Terminal'),
        p('Importa las variables una vez, al empezar:'),
        code('js', "import 'fastle-ui/variables.css';", 'main.js'),
        p('Los campos funcionan con `v-model` y los slots con `<template #nombre>`:'),
        code('vue', `<script setup>
import { ref } from 'vue';
import { Button, Card, Input } from 'fastle-ui/vue';

const nombre = ref('');
</script>

<template>
  <Card>
    <Input label="Nombre" v-model="nombre" />
    <template #footer>
      <Button :disabled="!nombre">Guardar</Button>
    </template>
  </Card>
</template>`, 'Perfil.vue'),
    ].join('') },
    { id: 'angular', label: 'Angular', content: [
        code('bash', 'npm i fastle-ui', 'Terminal'),
        p('Añade `fastle-ui/variables.css` a los `styles` de `angular.json`. Después, importa cada componente donde lo uses:'),
        code('angular-ts', `import { Component, signal } from '@angular/core';
import { Button, Input } from 'fastle-ui/angular';

@Component({
  selector: 'app-perfil',
  imports: [Button, Input],
  template: \`
    <fs-input label="Nombre" [value]="nombre()" (input)="escribir($event)"></fs-input>
    <fs-button [disabled]="!nombre()">Guardar</fs-button>
  \`,
})
export class Perfil {
  protected readonly nombre = signal('');

  escribir(event: Event) {
    this.nombre.set((event.target as HTMLInputElement).value);
  }
}`, 'perfil.ts'),
    ].join('') },
    { id: 'svelte', label: 'Svelte', content: [
        code('bash', 'npm i fastle-ui', 'Terminal'),
        p('Con Svelte 5. Importa las variables una vez, al empezar:'),
        code('js', "import 'fastle-ui/variables.css';", 'main.js'),
        p('Los campos funcionan con `bind:value` o `bind:checked`, y los slots son snippets:'),
        code('svelte', `<script>
  import { Button, Card, Input } from 'fastle-ui/svelte';

  let nombre = $state('');
</script>

<Card>
  <Input label="Nombre" bind:value={nombre} />
  {#snippet footer()}
    <Button disabled={!nombre}>Guardar</Button>
  {/snippet}
</Card>`, 'Perfil.svelte'),
        p('Para llamar a un método, `bind:element` te da el elemento: `modal.show()`.'),
    ].join('') },
]);
