import content from "../../public/assets/verm_terms.md?raw";
import { simple as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute("Terms and Conditions");

import { LegalDocument } from '../components/LegalDocument';

const Terms = () => (
  <LegalDocument
    content={content}
    title="Terms and Conditions"
    sectionHeaders={[
      'Interpretation and Definitions',
      'Acknowledgment',
      'Use of the Website',
      'Assumption of Risk and Liability',
      'Governing Law and Jurisdiction',
      'Inscription Service',
      'Links to Other Websites',
      'Termination',
      'Limitation of Liability',
      '"AS IS" and "AS AVAILABLE" Disclaimer',
      'Governing Law',
      'Disputes Resolution',
      'For European Union (EU) Users',
      'United States Legal Compliance',
      'Severability and Waiver',
      'Translation Interpretation',
      'Changes to These Terms and Conditions',
      'Contact Us',
    ]}
    subHeaders={[
      'Interpretation',
      'Definitions',
      'Severability',
      'Waiver',
    ]}
  />
);

export default Terms;
