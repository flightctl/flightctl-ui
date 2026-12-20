import * as React from 'react';
import {
  ClipboardCopy,
  Content,
  DescriptionList,
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  ExpandableSection,
  FormGroup,
} from '@patternfly/react-core';
import { type FormikErrors } from 'formik';

import { useTranslation } from '../../../../hooks/useTranslation';
import CheckboxField from '../../../form/CheckboxField';
import FlightCtlForm from '../../../form/FlightCtlForm';
import LabelsField from '../../../form/LabelsField';
import SwitchField from '../../../form/SwitchField';
import TextAreaField from '../../../form/TextAreaField';
import TextListField from '../../../form/TextListField';
import { type ApprovalPolicyFormValues } from '../utils';

import './MatchingStep.css';

export const matchingStepId = 'matching';

export const isMatchingStepValid = (errors: FormikErrors<ApprovalPolicyFormValues>) =>
  !errors.matchExpression && !errors.deviceLabels && !errors.allowedIncomingLabels;

const UUIDS = '["550e8400-e29b-41d4-a716-446655440000", "550e8400-e29b-41d4-a716-446655440001"]';

/**
 * The examples follow the layout of the design, using only the syntax the server accepts:
 * a `systemInfo` field compared with `==` or `in`, joined with `&&`.
 */
const MatchingExpressionExamples = () => {
  const { t } = useTranslation();
  const examples = [
    { label: t('Match one serial number'), expression: 'systemInfo.customInfo.serial == "N-1042"' },
    { label: t('Match one product serial'), expression: 'systemInfo.productSerial == "WH-1042"' },
    { label: t('Match any of several product UUIDs'), expression: `systemInfo.productUuid in ${UUIDS}` },
    {
      label: t('Match both a product serial and a UUID group'),
      expression: `systemInfo.productSerial == "WH-1042" && systemInfo.productUuid in ${UUIDS}`,
    },
    {
      label: t('Match any of several product serials'),
      expression: 'systemInfo.productSerial in ["WEST-1042", "EAST-1042"]',
    },
  ];

  return (
    <ExpandableSection toggleTextCollapsed={t('Show examples')} toggleTextExpanded={t('Hide examples')}>
      <div className="fctl-matching-examples">
        <Content component="p" className="pf-v6-u-mb-md">
          {t(
            'Compare a reported field with a value using ==, or with a list of values using in, and combine conditions with &&. Comparisons are case-sensitive. ||, !=, has(), string functions such as startsWith, and regular expressions are not supported. If a referenced field is not reported, the policy does not match. A request is approved automatically only when exactly one policy matches it.',
          )}
        </Content>
        <DescriptionList isCompact orientation={{ md: 'horizontal' }} horizontalTermWidthModifier={{ md: '12rem' }}>
          {examples.map(({ label, expression }) => (
            <DescriptionListGroup key={expression}>
              <DescriptionListTerm>{label}</DescriptionListTerm>
              <DescriptionListDescription>
                <ClipboardCopy
                  variant="inline-compact"
                  isReadOnly
                  isCode
                  hoverTip={t('Copy expression')}
                  clickTip={t('Copied')}
                  copyAriaLabel={t('Copy example: {{label}}', { label })}
                >
                  {expression}
                </ClipboardCopy>
              </DescriptionListDescription>
            </DescriptionListGroup>
          ))}
        </DescriptionList>
      </div>
    </ExpandableSection>
  );
};

const MatchingStep = ({ isEdit }: { isEdit: boolean }) => {
  const { t } = useTranslation();

  return (
    <FlightCtlForm>
      <FormGroup label={t('Matching expression')} isRequired>
        <TextAreaField
          name="matchExpression"
          isRequired
          aria-label={t('Matching expression')}
          placeholder='systemInfo.productSerial in ["WEST-1042", "WEST-1043"]'
          spellCheck={false}
          minHeight="6rem"
          helperText={t(
            'Match reported serial, product serial, or product UUID. Comparisons are case-sensitive and these identifiers are not TPM-attested.',
          )}
        />
        <MatchingExpressionExamples />
      </FormGroup>
      <CheckboxField
        name="requireTPMVerification"
        label={t('Require TPM verification')}
        description={t(
          'Only server-verified TPM evidence satisfies this requirement. It is separate from the reported device identifiers above.',
        )}
      />
      <FormGroup label={t('Fixed device labels')}>
        <LabelsField
          name="deviceLabels"
          addButtonText={t('Add label')}
          helperText={t(
            'These labels are applied to automatically approved devices. They override device-reported labels with the same key.',
          )}
        />
      </FormGroup>
      <FormGroup label={t('Allowed incoming label keys')}>
        <TextListField
          isReadOnly={false}
          name="allowedIncomingLabels"
          addButtonText={t('Add key')}
          helperText={t(
            'Choose which device-reported labels to keep on automatically approved devices. Other device-reported labels are discarded.',
          )}
        />
      </FormGroup>
      <SwitchField
        name="enabled"
        label={t('Enable this policy')}
        helperText={
          isEdit
            ? t('Changes take effect when you save the policy.')
            : t('When enabled, this policy can automatically approve new requests that match its rules.')
        }
      />
    </FlightCtlForm>
  );
};

export default MatchingStep;
