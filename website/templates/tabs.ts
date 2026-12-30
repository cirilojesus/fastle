/** Pestañas de framework. La elegida se recuerda y vale para toda la web (client/main.ts y html[data-fw] en site.css) */
export const frameworkTabs = (panels: { id: string; label: string; content: string }[]) => `<div class="fw">
    <div class="fw-tabs" role="group" aria-label="Framework">${panels.map(({ id, label }) => `<button type="button" data-choose="${id}">${label}</button>`).join('')}</div>
    ${panels.map(({ id, content }) => `<div class="fw-panel fw-${id}">${content}</div>`).join('')}
</div>`;
