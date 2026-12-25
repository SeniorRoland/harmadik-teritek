export interface ModelCredit { name: string; author: string; url: string; license: string; licenseFile: string; changes: string }
export interface Credits { models: ModelCredit[]; textures: string[]; sounds: string[] }

const cells = (line: string) => line.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim().replaceAll('\\|', '|'));

/** A Készítők oldal az ASSETS.md táblázataiból készül, így nem tud eltérni tőle. */
export function parseCredits(markdown: string): Credits {
  const credits: Credits = { models: [], textures: [], sounds: [] };
  for (const line of markdown.split('\n')) {
    if (!line.startsWith('|')) continue;
    const row = cells(line);
    if (/^`[\w-]+\.glb`$/.test(row[0]!) && row.length === 7) {
      const [, name, source, author, license, , changes] = row as [string, string, string, string, string, string, string];
      const link = /^\[(.+)\]\(public\/(.+)\)$/.exec(license);
      credits.models.push({
        name: name.replace(/( \(\d+×\)|, kb\. .*)$/, ''), author: author.replace('|', ' | ').replace(/ \| /, ' '), url: source.startsWith('https:') ? source : '',
        license: link?.[1] ?? license, licenseFile: link?.[2] ?? '', changes,
      });
    } else if (row[0]!.startsWith('`public/') && row[4] && row[4] !== '–') {
      (row[0]!.startsWith('`public/audio') ? credits.sounds : credits.textures).push(row[4]);
    }
  }
  return credits;
}
