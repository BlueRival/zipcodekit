// The database selector on the pages of Zipcode Kit. A page writes each part that differs by
// database once for every database, inside .zipcodekit-choice. This script puts a selector above
// each such part and shows the part of the selected database.
//
// The selection is in the address: /oss/zipcodekit/databases#mongodb. Every selector follows it,
// when the page loads and when it changes, and a choice changes it. The links between the pages of
// Zipcode Kit carry it on. Without this script a page shows the parts of all databases, each with
// its name.
'use strict';
{
  const NAMES = new Map([
    ['elasticsearch', 'Elasticsearch'],
    ['mariadb', 'MariaDB'],
    ['mongodb', 'MongoDB'],
    ['mysql', 'MySQL'],
    ['opensearch', 'OpenSearch'],
    ['postgres', 'PostgreSQL'],
  ]);
  const FIRST = 'postgres';
  const HOME = '/oss/zipcodekit';

  // The address can also name a section of the page. That selects nothing.
  const inAddress = () => {
    const name = location.hash.slice(1);
    return NAMES.has(name) ? name : '';
  };

  // The links that carry the selection: to a page of Zipcode Kit, and to no part of it.
  const links = [...document.querySelectorAll('a[href]')].filter(
    ({ origin, pathname, hash }) =>
      origin === location.origin &&
      (pathname === HOME || pathname.startsWith(`${HOME}/`)) &&
      hash === '',
  );
  const parts = [
    ...document.querySelectorAll('[data-database], [data-package]'),
  ];
  const inputs = [];

  const show = selected => {
    for (const part of parts) {
      part.hidden =
        (part.dataset.database ?? part.dataset.package) !== selected;
    }
    for (const input of inputs) {
      input.checked = input.value === selected;
    }
  };
  const carry = selected => {
    for (const link of links) {
      link.hash = selected;
    }
  };

  // The parts above the selector can get longer or shorter. The page scrolls by the difference, so
  // the selector stays under the pointer.
  const choose = (selected, selector) => {
    const before = selector.getBoundingClientRect().top;
    history.replaceState(history.state, '', `#${selected}`);
    show(selected);
    carry(selected);
    scrollBy({
      top: selector.getBoundingClientRect().top - before,
      behavior: 'instant',
    });
  };

  const addSelector = (choice, place) => {
    const selector = document.createElement('fieldset');
    selector.className = 'zipcodekit-selector';
    const legend = document.createElement('legend');
    legend.textContent = 'Database';
    selector.append(legend);
    for (const [value, name] of NAMES) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = `zipcodekit-database-${place}`;
      input.value = value;
      input.addEventListener('change', () => choose(value, selector));
      const text = document.createElement('span');
      text.textContent = name;
      label.append(input, text);
      selector.append(label);
      inputs.push(input);
    }
    choice.prepend(selector);
  };

  for (const [place, choice] of [
    ...document.querySelectorAll('.zipcodekit-choice'),
  ].entries()) {
    addSelector(choice, place);
  }
  // The selector names the database now.
  for (const name of document.querySelectorAll('.zipcodekit-name')) {
    name.hidden = true;
  }

  const follow = () => {
    const selected = inAddress();
    if (selected !== '') {
      show(selected);
      carry(selected);
    }
  };
  show(FIRST);
  follow();
  addEventListener('hashchange', follow);
}
