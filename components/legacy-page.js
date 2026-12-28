import LegacyScript from './legacy-script';

export default function LegacyPage({ html, className, script, module = false }) {
  return (
    <>
      <div className={className} dangerouslySetInnerHTML={{ __html: html }} />
      {script ? <LegacyScript src={script} type={module ? 'module' : 'text/javascript'} /> : null}
    </>
  );
}
