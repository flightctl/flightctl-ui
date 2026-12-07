import * as React from 'react';
import { Alert, Spinner } from '@patternfly/react-core';

import { Link, ROUTE } from '../../hooks/useNavigate';
import { useTranslation } from '../../hooks/useTranslation';
import { type UsedByPoliciesState } from '../../utils/status/certificatePolicyJoin';

type UsedByPoliciesDisplayProps = {
  state: UsedByPoliciesState;
  /** When false, ready empty renders blank (table cells). When true, ready empty renders "None". */
  emptyAsNone?: boolean;
  linkNames?: boolean;
};

const UsedByPoliciesDisplay = ({ state, emptyAsNone = false, linkNames = false }: UsedByPoliciesDisplayProps) => {
  const { t } = useTranslation();

  switch (state.status) {
    case 'loading':
      return <Spinner size="md" aria-label={t('Loading')} />;
    case 'unavailable':
      return t('Not available');
    case 'error':
      return <Alert isInline isPlain variant="danger" title={t('Failed to load')} />;
    case 'ready':
      if (state.names.length === 0) {
        return emptyAsNone ? t('None') : '';
      }
      if (!linkNames) {
        return state.names.join(', ');
      }
      return (
        <>
          {state.names.map((policyName, index) => (
            <React.Fragment key={policyName}>
              {index > 0 && ', '}
              <Link to={{ route: ROUTE.APPROVAL_POLICY_DETAILS, postfix: policyName }}>{policyName}</Link>
            </React.Fragment>
          ))}
        </>
      );
  }
};

export default UsedByPoliciesDisplay;
