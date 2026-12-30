import type { ComponentDoc } from './types';

export const FORMS: ComponentDoc[] = [
    {
        slug: 'input',
        name: 'Input',
        category: 'Formularios',
        tags: ['fs-input'],
        summary: 'Campo de texto con etiqueta, ayuda, error e iconos.',
        description: 'Un campo de texto con su etiqueta, su ayuda y su error. También sirve para contraseñas y para textos de varias líneas.',
        examples: [
            {
                title: 'Variantes',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px">
  <fs-input label="Nombre" placeholder="Tu nombre" helper="Como quieres que te llamemos" icon="user"></fs-input>
  <fs-input label="Correo" variant="filled" placeholder="tu@correo.com" icon="mail"></fs-input>
  <fs-input label="Buscar" variant="underlined" placeholder="Buscar…" icon="search"></fs-input>
  <fs-input label="Redondeado" variant="rounded" placeholder="variant=rounded"></fs-input>
  <fs-input label="Contraseña" type="password" value="123" error="Mínimo 8 caracteres" icon="lock"></fs-input>
  <fs-input label="Sin estilo" variant="unstyled" placeholder="variant=unstyled"></fs-input>
</div>`,
            },
            {
                title: 'Etiqueta flotante y tamaños',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px">
  <fs-input label="Etiqueta flotante" float></fs-input>
  <fs-input label="Flotante con valor" float value="Ana" icon="user" color-scheme="secondary"></fs-input>
  <fs-input label="Pequeño" size="sm" placeholder="size=sm"></fs-input>
  <fs-input label="Grande" size="lg" placeholder="size=lg"></fs-input>
</div>`,
            },
            {
                title: 'Varias líneas y contenido a los lados',
                layout: 'stack',
                html: `<fs-input label="Comentario" multiline rows="3" placeholder="Varias líneas (multiline)"></fs-input>
<fs-input label="Precio" type="number" placeholder="0,00">
  <span slot="end" style="color:var(--fs-text-muted)">€</span>
</fs-input>`,
            },
            {
                title: 'En un formulario',
                description: 'Envía su valor con `name` y valida `required`, `type="email"`, `minlength`… Prueba a enviarlo vacío.',
                layout: 'stack',
                html: `<form id="form" style="max-width:420px">
  <fs-input label="Correo" name="email" type="email" required placeholder="tu@correo.com" icon="mail"></fs-input>
  <fs-input label="Mensaje" name="mensaje" minlength="5" placeholder="Al menos 5 letras"></fs-input>
  <div style="display:flex;gap:12px">
    <fs-button type="submit" icon-right="send">Enviar</fs-button>
    <fs-button type="reset" variant="ghost">Limpiar</fs-button>
  </div>
</form>
<pre id="out">—</pre>`,
                js: `const form = document.getElementById('form');
const out = document.getElementById('out');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  out.textContent = JSON.stringify(Object.fromEntries(new FormData(form)), null, 2);
});
form.addEventListener('reset', () => (out.textContent = '—'));`,
            },
            {
                title: 'Valor enlazado',
                description: 'Lo que se escribe llega a tu código, y al revés. Mira cómo se hace en tu framework.',
                layout: 'stack',
                html: `<div style="display:grid;gap:12px;max-width:420px">
  <fs-input id="nombre" label="Nombre" value="Ana"></fs-input>
  <fs-select id="dpto" label="Departamento" value="soporte">
    <fs-option value="ventas">Ventas</fs-option>
    <fs-option value="soporte">Soporte</fs-option>
  </fs-select>
</div>
<pre id="out">Ana · soporte</pre>`,
                js: `const nombre = document.getElementById('nombre');
const dpto = document.getElementById('dpto');
const out = document.getElementById('out');
// fs-input avisa con input en cada tecla; fs-select, con change al elegir
nombre.addEventListener('input', () => (out.textContent = nombre.value + ' · ' + dpto.value));
dpto.addEventListener('change', () => (out.textContent = nombre.value + ' · ' + dpto.value));`,
                frameworks: {
                    react: `import { useState } from 'react';
import { Input, Option, Select } from 'fastle-ui/react';

export default function ValorEnlazado() {
  const [nombre, setNombre] = useState('Ana');
  const [dpto, setDpto] = useState('soporte');

  return (
    <>
      <div style={{ display: 'grid', gap: '12px', maxWidth: '420px' }}>
        <Input label="Nombre" value={nombre} onInput={(e) => setNombre(e.target.value)} />
        <Select label="Departamento" value={dpto} onChange={(e) => setDpto(e.detail.value)}>
          <Option value="ventas">Ventas</Option>
          <Option value="soporte">Soporte</Option>
        </Select>
      </div>
      <pre>{nombre} · {dpto}</pre>
    </>
  );
}`,
                    vue: `<script setup>
import { ref } from 'vue';
import { Input, Option, Select } from 'fastle-ui/vue';

const nombre = ref('Ana');
const dpto = ref('soporte');
</script>

<template>
  <div style="display:grid;gap:12px;max-width:420px">
    <Input label="Nombre" v-model="nombre" />
    <Select label="Departamento" v-model="dpto">
      <Option value="ventas">Ventas</Option>
      <Option value="soporte">Soporte</Option>
    </Select>
  </div>
  <pre>{{ nombre }} · {{ dpto }}</pre>
</template>`,
                    angular: `import { Component, signal } from '@angular/core';
import { Input, Option, Select } from 'fastle-ui/angular';

@Component({
  selector: 'app-valor-enlazado',
  imports: [Input, Option, Select],
  template: \`
    <div style="display:grid;gap:12px;max-width:420px">
      <fs-input label="Nombre" [value]="nombre()" (input)="nombre.set($any($event.target).value)"></fs-input>
      <fs-select label="Departamento" [value]="dpto()" (change)="dpto.set($any($event).detail.value)">
        <fs-option value="ventas">Ventas</fs-option>
        <fs-option value="soporte">Soporte</fs-option>
      </fs-select>
    </div>
    <pre>{{ nombre() }} · {{ dpto() }}</pre>
  \`,
})
export class ValorEnlazado {
  protected readonly nombre = signal('Ana');
  protected readonly dpto = signal('soporte');
}`,
                    svelte: `<script>
  import { Input, Option, Select } from 'fastle-ui/svelte';

  let nombre = $state('Ana');
  let dpto = $state('soporte');
</script>

<div style="display:grid;gap:12px;max-width:420px">
  <Input label="Nombre" bind:value={nombre} />
  <Select label="Departamento" bind:value={dpto}>
    <Option value="ventas">Ventas</Option>
    <Option value="soporte">Soporte</Option>
  </Select>
</div>
<pre>{nombre} · {dpto}</pre>`,
                },
            },
        ],
    },
    {
        slug: 'checkbox',
        name: 'Checkbox',
        category: 'Formularios',
        tags: ['fs-checkbox'],
        summary: 'Casilla para marcar una opción.',
        description: 'Una casilla. Si solo están marcadas algunas de un grupo, puede enseñar una raya con `indeterminate`.',
        examples: [
            {
                title: 'Estados y colores',
                html: `<fs-checkbox checked>Marcada</fs-checkbox>
<fs-checkbox>Sin marcar</fs-checkbox>
<fs-checkbox indeterminate>Indeterminada</fs-checkbox>
<fs-checkbox checked color-scheme="secondary">Secondary</fs-checkbox>
<fs-checkbox disabled>Desactivada</fs-checkbox>`,
            },
            {
                title: 'Tamaños',
                html: `<fs-checkbox checked size="sm">sm</fs-checkbox>
<fs-checkbox checked>md</fs-checkbox>
<fs-checkbox checked size="lg">lg</fs-checkbox>
<fs-checkbox checked size="xl">xl</fs-checkbox>`,
            },
            {
                title: 'Escuchar el cambio',
                html: `<fs-checkbox id="terminos" name="terminos" required>Acepto los términos</fs-checkbox>
<span id="estado" style="color:var(--fs-text-muted)">checked: false</span>`,
                js: `const terminos = document.getElementById('terminos');
terminos.addEventListener('change', () => {
  document.getElementById('estado').textContent = 'checked: ' + terminos.checked;
});`,
            },
        ],
    },
    {
        slug: 'switch',
        name: 'Switch',
        category: 'Formularios',
        tags: ['fs-switch'],
        summary: 'Interruptor para encender o apagar algo.',
        description: 'Un interruptor. Se usa igual que una casilla: `checked`, `name`, `value` y el evento `change`.',
        examples: [
            {
                title: 'Tamaños y colores',
                html: `<fs-switch checked size="sm">Pequeño</fs-switch>
<fs-switch checked>Mediano</fs-switch>
<fs-switch checked size="lg" color-scheme="success">Grande</fs-switch>
<fs-switch checked size="xl" color-scheme="secondary">Enorme</fs-switch>
<fs-switch disabled>Desactivado</fs-switch>`,
            },
            {
                title: 'Modo oscuro con un interruptor',
                description: '`setTheme` cambia el modo de toda la página.',
                html: `<fs-switch id="oscuro">Modo oscuro</fs-switch>`,
                js: `import { setTheme, getTheme } from 'fastle-ui';

const sw = document.getElementById('oscuro');
sw.checked = getTheme() === 'dark';
sw.addEventListener('change', () => setTheme(sw.checked ? 'dark' : 'light'));`,
            },
        ],
    },
    {
        slug: 'radio-group',
        name: 'RadioGroup',
        category: 'Formularios',
        tags: ['fs-radio-group', 'fs-radio'],
        summary: 'Elegir una opción entre varias.',
        description: 'Un grupo de opciones en el que solo se puede elegir una. El `name` va en el grupo.',
        examples: [
            {
                title: 'Grupos',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px">
  <fs-radio-group label="Plan" name="plan" value="anual" helper="Puedes cambiarlo cuando quieras">
    <fs-radio value="mensual">Mensual</fs-radio>
    <fs-radio value="anual">Anual (2 meses gratis)</fs-radio>
    <fs-radio value="vida" disabled>De por vida</fs-radio>
  </fs-radio-group>
  <fs-radio-group label="Tamaño" orientation="horizontal" color-scheme="secondary" value="md">
    <fs-radio value="sm" size="sm">sm</fs-radio>
    <fs-radio value="md">md</fs-radio>
    <fs-radio value="lg" size="lg">lg</fs-radio>
    <fs-radio value="xl" size="xl">xl</fs-radio>
  </fs-radio-group>
  <fs-radio-group label="Envío" required error="Elige un tipo de envío" color-scheme="success">
    <fs-radio value="normal">Normal</fs-radio>
    <fs-radio value="urgente">Urgente</fs-radio>
  </fs-radio-group>
</div>`,
            },
        ],
    },
    {
        slug: 'select',
        name: 'Select',
        category: 'Formularios',
        tags: ['fs-select', 'fs-option'],
        summary: 'Lista desplegable con buscador, grupos y varias a la vez.',
        description: 'Una lista para elegir una opción o varias. Las opciones se escriben dentro, con <fs-option>, o se pasan en la propiedad `options`.',
        examples: [
            {
                title: 'Con búsqueda y grupos',
                layout: 'stack',
                html: `<fs-select label="País" placeholder="Elige un país" searchable clearable helper="Escribe para buscar" style="max-width:360px">
  <optgroup label="Europa">
    <fs-option value="es" description="Madrid">España</fs-option>
    <fs-option value="fr" description="París">Francia</fs-option>
    <fs-option value="pt" description="Lisboa" disabled>Portugal</fs-option>
  </optgroup>
  <optgroup label="América">
    <fs-option value="mx" description="Ciudad de México" selected>México</fs-option>
    <fs-option value="ar" description="Buenos Aires">Argentina</fs-option>
    <fs-option value="co" description="Bogotá">Colombia</fs-option>
  </optgroup>
</fs-select>`,
            },
            {
                title: 'Varias a la vez, desde JavaScript',
                description: 'Con `multiple` y `max-selected`. Las opciones, con la propiedad `options` (label, value, group, description, icon).',
                layout: 'stack',
                html: `<fs-select id="tags" label="Etiquetas" placeholder="Hasta 3" multiple max-selected="3" clearable variant="filled" value="web,movil" style="max-width:360px"></fs-select>
<pre id="out">value: web,movil</pre>`,
                js: `const tags = document.getElementById('tags');
tags.options = [
  { label: 'Web', value: 'web', group: 'Plataforma' },
  { label: 'Móvil', value: 'movil', group: 'Plataforma' },
  { label: 'Escritorio', value: 'desktop', group: 'Plataforma' },
  { label: 'Diseño', value: 'diseno', description: 'UI, marca', group: 'Área', icon: 'pen-tool' },
  { label: 'Backend', value: 'backend', description: 'APIs y datos', group: 'Área', icon: 'server' },
];
tags.addEventListener('change', (e) => {
  document.getElementById('out').textContent = 'value: ' + e.detail.value.join(',');
});`,
            },
            {
                title: 'Variantes y estados',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px">
  <fs-select label="Prioridad" variant="underlined" color-scheme="secondary" placeholder="Sin prioridad">
    <option value="baja">Baja</option><option value="media">Media</option><option value="alta">Alta</option>
  </fs-select>
  <fs-select label="Pequeño" size="sm" value="b"><option value="a">Opción A</option><option value="b">Opción B</option></fs-select>
  <fs-select label="Con error" error="Elige una opción" placeholder="Nada elegido"><option>Uno</option></fs-select>
  <fs-select label="Etiqueta flotante" float clearable><option value="a">Opción A</option><option value="b">Opción B</option></fs-select>
</div>`,
            },
        ],
        types: ['SelectOption'],
    },
    {
        slug: 'search-input',
        name: 'SearchInput',
        category: 'Formularios',
        tags: ['fs-search-input'],
        summary: 'Buscador con sugerencias, tuyas o de tu servidor.',
        description: 'Un buscador que enseña resultados mientras escribes, sin contar acentos ni mayúsculas. Con `multiple`, los elegidos quedan como etiquetas.',
        examples: [
            {
                title: 'Sugerencias locales',
                layout: 'stack',
                html: `<fs-search-input id="ciudad" label="Ciudad" placeholder="Busca una ciudad" clearable helper="Prueba con «malaga»" style="max-width:360px"></fs-search-input>`,
                js: `const ciudades = ['Madrid', 'Barcelona', 'Valencia', 'Sevilla', 'Málaga', 'Bilbao', 'Zaragoza', 'Córdoba', 'Ávila', 'León'];
document.getElementById('ciudad').data = ciudades.map((c) => ({ label: c, value: c.toLowerCase() }));`,
            },
            {
                title: 'Varios, como etiquetas',
                layout: 'stack',
                html: `<fs-search-input id="equipo" label="Equipo" placeholder="Añade personas" multiple max-selected="4" variant="filled" color-scheme="secondary" style="max-width:420px"></fs-search-input>`,
                js: `const equipo = document.getElementById('equipo');
equipo.data = [
  { label: 'Ana García', value: 1 }, { label: 'Luis Pérez', value: 2 }, { label: 'Marta Ruiz', value: 3 },
  { label: 'Jesús Gómez', value: 4 }, { label: 'Lucía Martín', value: 5 }, { label: 'Pablo Sánchez', value: 6 },
];
equipo.items = [{ label: 'Ana García', value: 1 }, { label: 'Marta Ruiz', value: 3 }];`,
            },
            {
                title: 'Búsqueda en el servidor',
                description: 'Con `remote` no filtra: el evento `search` trae el texto y tú pones `loading` y `data`.',
                layout: 'stack',
                html: `<fs-search-input id="remoto" label="Remoto (servidor simulado)" placeholder="Escribe algo" remote clearable variant="underlined" style="max-width:360px"></fs-search-input>`,
                js: `const remoto = document.getElementById('remoto');
remoto.addEventListener('search', (e) => {
  const text = e.detail.text;
  if (!text) { remoto.data = []; return; }
  remoto.loading = true;
  setTimeout(() => {
    remoto.data = Array.from({ length: 4 }, (_, i) => ({ label: text + ' · resultado ' + (i + 1), value: text + '-' + i }));
    remoto.loading = false;
  }, 600);
});`,
            },
        ],
        types: ['SearchItem'],
    },
    {
        slug: 'slider',
        name: 'Slider',
        category: 'Formularios',
        tags: ['fs-slider'],
        summary: 'Barra para elegir un valor o un rango.',
        description: 'Una barra que se arrastra para elegir un número. Con `range` tiene dos tiradores.',
        examples: [
            {
                title: 'Valor, rango y marcas',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:28px 24px;padding-top:8px">
  <fs-slider label="Volumen" value="40" show-label-value></fs-slider>
  <fs-slider id="precio" label="Precio" range value="200,700" max="1000" step="50" min-distance="100" show-value show-min-max color-scheme="secondary"></fs-slider>
  <fs-slider label="Nivel" max="4" value="2" marks="0:Bajo,2:Medio,4:Alto" variant="filled" color-scheme="success"></fs-slider>
  <fs-slider label="Pasos" max="10" step="1" value="7" marks variant="outline" size="lg"></fs-slider>
  <fs-slider label="Pequeño" size="sm" value="60" show-value="drag" color-scheme="warning"></fs-slider>
  <fs-slider label="Desactivado" value="30" disabled></fs-slider>
</div>`,
                js: `document.getElementById('precio').formatValue = (v) => v + ' €';`,
            },
        ],
        types: ['SliderValue', 'SliderMark'],
    },
    {
        slug: 'date-picker',
        name: 'DatePicker',
        category: 'Formularios',
        tags: ['fs-date-picker'],
        summary: 'Calendario para elegir días, rangos, horas, meses o años.',
        description: 'Un campo que abre un calendario. Con `type` eliges qué se pide: un día, un rango, una hora, un mes…',
        examples: [
            {
                title: 'Un día',
                description: 'Con mínimo, domingos y Navidad bloqueados y botón Limpiar. Pulsa el campo para abrir el calendario.',
                layout: 'stack',
                html: `<fs-date-picker id="entrega" label="Fecha de entrega" name="entrega" value="2026-12-18" min="2026-12-03"
  helper="Desde el 3 de diciembre" disabled-dates='[{"weekday":0},"2026-12-25"]' clearable style="max-width:320px"></fs-date-picker>
<pre id="out">Elige un día…</pre>`,
                js: `document.getElementById('entrega').addEventListener('change', (e) => {
  document.getElementById('out').textContent = JSON.stringify(e.detail, null, 2);
});`,
            },
            {
                title: 'Todos los tipos',
                layout: 'stack',
                html: `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:16px">
  <fs-date-picker type="date-range" label="Vacaciones" value="2026-12-21/2026-12-29" color-scheme="secondary"></fs-date-picker>
  <fs-date-picker type="datetime" label="Cita" value="2026-12-22T10:30" variant="filled"></fs-date-picker>
  <fs-date-picker type="time" label="Hora de aviso" value="08:15" min="07:00" max="22:00" variant="underlined"></fs-date-picker>
  <fs-date-picker type="month-year" label="Caduca" value="2027-04"></fs-date-picker>
  <fs-date-picker type="year" label="Año" value="2026" size="sm"></fs-date-picker>
  <fs-date-picker type="month" label="Mes" size="sm"></fs-date-picker>
  <fs-date-picker type="weekday" label="Día de reparto" size="lg"></fs-date-picker>
  <fs-date-picker label="Con error" error="Elige una fecha válida" required></fs-date-picker>
</div>`,
            },
        ],
        types: ['DateDetails', 'DatePickerKind', 'DateRange', 'DisabledDates'],
    },
    {
        slug: 'label',
        name: 'Label',
        category: 'Formularios',
        tags: ['fs-label'],
        summary: 'Etiqueta para tus propios campos.',
        description: 'Una etiqueta con asterisco de obligatorio. Los campos de Fastle ya traen la suya con `label`: esta es para los tuyos.',
        examples: [
            {
                title: 'Con un campo',
                layout: 'stack',
                html: `<div style="max-width:320px">
  <fs-label for="color" required>Color favorito</fs-label>
  <fs-input id="color" placeholder="Azul"></fs-input>
</div>`,
            },
        ],
    },
    {
        slug: 'form',
        name: 'Form',
        category: 'Formularios',
        tags: ['fs-form'],
        summary: 'Valida un formulario con reglas y enseña los errores.',
        description: 'Envuelve tu <form> y comprueba los campos con las reglas de `rules`. Si todo está bien lanza `fs-submit` con los valores; si no, `fs-invalid` con los errores.',
        examples: [
            {
                title: 'Alta de cuenta',
                description: 'Prueba a enviarlo vacío, o con contraseñas distintas.',
                layout: 'stack',
                html: `<fs-form id="alta">
  <form style="max-width:420px">
    <fs-input label="Correo" name="email" rules="required|email" placeholder="tu@correo.com" icon="mail"></fs-input>
    <fs-input label="Contraseña" name="password" type="password" rules="required|minLength:8"></fs-input>
    <fs-input label="Repite la contraseña" name="password2" type="password" rules="required|sameAs:password"></fs-input>
    <fs-date-picker label="Fecha de nacimiento" name="nacimiento" max="today" required></fs-date-picker>
    <fs-checkbox name="terminos" required>Acepto los términos</fs-checkbox>
    <div style="display:flex;gap:12px">
      <fs-button type="submit" icon-right="send">Crear cuenta</fs-button>
      <fs-button type="reset" variant="ghost">Limpiar</fs-button>
    </div>
  </form>
</fs-form>
<pre id="out">—</pre>`,
                js: `const alta = document.getElementById('alta');
const out = document.getElementById('out');
alta.addEventListener('fs-submit', (e) => (out.textContent = 'fs-submit\\n' + JSON.stringify(e.detail.values, null, 2)));
alta.addEventListener('fs-invalid', (e) => (out.textContent = 'fs-invalid\\n' + JSON.stringify(e.detail.errors, null, 2)));`,
            },
            {
                title: 'Reglas desde JavaScript y errores del servidor',
                description: 'Con `rules` (con mensajes propios) y `setErrors` para lo que diga tu API.',
                layout: 'stack',
                html: `<fs-form id="perfil">
  <form style="max-width:420px">
    <fs-input label="Usuario" name="usuario" value="ana"></fs-input>
    <fs-input label="Edad" name="edad" type="number" value="16"></fs-input>
    <fs-button type="submit">Guardar</fs-button>
  </form>
</fs-form>`,
                js: `const perfil = document.getElementById('perfil');
perfil.rules = {
  usuario: { required: true, minLength: 3 },
  edad: { integer: true, min: 18, messages: { min: 'Mínimo {{min}} años' } },
};
perfil.addEventListener('fs-submit', async (e) => {
  // Lo que respondería tu API
  await new Promise((ok) => setTimeout(ok, 300));
  perfil.setErrors({ usuario: 'Ese usuario ya existe' });
});`,
            },
        ],
        functions: ['validateValue', 'parseRules', 'setValidationMessages', 'ruleMessage', 'FORM_RULES', 'RULE_NAMES', 'MESSAGES'],
        types: ['FsSubmitDetail', 'FsInvalidDetail', 'InputValidation', 'RuleName', 'FormFile'],
    },
    {
        slug: 'file-upload',
        name: 'FileUpload',
        category: 'Formularios',
        tags: ['fs-file-upload'],
        summary: 'Subir archivos con miniaturas, límites y progreso.',
        description: 'Una caja para arrastrar, pegar o elegir archivos. Se envían con el formulario o, con `upload`, en cuanto se eligen.',
        examples: [
            {
                title: 'Fotos con límites',
                description: 'Solo imágenes, cinco como mucho y de menos de 5 MB. Lo que no vale se avisa debajo.',
                layout: 'stack',
                html: `<fs-file-upload label="Fotos" name="fotos" accept="image/*" multiple max-files="5" max-size="5MB"></fs-file-upload>`,
            },
            {
                title: 'Subir al momento',
                description: 'Con `upload`, cada archivo se sube nada más elegirlo. Aquí la subida es simulada.',
                layout: 'stack',
                html: `<fs-file-upload id="subida" label="Documentos" multiple></fs-file-upload>`,
                js: `const subida = document.getElementById('subida');

// Tu subida: avisa del avance con progress (0 a 1). signal se activa si se quita el archivo
subida.upload = async (archivo, { progress, signal }) => {
  for (let i = 1; i <= 10 && !signal.aborted; i++) {
    await new Promise((ok) => setTimeout(ok, 150));
    progress(i / 10);
  }
  return { url: '/archivos/' + archivo.name };
};
subida.addEventListener('uploaded', (e) => console.log(e.detail.result.url));`,
            },
            {
                title: 'En una fila y con error',
                layout: 'stack',
                html: `<fs-file-upload label="Currículum" name="cv" accept=".pdf" small required helper="Solo PDF"></fs-file-upload>
<fs-file-upload label="Contrato" small error="Falta el contrato firmado"></fs-file-upload>
<fs-file-upload label="Desactivado" small disabled></fs-file-upload>`,
            },
        ],
        types: ['RejectedFile'],
    },
    {
        slug: 'color-picker',
        name: 'ColorPicker',
        category: 'Formularios',
        tags: ['fs-color-picker'],
        summary: 'Elegir un color en un plano o de tu lista.',
        description: 'Un campo que abre un selector de color. Puedes darle tus colores para tenerlos a mano.',
        examples: [
            {
                title: 'Con tus colores',
                html: `<fs-color-picker label="Color de marca" name="marca" value="#4F46E5" swatches="#4F46E5 #EC4899 #16A34A #F59E0B #111827" style="width:260px"></fs-color-picker>`,
            },
            {
                title: 'Siempre abierto y con transparencia',
                layout: 'stack',
                html: `<fs-color-picker id="fondo" inline alpha format="rgb" value="rgba(14, 165, 233, 0.6)"></fs-color-picker>
<div id="muestra" style="padding:16px;border-radius:8px;background:rgba(14, 165, 233, 0.6);color:#111111">Así queda</div>`,
                js: `import { readableColor } from 'fastle-ui';

const muestra = document.getElementById('muestra');
document.getElementById('fondo').addEventListener('input', (e) => {
  muestra.style.background = e.detail.value;
  muestra.style.color = readableColor(e.detail.value); // negro o blanco, el que se lea mejor
});`,
            },
        ],
        functions: ['readableColor', 'withAlpha', 'parseColor', 'formatColor'],
        types: ['ColorFormat', 'Rgba'],
    },
];
