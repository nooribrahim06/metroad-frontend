import iconIndex from './technologyIconIndex.json';
import playFrameworkIcon from './icons/play-framework.svg?url';

const aliases = {
  'c#': 'csharp',
  'c++': 'cplusplus',
  '.net': 'dotnet',
  'node.js': 'nodejs',
  'next.js': 'nextjs',
  'vue.js': 'vuejs',
  'nuxt.js': 'nuxt',
  'amazon web services (aws)': 'aws',
  'google cloud platform': 'googlecloud',
  'bash/shell (all shells)': 'bash',
  'docker / docker compose': 'docker',
};

// Iconify set names sometimes differ from Stack Overflow's technology slug.
// Keep reviewed brand, ecosystem, and semantic matches here; unrelated search
// hits (for example, WebAssembly for Assembly language) should use category fallback.
const iconByTechnologySlug = {
  datomic: 'material-symbols:database',
  axum: 'devicon:rust',
  'play-framework': 'local:play-framework',
  'managed-hosting': 'material-symbols:cloud',
  ninja: 'material-symbols:build',
  assembly: 'carbon:asm',
  zephyr: 'thesvg-color:zephyr',
  apt: 'logos:debian',
  colocation: 'uix:datacenter',
  'oracle-cloud-infrastructure-oci': 'simple-icons:oracle',
  pacman: 'devicon:archlinux',
  pip: 'logos:pypi',
  'pip-fed5038b': 'logos:pypi',
  winget: 'logos:microsoft',
  ada: 'material-icon-theme:ada',
  gdscript: 'vscode-icons:file-type-gdscript',
  'html-css': ['logos:html-5', 'logos:css-3'],
  mojo: 'material-icon-theme:mojo',
  'objective-c': 'devicon-plain:objectivec',
  sql: 'material-symbols:sql',
  vba: 'vscode-icons:file-type-vba',
  'visual-basic-net': 'devicon:visualbasic',
  cockroachdb: 'simple-icons:cockroachlabs',
  eventstoredb: 'simple-icons:eventstore',
  cargo: 'catppuccin:cargo',
  'rubygems-bundler': 'simple-icons:rubygems',
  lisp: 'simple-icons:commonlisp',
  nix: 'skill-icons:nix-light',
  'bash-shell-all-shells': 'devicon:bash',
  'amazon-dynamodb': 'logos:aws-dynamodb',
  'amazon-redshift': 'logos:aws-redshift',
  bigquery: 'gcp:bigquery',
  'cloud-firestore': 'gcp:firestore',
  'databricks-sql': 'logos:databricks',
  'firebase-realtime-database': 'logos:firebase',
  h2: 'simple-icons:h2database',
  'ibm-db2': 'carbon:ibm-db2',
  'microsoft-access': 'file-icons:microsoft-access',
  tidb: 'simple-icons:tidb',
  'asp-net': 'devicon:dotnetcore',
  'asp-net-core': 'devicon:dotnetcore',
  'docker-docker-compose': 'catppuccin:docker-compose',
  'ruby-on-rails': 'simple-icons:rubyonrails',
  'yii-2': 'devicon:yii',
  'alibaba-cloud': 'simple-icons:alibabacloud',
  'amazon-web-services-aws': 'devicon:amazonwebservices',
  chocolatey: 'simple-icons:chocolatey',
  'fly-io': 'logos:fly-icon',
  hetzner: 'simple-icons:hetzner',
  'hetzner-cloud': 'simple-icons:hetzner',
  'ibm-cloud': 'carbon:ibm-cloud',
  'ibm-cloud-or-watson': 'carbon:ibm-cloud',
  'linode-now-akamai': 'logos:linode',
  make: 'simple-icons:make',
  'maven-build-tool': 'devicon:maven',
  ovh: 'simple-icons:ovh',
  ovhcloud: 'cbi:ovhcloud',
  pythonanywhere: 'simple-icons:pythonanywhere',
  'yandex-cloud': 'simple-icons:yandexcloud',
};

function normalize(value) {
  return String(value || '').trim().toLowerCase().replaceAll(/[^a-z0-9]+/g, '');
}

const iconByNormalizedName = new Map();

for (const setName of ['logos', 'devicon']) {
  for (const iconName of iconIndex[setName]) {
    const normalizedName = normalize(iconName);
    if (!iconByNormalizedName.has(normalizedName)) {
      iconByNormalizedName.set(normalizedName, `${setName}:${iconName}`);
    }
  }

  for (const [alias, definition] of Object.entries(iconIndex[`${setName}Aliases`] || {})) {
    const parent = definition.parent;
    if (parent) iconByNormalizedName.set(normalize(alias), `${setName}:${parent}`);
  }
}

export function normalizeTechnologySlug(slug, name = '') {
  const source = String(slug || '').trim().toLowerCase();
  const candidate = source || String(name).trim().toLowerCase();
  return normalize(aliases[candidate] || candidate);
}

export function technologyIconName(slug, name = '') {
  const candidates = [slug, name].filter(Boolean);
  for (const candidate of candidates) {
    const directIcon = iconByTechnologySlug[String(candidate).trim().toLowerCase()]
      || iconByTechnologySlug[String(candidate).trim().toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')];
    if (directIcon) return directIcon;

    const normalized = normalize(aliases[String(candidate).trim().toLowerCase()] || candidate);
    const iconName = iconByNormalizedName.get(normalized);
    if (iconName) return iconName;
  }
  return null;
}

export function technologyIconUrl(slug, name = '') {
  const resolvedIcon = technologyIconName(slug, name);
  const iconName = Array.isArray(resolvedIcon) ? resolvedIcon[0] : resolvedIcon;
  if (!iconName) return null;
  if (iconName === 'local:play-framework') return playFrameworkIcon;
  const [prefix, namePart] = iconName.split(':');
  return `https://api.iconify.design/${prefix}/${namePart}.svg`;
}
