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

const MatchExpressionHelp = () => {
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
      <FormGroup label={t('Match expression')} isRequired>
        <TextAreaField
          name="matchExpression"
          aria-label={t('Match expression')}
          placeholder="true"
          spellCheck={false}
          minHeight="6rem"
          helperText={t('Requests whose reported system information satisfies this expression qualify for approval.')}
        />
        <MatchExpressionHelp />
      </FormGroup>
      <SwitchField
        name="requireTPMVerification"
        label={t('TPM verification required')}
        helperText={t(
          'When on, a request only qualifies if the server has verified the device TPM identity. Values the device merely reports are not enough.',
        )}
      />
      <FormGroup label={t('Device labels')}>
        <LabelsField
          name="deviceLabels"
          addButtonText={t('Add label')}
          helperText={t(
            'Static labels assigned to every device approved by this policy. They take precedence over labels sent by the device.',
          )}
        />
      </FormGroup>
      <FormGroup label={t('Allowed incoming labels')}>
        <TextListField
          isReadOnly={false}
          name="allowedIncomingLabels"
          addButtonText={t('Add label key')}
          helperText={t(
            'Exact label keys that a device may add to its static labels when it enrolls. Any other label sent by the device is ignored.',
          )}
        />
      </FormGroup>
    </FlightCtlForm>
  );
};

export default MatchingStep;
