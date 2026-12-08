import * as React from 'react';
import {
  Button,
  EmptyState,
  EmptyStateActions,
  EmptyStateBody,
  EmptyStateFooter,
  PageSection,
  Stack,
  StackItem,
} from '@patternfly/react-core';
import { ExclamationTriangleIcon } from '@patternfly/react-icons/dist/js/icons/exclamation-triangle-icon';
import { Trans } from 'react-i18next';
import { useTranslation } from '../../hooks/useTranslation';
import { type TFunction } from 'i18next';
import { ROUTE, useNavigate } from '../../hooks/useNavigate';

interface DetailsNotFoundProps {
  kind: string;
  id: string;
}

const getKindMsgs = (t: TFunction, kind: string, id: string) => {
  switch (kind) {
    case 'Fleets':
      return {
        title: t('Fleet not found'),
        msg: (
          <Trans t={t} values={{ id }}>
            We could not find the fleet with id <strong>{'{{id}}'}</strong>
          </Trans>
        ),
      };
    case 'Devices':
      return {
        title: t('Device not found'),
        msg: (
          <Trans t={t} values={{ id }}>
            We could not find the device with id <strong>{'{{id}}'}</strong>
          </Trans>
        ),
      };
    case 'Repositories':
      return {
        title: t('Repository not found'),
        msg: (
          <Trans t={t} values={{ id }}>
            We could not find the repository with id <strong>{'{{id}}'}</strong>
          </Trans>
        ),
      };
    case 'Enrollment requests':
      return {
        title: t('Onboarding request not found'),
        msg: (
          <Trans t={t} values={{ id }}>
            We could not find the onboarding request with id <strong>{'{{id}}'}</strong>
          </Trans>
        ),
      };
    case 'Approval policies':
      return {
        title: t('Approval policy not found'),
        msg: (
          <Trans t={t} values={{ id }}>
            We could not find the approval policy with id <strong>{'{{id}}'}</strong>
          </Trans>
        ),
      };
    case 'Certificates':
      return {
        title: t('Certificate not found'),
        msg: (
          <Trans t={t} values={{ id }}>
            We could not find the certificate with id <strong>{'{{id}}'}</strong>
          </Trans>
        ),
      };
    default:
      return {
        title: kind.toLowerCase(),
        msg: '',
      };
  }
};

const DetailsNotFound = ({ kind, id }: DetailsNotFoundProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const tryAgain = () => {
    navigate(0);
  };

  const { title, msg } = getKindMsgs(t, kind, id);

  return (
    <PageSection hasBodyWrapper={false}>
      <EmptyState headingLevel="h1" icon={ExclamationTriangleIcon} titleText={title} variant="full">
        <EmptyStateBody>
          <Stack>
            <StackItem>{msg}</StackItem>
            <StackItem>
              <small>{t('This page will continue to attempt to fetch the details')}</small>
            </StackItem>
          </Stack>
        </EmptyStateBody>
        <EmptyStateFooter>
          <EmptyStateActions>
            <Button variant="primary" onClick={() => navigate(ROUTE.ROOT)}>
              {t('Take me home')}
            </Button>
          </EmptyStateActions>
          <EmptyStateActions>
            <Button variant="link" onClick={tryAgain}>
              {t('Try refreshing manually')}
            </Button>
          </EmptyStateActions>
        </EmptyStateFooter>
      </EmptyState>
    </PageSection>
  );
};

export default DetailsNotFound;
