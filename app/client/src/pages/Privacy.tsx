import content from "../../public/assets/verm_privacy.md?raw";
import { simple as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute("Privacy Policy");

import { LegalDocument } from '../components/LegalDocument';

const Privacy = () => (
  <LegalDocument
    content={content}
    title="Privacy Policy"
    sectionHeaders={[
      'Interpretation and Definitions',
      'Collecting and Using Your Personal Data',
      'Retention of Your Data',
      'Transfer of Your Data',
      'Delete Your Data',
      'Disclosure of Your Data',
      'Security of Your Data',
      'Children\'s Privacy',
      'Links to Other Websites',
      'Blockchain Data',
      'Changes to this Privacy Policy',
      'Contact Us',
    ]}
    subHeaders={[
      'Interpretation',
      'Definitions',
      'Types of Data Collected',
      'Personal Data',
      'Usage Data',
      'Tracking Technologies, Cookies, and Local Storage',
      'Local Storage',
      'Cookies',
      'Analytics Cookies',
      'Web Beacons',
      'Use of Your Data',
      'Business Transactions',
      'Law Enforcement',
      'Other Legal Requirements',
    ]}
    metaPrefixes={['Type:', 'Administered by:', 'Purpose:']}
  />
);

export default Privacy;
