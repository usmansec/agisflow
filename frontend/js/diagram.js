const nodes = [
  { id: 'client', name: 'Client', x: 100, y: 70, icon: 'monitor' },
  { id: 'gateway', name: 'API Gateway', x: 340, y: 70, icon: 'router' },
  { id: 'backend', name: 'Backend', x: 340, y: 240, icon: 'server' },
  { id: 'database', name: 'Database', x: 100, y: 240, icon: 'database' },
];

// The scene fits inside the same card and focus target as the other nodes.
const clientScene = `<g id="client-scene" transform="translate(-50 -47) scale(.9)"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">
  <title id="client-caption">Client workstation</title>
  <g fill="var(--input)" stroke="var(--border)">
    <path d="M7 32v11q0 4 5 4h16m-10 0v5m-6 0h13"/>
    <path d="M18 38h13q4 0 5 4l2 9h-6l-3-7H18z"/>
    <path d="M12 37q0-13 9-17l7 2 3 14-5 4H13z" fill="var(--surface)"/>
    <g class="client-relaxed">
      <path d="M17 12q0-8 8-8t8 8v3l2 2-3 1q-1 7-7 6-7-2-8-12z" fill="var(--muted)"/>
      <path d="M17 15q-5-8 1-12 7-5 15 2l-2 4-8 1-3 6z"/>
    </g>
    <g class="client-hood">
      <path d="M13 22q0-16 9-20 9-3 15 12l-3 8-7 4z" fill="var(--ink)"/>
      <path d="m22 17 12-5-3 9-6 1z"/>
    </g>
    <rect class="client-screen" x="57" y="3" width="51" height="30" rx="4"/>
    <path d="M81 34v5m-8 0h16"/>
    <path d="M39 43h69m-63 1v8m58-8v8"/>
    <path d="m48 37 17 0 5 4H44z"/>
    <g fill="none" stroke="var(--muted)">
      <path class="client-hand" d="m27 28 8 6 13-1 4 2"/>
      <path class="client-hand" d="m23 30 7 9 15-2 4 2"/>
    </g>
  </g>
  <g class="client-display" stroke="none" font-family="var(--mono)" font-size="7">
    <path d="m62 8 3 2-3 2m5 0h4" fill="none" stroke="currentColor" stroke-width="2"/>
    <text id="client-line-one" x="62" y="21"></text><text id="client-line-two" x="62" y="29"></text>
  </g>
</g>`;

