// Checks the further pages of site/: every folder of pages/ but overview/. A page of the type
// content is checked. The types install, compare and changelog are refused until their rules
// are added here. See site.mts.

import { markdownProblems } from './site-markdown.mts';
import { pageTextProblems } from './site-page.mts';
import {
  fieldProblems,
  pageProblems,
  publicOf,
  readYaml,
} from './site-parts.mts';
import type { Files } from './site-parts.mts';
import { Content } from './site-schema.mts';

const FURTHER = /^pages\/(?<name>[^/]+)\//u;
const TEXT = 'page.md';

/** The names of the folders of the further pages. */
export function furtherPages(files: Files): readonly string[] {
  const names = [...files.keys()].flatMap(
    path => FURTHER.exec(path)?.groups?.['name'] ?? [],
  );
  return [...new Set(names)].filter(name => name !== 'overview');
}

/** The files that a further page needs and does not have. */
export function missingFiles(files: Files): readonly string[] {
  return furtherPages(files).flatMap(name =>
    ['page.yaml', TEXT]
      .filter(file => !files.has(`pages/${name}/${file}`))
      .map(file => `pages/${name}/${file}: a page of text needs this file.`),
  );
}

/** Why the pages that project.yaml names and the folders are not the same. */
export function nameProblems(
  named: readonly string[],
  files: Files,
): readonly string[] {
  const folders = furtherPages(files);
  return [
    ...named
      .filter(name => !folders.includes(name))
      .map(name => `project.yaml: pages names ${name}, which has no folder.`),
    ...folders
      .filter(name => !named.includes(name))
      .map(name => `pages/${name}/: the page is not in pages of project.yaml.`),
  ];
}

function onePageProblems(files: Files, name: string): readonly string[] {
  const folder = `pages/${name}/`;
  const source = `${folder}page.yaml`;
  const text = files.get(folder + TEXT) ?? '';
  const { value, problems } = readYaml(
    Content,
    files.get(source) ?? '',
    source,
  );
  return [
    ...problems,
    ...(value === undefined
      ? []
      : [
          ...fieldProblems(value.label, source),
          ...pageProblems(value, files, { folder, text: TEXT }),
        ]),
    ...markdownProblems(
      text,
      folder + TEXT,
      publicOf(files, `${folder}public/`),
    ),
    ...pageTextProblems(text, folder + TEXT),
  ];
}

/** The problems of what the further pages hold. */
export function furtherPageProblems(files: Files): readonly string[] {
  return furtherPages(files).flatMap(name => onePageProblems(files, name));
}
