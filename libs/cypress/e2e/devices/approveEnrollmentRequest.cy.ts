import { DevicesPage } from '../../pages/DevicesPage';
import { ApproveEnrollmentRequestModalPage } from '../../pages/ApproveEnrollmentRequestModalPage';

let devicesPage: DevicesPage;
let approveERModalPage: ApproveEnrollmentRequestModalPage;
const FIRST_PENDING_ENROLLMENT_REQUEST_NAME = 'a021622d8633782719874da4052f957faa742fc7050026748bc79065c8819d139';

describe('Enrollment requests approval', () => {
  beforeEach(() => {
    cy.loadApiInterceptors();
  });

  beforeEach(() => {
    DevicesPage.visit();
    devicesPage = new DevicesPage();
  });

  it('Pending enrollment requests can be approved', () => {
    // Make the "approve enrollment request" modal appear
    devicesPage.firstEnrollmentRequestKebabMenu.click();
    devicesPage.enrollmentRequestKebabMenuAction('Approve').click();

    // Validate that the enrollment request details shown are correct
    approveERModalPage = new ApproveEnrollmentRequestModalPage();
    approveERModalPage.modalTitle.should('contain.text', 'Approve onboarding request');
    approveERModalPage.deviceName.should('contain.text', FIRST_PENDING_ENROLLMENT_REQUEST_NAME);

    // Define a new label. Format guidance is a placeholder, not an input value.
    approveERModalPage.addNewLabelButton.click();
    approveERModalPage.newLabelField
      .should('have.value', '')
      .and('have.attr', 'placeholder', 'key=value')
      .type('this-is-a-test=yes');

    // Fill in the rest of the form
    approveERModalPage.deviceAliasField.type('new-device');

    // Submit and verify that the modal closes without an error
    approveERModalPage.approveSubmitButton.should('be.enabled').click();
    approveERModalPage.body.should('not.exist');

    // NOTE: The ER will still appear in the device list as such.
    // To mock it properly, we'd need to remove it from the ER list, and add its equivalent item to the Device list.
  });

  it('Pending enrollment request filters reset pagination', () => {
    cy.wait('@all-enrollment-requests');

    devicesPage.pendingEnrollmentRequestsNextPage.click();
    cy.wait('@all-enrollment-requests');
    devicesPage.firstEnrollmentRequestRow.scrollIntoView().should('be.visible');
    devicesPage.pendingEnrollmentRequestsNextPage.should('be.disabled');

    devicesPage.enrollmentRequestSearchInput.type(FIRST_PENDING_ENROLLMENT_REQUEST_NAME);
    cy.wait('@all-enrollment-requests');
    devicesPage.firstEnrollmentRequestDetailsLink.should('be.visible').click();
    cy.url().should('include', `/enrollmentrequests/${FIRST_PENDING_ENROLLMENT_REQUEST_NAME}`);
  });

  it('Pending enrollment requests section remains visible while clearing an empty search result', () => {
    cy.wait('@all-enrollment-requests');
    devicesPage.firstEnrollmentRequestRow.should('be.visible');

    devicesPage.enrollmentRequestSearchInput.type('fake');
    cy.wait('@all-enrollment-requests');
    devicesPage.pendingEnrollmentRequestsNoResults.should('be.visible');
    devicesPage.firstEnrollmentRequestRow.should('not.exist');

    devicesPage.enrollmentRequestSearchInput.clear();
    // Status filter stays active (erSt=Pending), so the list uses table loading — not the
    // unfiltered full-page spinner (pending-enrollment-requests-loading).
    devicesPage.pendingEnrollmentRequestsSection.should('be.visible');

    cy.wait('@all-enrollment-requests');
    devicesPage.firstEnrollmentRequestRow.scrollIntoView().should('be.visible');
  });
});
