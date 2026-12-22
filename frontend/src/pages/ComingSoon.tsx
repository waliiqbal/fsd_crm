import { Empty, PageHead } from '../components/ui';
import { BUSINESS_NAMES, useSession } from '../lib/session';

export function ComingSoon() {
  const { business } = useSession();
  const [en, ur] = BUSINESS_NAMES[business];
  return (
    <div className="stack">
      <PageHead en={en} ur={ur} />
      <div className="panel"><Empty>This part is not built yet. It comes in a later phase.</Empty></div>
    </div>
  );
}
