import { readFileSync } from "node:fs";
import { list, object, oneOf, text } from "./check.ts";
import { type Html, html, link } from "./html.ts";
import { type Page, badge } from "./layout.ts";

const VERDICTS = ["known malicious", "looks similar", "unknown", "official", "ordinary", "not published"] as const;

interface Finding {
  name: string;
  verdict: (typeof VERDICTS)[number];
  reasons: string[];
}

/** Reads the output of "impostorwatch scan --json". */
export function read(json: unknown): Finding[] {
  return list(json, "the results").map((item) => {
    const from = object(item, "a result");
    return {
      name: text(from, "name"),
      verdict: oneOf(from, "verdict", VERDICTS),
      reasons: list(from.reasons ?? [], "reasons").map(String),
    };
  });
}

function data(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), "utf8"));
}

/** Names that a person looked at and agreed to publish, in file order. */
export function readReviewed(json: unknown): string[] {
  return list(object(json, "reviewed.json").names, "names").map(String);
}

/**
 * A reviewed name that matches nothing stays hidden, so say so while building.
 * Warn only: a package can also disappear from npm, and that must not stop
 * the build.
 */
function warnAboutReviewed(reviewed: string[], findings: Finding[]): void {
  const similar = new Set(findings.filter((f) => f.verdict === "looks similar").map((f) => f.name));
  const seen = new Set<string>();
  for (const name of reviewed) {
    if (seen.has(name)) {
      console.warn(`Warning: reviewed.json lists "${name}" more than once.`);
    } else {
      seen.add(name);
      if (!similar.has(name)) {
        console.warn(`Warning: reviewed.json lists "${name}", but it is not in the results as "looks similar".`);
      }
    }
  }
}

export function pages(findings: Finding[], reviewed: Iterable<string> = readReviewed(data("reviewed.json"))): Page[] {
  const names = [...reviewed];
  warnAboutReviewed(names, findings);
  return [
    { path: "index.html", title: "Packages that imitate Stellar packages", body: index(findings, new Set(names)) },
    { path: "official.html", title: "Official packages", body: official() },
    { path: "method.html", title: "What the results mean", body: method() },
  ];
}

function index(findings: Finding[], reviewed: Set<string>): Html {
  const malicious = findings.filter((f) => f.verdict === "known malicious");
  const similar = findings.filter((f) => f.verdict === "looks similar");
  const shown = similar.filter((f) => reviewed.has(f.name));
  const waiting = similar.length - shown.length;
  const failed = findings.filter((f) => f.verdict === "unknown").length;

  return html`<p>Some packages have names that are almost the same as the official ones. Installing the wrong one can put harmful code on your computer. Compare the name letter by letter with the <a href="official.html">official list</a>.</p>
${failed > 0 && html`<p class="notice">${badge("unsure", "Not complete.")} ${failed} ${failed === 1 ? "name" : "names"} could not be checked this time.</p>
`}<h2>Listed as malware</h2>
<p>A public security database lists these packages as malware. Do not install them.</p>
${cards(malicious, html`<p>${badge("look", "Known malicious")}</p>`, "None were found in this scan. New ones can appear at any time.")}
<h2>Names that look similar</h2>
<p>This is about the name only. It is not an accusation, and many of these packages are honest work.</p>
${cards(shown, html`<p>${badge("unsure", "Looks similar")}</p>`, "None to show.")}
${waiting > 0 && html`<p>${waiting} more ${waiting === 1 ? "name is" : "names are"} waiting for a person to look. We do not publish a name before that.</p>
`}`;
}

/** Names are plain text. A link would make it easier to install the package. */
function cards(findings: Finding[], label: Html, none: string): Html {
  if (findings.length === 0) return html`<p>${none}</p>`;
  return html`<ul class="cards">
${findings.map((f) => html`<li>
<h3><code>${f.name}</code></h3>
${label}
<ul>
${f.reasons.map((r) => html`<li>${r}</li>
`)}</ul>
</li>
`)}</ul>`;
}

function official(): Html {
  const packages = list(object(data("sample/official.json"), "official.json").packages, "packages").map((p) => object(p, "a package"));
  return html`<p>This is the list that every other name is compared with. Each entry links to the place that shows it is official.</p>
<div data-search="This name is not on the list. The list may be incomplete, so check the project's own website." hidden>
<label for="search">Package name</label>
<input id="search" type="search" autocomplete="off" spellcheck="false">
<p role="status"></p>
</div>
<ul class="cards">
${packages.map((p) => {
  const name = text(p, "name");
  const command = `npm install ${name}`;
  return html`<li data-words="${name}">
<h2><code>${name}</code></h2>
<p><code>${command}</code> <button type="button" data-copy="${command}" hidden>Copy</button> <span role="status"></span></p>
<p>${link(text(p, "source"), "Source")}</p>
</li>
`;
})}</ul>`;
}

function method(): Html {
  return html`<h2>${badge("look", "Known malicious")}</h2>
<p>The public database OSV lists the package as malware. We repeat what it says and give its number.</p>
<h2>${badge("unsure", "Looks similar")}</h2>
<p>The name could be mistaken for an official one, for example because one letter is missing. We do not know what the package does or what its author wants.</p>
<h2>If your package is listed</h2>
<p>Use “Something is wrong here” at the bottom of any page. Tell us what the package is for. We correct mistakes and say that we made them.</p>`;
}
