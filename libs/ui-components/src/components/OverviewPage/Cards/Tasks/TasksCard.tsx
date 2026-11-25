import * as React from 'react';
import {
  Bullseye,
  CardBody,
  CardTitle,
  Content,
  ContentVariants,
  List,
  ListItem,
  Spinner,
  Split,
  SplitItem,
} from '@patternfly/react-core';
import { useTranslation } from '../../../../hooks/useTranslation';
import { usePendingEnrollmentRequestsCount } from '../../../../hooks/usePendingEnrollmentRequestsCount';
import { Link, ROUTE } from '../../../../hooks/useNavigate';
import ErrorAlert from '../../../ErrorAlert/ErrorAlert';
import DetailsPageCard from '../../../DetailsPage/DetailsPageCard';

const TasksCard = () => {
  const { t } = useTranslation();

  const [pendingErCount, loading, error] = usePendingEnrollmentRequestsCount();

  let content: React.ReactNode;
  if (loading) {
    content = (
      <Bullseye>
        <Spinner />
      </Bullseye>
    );
  } else if (error) {
    content = <ErrorAlert error={error} />;
  } else {
    if (pendingErCount) {
      content = (
        <List>
          <ListItem>
            <Split hasGutter>
              <SplitItem isFilled>
                {t('{{ count }} onboarding requests need review', { count: pendingErCount })}
              </SplitItem>
              <SplitItem>
                <Link to={ROUTE.DEVICES} query="tab=onboarding&erSt=Pending">
                  {t('Review onboarding requests', { count: pendingErCount })}
                </Link>
              </SplitItem>
            </Split>
          </ListItem>
        </List>
      );
    } else {
      content = (
        <Bullseye>
          <Content component={ContentVariants.small}>{t('All good!')}</Content>
        </Bullseye>
      );
    }
  }

  return (
    <DetailsPageCard>
      <CardTitle>{t('Tasks')}</CardTitle>
      <CardBody>{content}</CardBody>
    </DetailsPageCard>
  );
};

export default TasksCard;
