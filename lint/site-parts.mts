// What the checks of site/ share: the files of the folder, a YAML file with its schema, and the
// rules that every page.yaml keeps. See site.mts.

import { parseDocument } from 'yaml';
import { z } from 'zod';
import { inlineProblems, isAddress, sectionIds } from './site-markdown.mts';
import type { PublicFiles } from './site-markdown.mts';
import { labelProblems, pageLineProblems } from './site-page.mts';

/** The files of the folder, by their path inside it, each with its text. */
export type Files = ReadonlyMap<string, string>;

/** The files under a folder, by their path inside it. */
export function publicOf(files: Files, folder: string): PublicFiles {
  return new Map(
    [...files]
      .filter(([path]) => path.startsWith(folder))
      .map(([path, text]) => [path.slice(folder.length), text]),
  );
}

export function loadProblems(
  value: {
    readonly scripts?: readonly string[] | undefined;
    readonly styles?: readonly string[] | undefined;
  },
  files: PublicFiles,
  source: string,
): readonly string[] {
  return [...(value.scripts ?? []), ...(value.styles ?? [])]
    .filter(path => !isAddress(path) && !files.has(path))
    .map(path => `${source}: names ${path}, which is not in public/.`);
}

/** The value of a YAML file checked against its schema, or its problems. */
export function readYaml<T>(
  schema: z.ZodType<T>,
  text: string,
  source: string,
): { readonly value?: T; readonly problems: readonly string[] } {
  const document = parseDocument(text);
  if (document.errors.length > 0) {
    return {
      problems: document.errors.map(error => `${source}: ${error.message}`),
    };
  }
  const read = schema.safeParse(document.toJS());
  return read.success
    ? { value: read.data, problems: [] }
    : { problems: [`${source}:\n${z.prettifyError(read.error)}`] };
}

/** The problems of a text field of YAML, as Markdown and on the built page. */
export function fieldProblems(
  text: string | undefined,
  source: string,
): readonly string[] {
  return text === undefined
    ? []
    : [...inlineProblems(text, source), ...pageLineProblems(text, source)];
}

/** Where the files of one page are. */
export interface PagePlace {
  /** The folder of the page, with a / at its end: `pages/overview/`. */
  readonly folder: string;
  /** The Markdown file that holds its sections. */
  readonly text: string;
}

/** The fields that every page.yaml may have, as site-schema.mts reads them. */
interface PageFields {
  readonly scripts?: readonly string[] | undefined;
  readonly styles?: readonly string[] | undefined;
  readonly hero?:
    | {
        readonly title: string;
        readonly lead: string;
        readonly said?: string | undefined;
        readonly after?: string | undefined;
        readonly actions?: readonly { readonly text: string }[] | undefined;
        readonly contents?:
          | readonly {
              readonly id: string;
              readonly label?: string | undefined;
            }[]
          | undefined;
      }
    | undefined;
}

/** The problems of the links from the top of the page to its sections. */
function contentsProblems(
  contents: readonly Readonly<{ id: string; label?: string | undefined }>[],
  files: Files,
  { folder, text }: PagePlace,
): readonly string[] {
  const ids = sectionIds(files.get(folder + text) ?? '');
  return contents
    .filter(item => item.label === undefined && !ids.includes(item.id))
    .map(
      item =>
        `${folder}page.yaml: contents names the section ${item.id}, which ${text} does not have.`,
    );
}

/** The problems of the fields that every page.yaml may have. */
export function pageProblems(
  value: PageFields,
  files: Files,
  place: PagePlace,
): readonly string[] {
  const source = `${place.folder}page.yaml`;
  const { hero } = value;
  const loads = loadProblems(
    value,
    publicOf(files, `${place.folder}public/`),
    source,
  );
  if (hero === undefined) {
    return loads;
  }
  return [
    ...loads,
    ...[hero.title, hero.lead, hero.said, hero.after].flatMap(text =>
      fieldProblems(text, source),
    ),
    ...(hero.actions ?? []).flatMap(({ text }) => labelProblems(text, source)),
    ...contentsProblems(hero.contents ?? [], files, place),
  ];
}
