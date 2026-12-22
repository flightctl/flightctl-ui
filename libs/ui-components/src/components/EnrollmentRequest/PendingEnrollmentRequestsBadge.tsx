import * as React from 'react';
import { Badge, TabsContext } from '@patternfly/react-core';

import { useTranslation } from '../../hooks/useTranslation';
import { usePendingEnrollmentRequestsCount } from '../../hooks/usePendingEnrollmentRequestsCount';
import WithTooltip from '../common/WithTooltip';

const PendingEnrollmentRequestsBadge = () => {
  const { t } = useTranslation();
  const [count] = usePendingEnrollmentRequestsCount();
  // Tabs measure the current tab's underline only when the active tab changes. The badge appears once the
  // count loads, so the underline must be measured again. Outside of tabs, this is a no-op.
  const { setAccentStyles } = React.useContext(TabsContext);
  React.useEffect(() => {
    setAccentStyles?.();
  }, [count, setAccentStyles]);

  if (count === 0) {
    return null;
  }

  const text = t('{{ count }} onboarding requests need review', { count });
  return (
    <Badge className="fctl-pending-ers-badge pf-v6-u-ml-md" screenReaderText={text}>
      <WithTooltip showTooltip content={text}>
        <span>{count}</span>
      </WithTooltip>
    </Badge>
  );
};

export default PendingEnrollmentRequestsBadge;
