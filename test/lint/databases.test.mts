// The database selector of the pages in site/: its script on a mock page, and the parts of the
// pages that it shows. What only a browser can show was looked at in one.

import { readdirSync, readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const SITE = new URL('../../site/', import.meta.url);
const SCRIPT = readFileSync(new URL('public/databases.js', SITE), 'utf8');
const DATABASES = [
  'elasticsearch',
  'mariadb',
  'mongodb',
  'mysql',
  'opensearch',
  'postgres',
];
const ORIGIN = 'https://bluerival.com';

type Holder = Pick<MockElement, 'inputs'>;

class MockElement {
  hidden = false;
  checked = false;
  value = '';
  dataset: Readonly<Record<string, string>> = {};
  children: Holder[] = [];
  onChange = (): void => {};
  append(...added: readonly Holder[]): void {
    this.children.push(...added);
  }
  prepend(added: Holder): void {
    this.children.unshift(added);
  }
  addEventListener(_: 'change', listener: () => void): void {
    this.onChange = listener;
  }
  getBoundingClientRect(): { readonly top: number } {
    return { top: 0 };
  }
  inputs(): readonly MockElement[] {
    return this.value === ''
      ? this.children.flatMap(child => child.inputs())
      : [this];
  }
}

const partsOf = (key: string): readonly MockElement[] =>
  DATABASES.map(name =>
    Object.assign(new MockElement(), { dataset: { [key]: name } }),
  );

/** A page with two choices, the facts of each package, and these links. */
function open(address: string, hrefs: readonly string[] = []) {
  const location = new URL(address, ORIGIN);
  const listeners: (() => void)[] = [];
  const choices = [new MockElement(), new MockElement()];
  const parts = [
    ...partsOf('database'),
    ...partsOf('database'),
    ...partsOf('package'),
  ];
  const label = new MockElement();
  const links = hrefs.map(href => new URL(href, ORIGIN));
  const found: Readonly<Record<string, readonly (MockElement | URL)[]>> = {
    'a[href]': links,
    '[data-database], [data-package]': parts,
    '.zipcodekit-choice': choices,
    '.zipcodekit-name': [label],
  };
  runInNewContext(SCRIPT, {
    location,
    document: {
      querySelectorAll: (selector: string) => found[selector],
      createElement: () => new MockElement(),
    },
    history: {
      state: {},
      replaceState(_: object, __: string, hash: string) {
        location.hash = hash;
      },
    },
    scrollBy() {},
    addEventListener(_: 'hashchange', listener: () => void) {
      listeners.push(listener);
    },
  });
  const inputs = choices.map(choice => choice.inputs());
  return {
    label,
    links: () => links.map(({ href }) => href.replace(ORIGIN, '')),
    hash: () => location.hash,
    /** The database of each part that shows, and of each selector: one when all agree. */
    shown: () => [
      ...new Set([
        ...parts
          .filter(({ hidden }) => !hidden)
          .map(({ dataset }) => dataset['database'] ?? dataset['package']),
        ...inputs.map(
          selector => selector.find(({ checked }) => checked)?.value,
        ),
      ]),
    ],
    goTo(hash: string) {
      location.hash = hash;
      for (const listener of listeners) {
        listener();
      }
    },
    choose(name: string, selector: number) {
      inputs[selector]?.find(({ value }) => value === name)?.onChange();
    },
  };
}

describe('the database selector', () => {
  it('shows the database of the address, in every part and selector', () => {
    const page = open('/oss/zipcodekit/databases#mongodb');
    expect(page.shown()).toEqual(['mongodb']);
    expect(page.label.hidden).toBe(true);
  });

  it('shows PostgreSQL when the address names no database, and changes no link', () => {
    for (const address of [
      '/oss/zipcodekit/client',
      '/oss/zipcodekit#toString',
    ]) {
      const page = open(address, ['/oss/zipcodekit/databases']);
      expect(page.shown()).toEqual(['postgres']);
      expect(page.links()).toEqual(['/oss/zipcodekit/databases']);
    }
  });

  it('follows the address, and stays when it names a section', () => {
    const page = open('/oss/zipcodekit/databases#mysql');
    page.goTo('#mariadb');
    expect(page.shown()).toEqual(['mariadb']);
    page.goTo('#updates');
    expect(page.shown()).toEqual(['mariadb']);
  });

  it('puts a choice in the address, and all other selectors follow', () => {
    const page = open('/oss/zipcodekit/databases');
    page.choose('opensearch', 1);
    expect(page.shown()).toEqual(['opensearch']);
    expect(page.hash()).toBe('#opensearch');
  });

  it('goes along to the other pages of Zipcode Kit, and to no others', () => {
    const page = open('/oss/zipcodekit/databases#mysql', [
      '/oss/zipcodekit',
      '/oss/zipcodekit/client',
      '/oss/zipcodekit/client#section',
      '/oss/zipcodekits',
      '/oss/daemonix',
    ]);
    page.choose('mongodb', 0);
    expect(page.links()).toEqual([
      '/oss/zipcodekit#mongodb',
      '/oss/zipcodekit/client#mongodb',
      '/oss/zipcodekit/client#section',
      '/oss/zipcodekits',
      '/oss/daemonix',
    ]);
  });
});

describe('the pages', () => {
  const pages = readdirSync(new URL('pages/', SITE), {
    recursive: true,
    encoding: 'utf8',
  })
    .filter(path => path.endsWith('.md'))
    .map(path => readFileSync(new URL(`pages/${path}`, SITE), 'utf8'));
  const choices = pages.flatMap(page =>
    page.split('<div class="zipcodekit-choice">').slice(1),
  );

  it('have a part for every database in every choice', () => {
    expect(choices.length).toBeGreaterThan(0);
    for (const choice of choices) {
      expect(
        Array.from(
          choice.matchAll(/data-database="(?<name>\w+)"/gu),
          match => match.groups?.['name'],
        ),
      ).toEqual(DATABASES);
    }
  });

  it('name no database package outside of a choice', () => {
    for (const page of pages) {
      const same = page.replaceAll(
        /<div class="zipcodekit-choice">[\s\S]*?<\/div>\n\n<\/div>/gu,
        '',
      );
      expect(same).not.toMatch(
        /@zipcodekit\/(?:elastic|maria|mongo|my|open|post)/u,
      );
    }
  });
});