export function setupDiagram(open) {
  const container = document.querySelector('#diagram');
  container.innerHTML = `<svg viewBox="0 -30 440 365" role="group" aria-label="Architecture diagram">
    <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M0 0 L10 5 L0 10 Z" fill="var(--muted)"/></marker></defs>
    <g fill="none" stroke="var(--muted)" stroke-width="2" marker-end="url(#arrow)">
      <path data-edge="client gateway" d="M164 70 H273"/><path data-edge="gateway backend" d="M340 120 V187"/><path data-edge="backend database" d="M276 240 H167"/>
    </g>
    <g id="traveler" pointer-events="none"><circle class="pulse-dot" r="6"/></g>
    ${nodes.map(node => `<g class="flow-node" data-node="${node.id}" transform="translate(${node.x} ${node.y})"
      tabindex="0" role="button" aria-label="${node.name}, Idle" aria-controls="details" aria-expanded="false">
      <rect class="focus-ring" x="-69" y="-55" width="138" height="110" rx="14"/>
      <rect class="node-card" x="-64" y="-50" width="128" height="100" rx="12"/>
      <circle class="break-mark" aria-hidden="true" cx="53" cy="-41" r="5"/>
      ${node.id === 'client' ? clientScene : `<foreignObject x="-12" y="-38" width="24" height="24"><span xmlns="http://www.w3.org/1999/xhtml" class="node-icon" style="--glyph:url(/css/icons/${node.icon}.svg)"></span></foreignObject>`}
      <text class="node-title" text-anchor="middle" y="${node.id === 'client' ? 14 : 4}">${node.name}</text>
      <rect x="-59" y="${node.id === 'client' ? 19 : 15}" width="118" height="23" rx="11" fill="var(--line)"/>
      <text class="node-status" text-anchor="middle" y="${node.id === 'client' ? 35 : 31}">○ Idle</text>
      <g class="defense-indicator" transform="translate(0 -59)"><rect x="-64" y="-12" width="128" height="21" rx="8"/><path class="defense-icon" transform="translate(-49 -9)" fill="none" stroke="var(--accent)" stroke-width="1.5"/><text text-anchor="middle" y="3"></text></g>
    </g>`).join('')}
    <g id="leak-rows" aria-hidden="true" pointer-events="none">
      <rect x="-53" y="-17" width="106" height="34" rx="4"/>
      <text text-anchor="middle" y="-2"></text><text text-anchor="middle" y="11"></text>
    </g>
    <g id="packet" pointer-events="none"><rect x="-51" y="43" width="102" height="18" rx="8"/>
      <text text-anchor="middle" y="56"></text></g>
  </svg>`;
  container.querySelectorAll('.flow-node').forEach((element, index) => {
    element.addEventListener('click', () => open(nodes[index].name, element));
    element.addEventListener('keydown', event => {
      if (event.ctrlKey || !['Enter', ' '].includes(event.key)) return;
      event.preventDefault();
      open(nodes[index].name, element);
    });
  });

  const packet = container.querySelector('#packet');
  const gsap = window.gsap;
  const scene = container.querySelector('#client-scene');
  const hands = scene.querySelectorAll('.client-hand');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const typing = gsap?.to(hands, {
    y: -2, duration: .09, stagger: .045, yoyo: true, repeat: 5, paused: true,
  });
  reducedMotion.addEventListener('change', () => { typing?.pause(0); });
  function drawClient(trace, payload, typingStep) {
    const value = (payload || '').replace(/\s+/g, ' ');
    scene.classList.toggle('attack-input', Boolean(trace?.attack));
    scene.querySelector('#client-caption').textContent =
      (trace?.attack ? 'Hooded operator' : 'Seated operator') + ' at workstation. Input: ' + value;
    scene.querySelector('#client-line-one').textContent = value.slice(0, 9);
    scene.querySelector('#client-line-two').textContent =
      value.length > 18 ? value.slice(9, 17) + '…' : value.slice(9);
    typing?.pause(0);
    if (typingStep && !reducedMotion.matches) typing?.restart();
  }
  const position = { x: 100, y: 70 };
  let frame;
  function move(x, y, animate, blocked) {
    gsap?.killTweensOf(position);
    cancelAnimationFrame(frame);
    const traveler = container.querySelector('#traveler');
    const draw = () => {
      const transform = `translate(${position.x} ${position.y})`;
      packet.setAttribute('transform', transform);
      traveler.setAttribute('transform', transform);
    };
    if (animate && gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.to(position, { x, y, duration: .55, ease: blocked ? 'back.out(2)' : 'power1.inOut', onUpdate: draw });
    } else if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const start = performance.now();
      const from = { ...position };
      function tick(now) {
        const fraction = Math.min(1,(now-start)/550);
        const t = blocked ? fraction + .5*Math.sin(Math.PI*fraction) : fraction;
        position.x = from.x + (x-from.x)*t;
        position.y = from.y + (y-from.y)*t;
        draw();
        if (fraction < 1) frame = requestAnimationFrame(tick);
      }
      frame = requestAnimationFrame(tick);
    } else {
      Object.assign(position, { x, y });
      draw();
    }
  }
  const badges = {
    idle: '○ Idle', safe: '✓ Safe', suspicious: '⚠ Suspicious',
    blocked: '⛨ Blocked', compromised: '✖ Compromised',
  };

  function setStatus(node, status) {
    const element = container.querySelector(`[data-node="${node.id}"]`);
    element.dataset.status = status;
    element.querySelector('.node-status').textContent = badges[status];
    element.setAttribute('aria-label', node.name + ', ' + badges[status]);
  }
  return {
    breakpoint(id) {
      for (const el of container.querySelectorAll('.flow-node')) el.classList.toggle('break-set',el.dataset.node === id);
    },
    defenses(values) {
      const indicators = {
        gateway: values.waf ? 'WAF' : '',
        backend: values.rbac ? 'RBAC' : values.output_encoding ? 'Encode' : '',
        database: values.parameterized ? 'Bound query' : '',
      };
      const icons = {
        WAF: 'M7 1l6 2v4q0 4-6 7Q1 11 1 7V3z',
        RBAC: 'M1 2h13v10H1z M3 5h3m2 0h4M3 9h8',
        Encode: 'M1 2h13L9 8v5H6V8z',
        'Bound query': 'M3 6V4a4 4 0 0 1 8 0v2 M1 6h12v8H1z',
      };
      for (const node of nodes) {
        const badge = container.querySelector(`[data-node="${node.id}"] .defense-indicator`);
        badge.classList.toggle('enabled', Boolean(indicators[node.id]));
        badge.querySelector('path').setAttribute('d', icons[indicators[node.id]] || '');
        badge.querySelector('text').textContent = indicators[node.id] || '';
      }
    },
    show(trace, index, payload, animate) {
      const history = trace?.steps.slice(0, index + 1) || [];
      const step = history.at(-1);
      drawClient(trace, payload, animate && index === 0 && step?.node === 'client'
        && container.ownerDocument.querySelector('#break-at')?.value !== 'client');
      const previous = history.at(-2);
      for (const el of container.querySelectorAll('.flow-node')) el.classList.toggle('is-current',el.dataset.node === step?.node);
      for (const line of container.querySelectorAll('[data-edge]')) {
        const ends = line.dataset.edge.split(' ');
        line.classList.toggle('active-edge',Boolean(previous && step && ends.includes(previous.node) && ends.includes(step.node)));
      }
      for (const node of nodes) {
        const status = history.filter(item => item.node === node.id).at(-1)?.status || 'idle';
        setStatus(node, status);
      }
      const leaked = trace?.rows.length && history.some(item => item.status === 'compromised');
      const rows = container.querySelector('#leak-rows');
      rows.classList.toggle('visible', Boolean(leaked));
      if (leaked) {
        const lines = rows.querySelectorAll('text');
        lines[0].textContent = trace.rows[0];
        lines[1].textContent = trace.rows[1] || 'Private record';
      }
      rows.classList.toggle('delivered', Boolean(leaked && step.node === 'client'));
      const node = nodes.find(item => item.id === step?.node) || nodes[0];
      let label = payload || 'Input';
      if (step?.status === 'blocked') label = '⊘ BLOCKED';
      else if (index >= 0 && index === trace.steps.length - 1 && trace.outcome === 'safe') label = '✓ Safe reply';
      else if (leaked) label = trace.rows.join(' / ');
      packet.querySelector('text').textContent = label.length > 16 ? label.slice(0, 15) + '…' : label;
      packet.dataset.status = step?.status || 'idle';
      const blocked = step?.status === 'blocked';
      move(node.x, node.y, animate, blocked);
    },
    freeze() { gsap?.killTweensOf(position); },
  };
}
