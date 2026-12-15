export const definitions = {
  waf: ['WAF', 'Screens incoming requests.', 'The web application firewall can stop a recognized pattern at the gateway.'],
  parameterized: ['Parameterized Queries', 'Keeps values separate from queries.', 'The database receives the search text as a value in a prepared query.'],
  output_encoding: ['Output Encoding', 'Displays saved comments as text.', 'The browser displays the characters in the comment as writing.'],
  rbac: ['RBAC', 'Checks access to the order.', 'Role-based access control sets permissions. This lesson also checks the order owner.'],
};
const glossary = { WAF: definitions.waf[2], RBAC: definitions.rbac[2], payload: 'The input carried by this simulated request.' };
let tipNumber = 0;
export function annotated(text, explanation) {
  const span = document.createElement('span');
  span.className = 'annotation';
  const trigger = document.createElement('button');
  trigger.textContent = text;
  const tip = document.createElement('span');
  tip.textContent = explanation;
  tip.setAttribute('role','tooltip');
  tip.id = 'tip-' + ++tipNumber;
  trigger.setAttribute('aria-describedby',tip.id);
  trigger.addEventListener('keydown', e => {
    if (e.key === 'Escape') span.classList.add('dismissed');
  });
  for (const event of ['focus','pointerenter','click']) trigger.addEventListener(event, () => span.classList.remove('dismissed'));
  span.append(trigger,tip);
  return span;
}
export function narrate(el,text) {
  el.replaceChildren();
  for (const part of text.split(/\b(WAF|RBAC|payload)\b/gi)) {
    const help = glossary[part.toUpperCase()] || glossary[part.toLowerCase()];
    el.append(help ? annotated(part,help) : part);
  }
}
export function anatomy(el,value,scenario) {
  el.replaceChildren();
  let offset = 0;
  const parts = [...scenario.payload_parts].sort((a,b) => b.text.length-a.text.length);
  while (offset < value.length) {
    const part = parts.find(p => value.slice(offset,offset+p.text.length).toLowerCase() === p.text.toLowerCase());
    if (part) {
      el.append(annotated(value.slice(offset,offset+part.text.length),part.explanation));
      offset += part.text.length;
    } else {
      el.append(value[offset++]);
    }
  }
  if (!value) el.textContent = 'Empty input';
}
export function diff(container,samples) {
  for (const [name,other,sign] of [['vulnerable','fixed','−'],['fixed','vulnerable','+']]) {
    const title = document.createElement('h3');
    title.textContent = name === 'fixed' ? 'Fixed' : 'Vulnerable';
    container.append(title);
    for (const line of samples[name].split('\n')) {
      const row = document.createElement('pre');
      const changed = !samples[other].split('\n').includes(line);
      row.className = changed ? name : '';
      row.textContent = (changed ? sign + ' ' : '  ') + line;
      container.append(row);
    }
  }
}
export function outcome(trace) {
  if (!trace.attack) return '✓ Normal input passed';
  return trace.outcome === 'compromised' ? '✕ Attack succeeded' : '✓ Attack prevented';
}
export function summary(container,trace,title) {
  const section = document.createElement('section');
  const heading = document.createElement('h3');
  heading.textContent = title;
  const status = document.createElement('strong');
  status.textContent = trace.attack && trace.defense && trace.outcome !== 'compromised'
    ? 'Attack blocked by ' + trace.defense + '.' : outcome(trace);
  status.className = trace.outcome === 'compromised' ? 'danger' : 'safe';
  const defense = document.createElement('p');
  defense.textContent = 'Deciding defense: ' + (trace.defense || (trace.attack ? 'None' : 'None needed'));
  const lesson = document.createElement('p');
  lesson.textContent = 'What to learn: ' + trace.lesson.at(-1);
  section.append(heading,status,defense,lesson);
  container.append(section);
}
export const nodeNotes = {
  client:['Sends input and displays replies.','An unsafe reply can expose information in the browser.'],
  gateway:['Screens and routes the incoming request.','A request can pass through without a matching check.'],
  backend:['Applies application rules and prepares replies.','Missing permission checks can expose another user’s record.'],
  database:['Stores and retrieves application data.','An unsafe query can return extra records.'],
};
