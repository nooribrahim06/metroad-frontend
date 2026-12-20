import { Icon } from '@iconify/react';
import { Database } from 'lucide-react';
import { TechnologyIcon } from './components/TechnologyIcon';
import logoaws from '@iconify-icons/logos/aws';
import logodatabricksicon from '@iconify-icons/logos/databricks-icon';
import logogiticon from '@iconify-icons/logos/git-icon';
import logogooglecloud from '@iconify-icons/logos/google-cloud';
import logohtml5 from '@iconify-icons/logos/html-5';
import logojava from '@iconify-icons/logos/java';
import logojavascript from '@iconify-icons/logos/javascript';
import logokotlinicon from '@iconify-icons/logos/kotlin-icon';
import logokubernetes from '@iconify-icons/logos/kubernetes';
import logolinuxtux from '@iconify-icons/logos/linux-tux';
import logoazureicon from '@iconify-icons/logos/azure-icon';
import logopostgresql from '@iconify-icons/logos/postgresql';
import logopython from '@iconify-icons/logos/python';
import logoreact from '@iconify-icons/logos/react';
import logosnowflakeicon from '@iconify-icons/logos/snowflake-icon';
import logoswift from '@iconify-icons/logos/swift';
import logoterraformicon from '@iconify-icons/logos/terraform-icon';
import logotypescripticon from '@iconify-icons/logos/typescript-icon';
import logodockericon from '@iconify-icons/logos/docker-icon';

const logos = {
  'Amazon Web Services (AWS)': logoaws,
  'Databricks': logodatabricksicon,
  'Git': logogiticon,
  'Google Cloud': logogooglecloud,
  'HTML/CSS': logohtml5,
  'Java': logojava,
  'JavaScript': logojavascript,
  'Kotlin': logokotlinicon,
  'Kubernetes': logokubernetes,
  'Linux': logolinuxtux,
  'Microsoft Azure': logoazureicon,
  'PostgreSQL': logopostgresql,
  'Python': logopython,
  'React': logoreact,
  'React Native': logoreact,
  'Snowflake': logosnowflakeicon,
  'Swift': logoswift,
  'Terraform': logoterraformicon,
  'TypeScript': logotypescripticon,
  'Docker': logodockericon,
};

export function SkillLogo({ name }) {
  const icon = logos[name];
  return <span className="cc-logo" aria-hidden="true">
    {name === 'SQL' ? <Database color="#2c72ad" /> : icon ? <Icon icon={icon} width={22} height={22} /> : <TechnologyIcon name={name} />}
  </span>;
}
