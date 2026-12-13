import * as React from 'react';
import { CodeBlock, CodeBlockCode, ExpandableSection, FormGroup, Stack, StackItem } from '@patternfly/react-core';
import { type FormikErrors } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import FlightCtlForm from '../../../form/FlightCtlForm';
import LabelsField from '../../../form/LabelsField';
import SwitchField from '../../../form/SwitchField';
import TextAreaField from '../../../form/TextAreaField';
import TextListField from '../../../form/TextListField';
import { type ApprovalPolicyFormValues } from '../utils';

export const matchingStepId = 'matching';

export const isMatchingStepValid = (errors: FormikErrors<ApprovalPolicyFormValues>) =>
  !errors.matchExpression && !errors.deviceLabels && !errors.allowedIncomingLabels;

const exampleExpression = `systemInfo.architecture == "amd64" && systemInfo.operatingSystem in ["rhel", "centos"]`;

const MatchingExpressionHelp = () => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = React.useState(false);

  return (
    <ExpandableSection
      toggleText={isExpanded ? t('Hide expression help') : t('How match expressions work')}
      isExpanded={isExpanded}
      onToggle={(_, expanded) => setIsExpanded(expanded)}
    >
      <Stack hasGutter>
        <StackItem>
          {t(
            'The expression is evaluated against the system information reported in the onboarding request, available as {{variable}}. Fields use their API names, for example {{field}}.',
            { variable: 'systemInfo', field: 'systemInfo.architecture' },
          )}
        </StackItem>
        <StackItem>
          {t(
            'Only these forms are supported: the literals true or false, a field compared with ==, a field tested with in against a list of values, and any of these joined with &&. The value types must match the field type.',
          )}
        </StackItem>
        <StackItem>
          {t(
            'If a referenced field is not reported, the expression cannot be evaluated: this policy does not match and the request stays pending for manual review.',
          )}
        </StackItem>
        <StackItem>
          {t(
            'A request is approved automatically only when exactly one policy matches it, so keep the expressions of policies that share a certificate disjoint.',
          )}
        </StackItem>
        <StackItem>
          {t(
            'Trust: system information in the expression is reported by the device and is not verified by the server. Turn on TPM verification below if a request must prove the device identity. The certificate used to enroll is known to the server and cannot be forged by the device.',
          )}
        </StackItem>
        <StackItem>
          <CodeBlock>
            <CodeBlockCode>{exampleExpression}</CodeBlockCode>
          </CodeBlock>
        </StackItem>
      </Stack>
    </ExpandableSection>
  );
};

const MatchingStep = () => {
  const { t } = useTranslation();

  return (
    <FlightCtlForm>
      <FormGroup label={t('Matching expression')} isRequired>
        <TextAreaField
          name="matchExpression"
          isRequired
          aria-label={t('Matching expression')}
          placeholder="true"
          spellCheck={false}
          minHeight="6rem"
          helperText={t('Requests whose reported system information satisfies this expression qualify for approval.')}
        />
        <MatchingExpressionHelp />
      </FormGroup>
      <SwitchField
        name="requireTPMVerification"
        label={t('Require TPM verification')}
        helperText={t(
          'Only server-verified TPM evidence satisfies this requirement. It is separate from the reported device identifiers.',
        )}
      />
      <FormGroup label={t('Fixed device labels')}>
        <LabelsField
          name="deviceLabels"
          addButtonText={t('Add label')}
          helperText={t('Add fixed key-value labels. Fixed values override conflicting reported values.')}
        />
      </FormGroup>
      <FormGroup label={t('Allowed incoming label keys')}>
        <TextListField
          isReadOnly={false}
          name="allowedIncomingLabels"
          addButtonText={t('Add label key')}
          helperText={t('Optional. Add keys from device-reported labels. Other reported keys are dropped.')}
        />
      </FormGroup>
    </FlightCtlForm>
  );
};

export default MatchingStep;
