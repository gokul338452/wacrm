/**
 * Course brochure catalog: file names only, no Drive ids or links.
 *
 * Lookup only. Nothing here sends, and no flow or automation uses it yet. A
 * student may only ever receive the PDF file itself as a WhatsApp document,
 * never a Drive or download link. No match means a counsellor takes over.
 *
 * The non-online GLA certificate and PG diploma brochures are left out.
 */

export interface BrochureEntry {
  course: string;
  /** PDF path inside the university's brochure folder. */
  file: string;
  /** Old edition, unofficial copy or program guide: a person must check it first. */
  needsVerification?: true;
}

export const BROCHURE_CATALOG = {
  "Shoolini University": [
    { course: "BBA", file: "Shoolini-Online-BBA-Brochure-2025-older.pdf", needsVerification: true },
    { course: "BCA", file: "Shoolini-Online-BCA-Brochure-2026.pdf" },
    { course: "BCom Hons", file: "Shoolini-Online-BCom-Hons-Brochure-2026.pdf" },
    { course: "MA English Literature", file: "Shoolini-Online-MA-English-Literature-Brochure-2026.pdf" },
    { course: "MBA", file: "Shoolini-Online-MBA-Brochure-2026.pdf" },
    { course: "MCA", file: "Shoolini-Online-MCA-Brochure-2026.pdf" },
  ],
  "GLA University": [
    { course: "BBA", file: "GLA-Online-BBA-Brochure.pdf" },
    { course: "BCA", file: "GLA-Online-BCA-Brochure.pdf" },
    { course: "BCom Hons", file: "GLA-Online-BCom-Hons-Brochure.pdf" },
    { course: "MBA", file: "GLA-Online-MBA-Brochure.pdf" },
    { course: "MCA", file: "GLA-Online-MCA-Brochure.pdf" },
  ],
  "Manipal Jaipur": [
    { course: "BBA", file: "MUJ-BBA-2026-27.pdf" },
    { course: "BCA", file: "MUJ-BCA-2026-27.pdf" },
    { course: "BCom", file: "MUJ-BCom-2026-27.pdf" },
    { course: "Combined", file: "MUJ-Combined-2026-27.pdf" },
    { course: "MA Economics", file: "MUJ-MA-Economics-2026-27.pdf" },
    { course: "MA JMC", file: "MUJ-MA-JMC-2026-27.pdf" },
    { course: "MBA", file: "MUJ-MBA-2026-27.pdf" },
    { course: "MCA", file: "MUJ-MCA-2026-27.pdf" },
    { course: "MCom", file: "MUJ-MCom-2026-27.pdf" },
    { course: "MSc Mathematics", file: "MUJ-MSc-Mathematics-2026-27.pdf" },
  ],
  "Sikkim Manipal": [
    { course: "Combined Prospectus", file: "SMU-Combined-Prospectus-2026-27.pdf" },
    { course: "BA", file: "SMU-Online-BA-Brochure.pdf" },
    { course: "BBA", file: "SMU-Online-BBA-Brochure.pdf" },
    { course: "BCom", file: "SMU-Online-BCom-Brochure.pdf" },
    { course: "MA", file: "SMU-Online-MA-Brochure.pdf" },
    { course: "MA English", file: "SMU-Online-MA-English-Brochure.pdf" },
    { course: "MA Political Science", file: "SMU-Online-MA-Political-Science-Brochure.pdf" },
    { course: "MA Sociology", file: "SMU-Online-MA-Sociology-Brochure.pdf" },
    { course: "MBA", file: "SMU-Online-MBA-Brochure.pdf" },
    { course: "MCA", file: "SMU-Online-MCA-Brochure.pdf" },
    { course: "MCom", file: "SMU-Online-MCom-Brochure.pdf" },
  ],
  "LPU": [
    { course: "BA", file: "brochures/LPU-Online-BA-Brochure.pdf" },
    { course: "BBA", file: "brochures/LPU-Online-BBA-Brochure.pdf" },
    { course: "BCA", file: "brochures/LPU-Online-BCA-Brochure.pdf" },
    { course: "DBA", file: "brochures/LPU-Online-DBA-Brochure.pdf" },
    { course: "DCA", file: "brochures/LPU-Online-DCA-Brochure.pdf" },
    { course: "MA", file: "brochures/LPU-Online-MA-Brochure.pdf" },
    { course: "MA English", file: "brochures/LPU-Online-MA-English-Brochure.pdf" },
    { course: "MA History", file: "brochures/LPU-Online-MA-History-Brochure.pdf" },
    { course: "MA Political Science", file: "brochures/LPU-Online-MA-Political-Science-Brochure.pdf" },
    { course: "MA Sociology", file: "brochures/LPU-Online-MA-Sociology-Brochure.pdf" },
    { course: "MBA Banking and Financial", file: "brochures/LPU-Online-MBA-Banking-and-Financial-Brochure.pdf" },
    { course: "MBA", file: "brochures/LPU-Online-MBA-Brochure.pdf" },
    { course: "MBA Business Analytics", file: "brochures/LPU-Online-MBA-Business-Analytics-Brochure.pdf" },
    { course: "MBA Data Science", file: "brochures/LPU-Online-MBA-Data-Science-Brochure.pdf" },
    { course: "MBA Digital Marketing", file: "brochures/LPU-Online-MBA-Digital-Marketing-Brochure.pdf" },
    { course: "MBA Finance", file: "brochures/LPU-Online-MBA-Finance-Brochure.pdf" },
    { course: "MBA HR", file: "brochures/LPU-Online-MBA-HR-Brochure.pdf" },
    { course: "MBA Hospital and Healthcare", file: "brochures/LPU-Online-MBA-Hospital-and-Healthcare-Brochure.pdf" },
    { course: "MBA Information Tech", file: "brochures/LPU-Online-MBA-Information-Tech-Brochure.pdf" },
    { course: "MBA International Business", file: "brochures/LPU-Online-MBA-International-Business-Brochure.pdf" },
    { course: "MBA Logistics and Supply Chain", file: "brochures/LPU-Online-MBA-Logistics-and-Supply-Chain-Brochure.pdf" },
    { course: "MBA Marketing", file: "brochures/LPU-Online-MBA-Marketing-Brochure.pdf" },
    { course: "MBA Operations Management", file: "brochures/LPU-Online-MBA-Operations-Management-Brochure.pdf" },
    { course: "MCA AR VR", file: "brochures/LPU-Online-MCA-AR-VR-Brochure.pdf" },
    { course: "MCA", file: "brochures/LPU-Online-MCA-Brochure.pdf" },
    { course: "MCA Cyber Security", file: "brochures/LPU-Online-MCA-Cyber-Security-Brochure.pdf" },
    { course: "MCA Data Science", file: "brochures/LPU-Online-MCA-Data-Science-Brochure.pdf" },
    { course: "MCA Full Stack Development", file: "brochures/LPU-Online-MCA-Full-Stack-Development-Brochure.pdf" },
    { course: "MCA ML AI", file: "brochures/LPU-Online-MCA-ML-AI-Brochure.pdf" },
    { course: "MCom", file: "brochures/LPU-Online-MCom-Brochure.pdf" },
    { course: "MSc Data Science", file: "brochures/LPU-Online-MSc-Data-Science-Brochure.pdf" },
    { course: "MSc Economics", file: "brochures/LPU-Online-MSc-Economics-Brochure.pdf" },
    { course: "MSc Mathematics", file: "brochures/LPU-Online-MSc-Mathematics-Brochure.pdf" },
    { course: "BA Program Guide", file: "program-guides/LPU-Online-BA-Program-Guide.pdf", needsVerification: true },
    { course: "BBA Program Guide", file: "program-guides/LPU-Online-BBA-Program-Guide.pdf", needsVerification: true },
    { course: "BCA Program Guide", file: "program-guides/LPU-Online-BCA-Program-Guide.pdf", needsVerification: true },
    { course: "DBA Program Guide", file: "program-guides/LPU-Online-DBA-Program-Guide.pdf", needsVerification: true },
    { course: "DCA Program Guide", file: "program-guides/LPU-Online-DCA-Program-Guide.pdf", needsVerification: true },
    { course: "MBA Program Guide", file: "program-guides/LPU-Online-MBA-Program-Guide.pdf", needsVerification: true },
    { course: "MCA Program Guide", file: "program-guides/LPU-Online-MCA-Program-Guide.pdf", needsVerification: true },
    { course: "MCom Program Guide", file: "program-guides/LPU-Online-MCom-Program-Guide.pdf", needsVerification: true },
    { course: "MSc Data Science Program Guide", file: "program-guides/LPU-Online-MSc-Data-Science-Program-Guide.pdf", needsVerification: true },
  ],
  "Amrita": [
    { course: "BBA", file: "Amrita-Online-BBA-Brochure.pdf" },
    { course: "BCA", file: "Amrita-Online-BCA-Brochure-Older-AHEAD-Edition.pdf", needsVerification: true },
    { course: "BCom", file: "Amrita-Online-BCom-Brochure.pdf" },
    { course: "BCom International Finance ACCA", file: "Amrita-Online-BCom-International-Finance-ACCA-Brochure-2025.pdf" },
    { course: "Future Skills Overview", file: "Amrita-Online-Future-Skills-Overview-Brochure.pdf" },
    { course: "MBA", file: "Amrita-Online-MBA-Brochure-2025.pdf" },
    { course: "MCA AI", file: "Amrita-Online-MCA-AI-Brochure-2024.pdf" },
    { course: "MCA", file: "Amrita-Online-MCA-Brochure-Older-AHEAD-Edition.pdf", needsVerification: true },
    { course: "MCA Cybersecurity", file: "Amrita-Online-MCA-Cybersecurity-Brochure-2025.pdf" },
    { course: "MCom", file: "Amrita-Online-MCom-Brochure-Older-AHEAD-Edition.pdf", needsVerification: true },
    { course: "MCom International Finance CPA", file: "Amrita-Online-MCom-International-Finance-CPA-Brochure-2025.pdf" },
  ],
  "Amity University": [
    { course: "BA Economics", file: "Amity-BA-Economics-Brochure.pdf" },
    { course: "BA English", file: "Amity-BA-English-Brochure.pdf" },
    { course: "BA General", file: "Amity-BA-General-Brochure.pdf" },
    { course: "BA Hindi", file: "Amity-BA-Hindi-Brochure.pdf" },
    { course: "BA Political Science", file: "Amity-BA-Political-Science-Brochure.pdf" },
    { course: "BA Sociology", file: "Amity-BA-Sociology-Brochure.pdf" },
    { course: "BAJMC", file: "Amity-BAJMC-Brochure.pdf" },
    { course: "BBA Business Analytics KPMG", file: "Amity-BBA-Business-Analytics-KPMG-Brochure.pdf" },
    { course: "BBA Data Analytics", file: "Amity-BBA-Data-Analytics-Brochure.pdf" },
    { course: "BBA Data Science", file: "Amity-BBA-Data-Science-Brochure.pdf" },
    { course: "BBA Entrepreneurship", file: "Amity-BBA-Entrepreneurship-Brochure.pdf" },
    { course: "BBA General", file: "Amity-BBA-General-Brochure.pdf" },
    { course: "BBA Logistics Supply Chain CII", file: "Amity-BBA-Logistics-Supply-Chain-CII-Brochure.pdf" },
    { course: "BBA MBA Combo", file: "Amity-BBA-MBA-Combo-Brochure.pdf" },
    { course: "BBA PMI", file: "Amity-BBA-PMI-Brochure.pdf" },
    { course: "BBA Travel Tourism", file: "Amity-BBA-Travel-Tourism-Brochure.pdf" },
    { course: "BCA Applied Data Engineering KPMG", file: "Amity-BCA-Applied-Data-Engineering-KPMG-Brochure.pdf" },
    { course: "BCA Cloud Security TCSiON", file: "Amity-BCA-Cloud-Security-TCSiON-Brochure.pdf" },
    { course: "BCA Data Analytics TCSiON", file: "Amity-BCA-Data-Analytics-TCSiON-Brochure.pdf" },
    { course: "BCA Data Engineering HCLTech", file: "Amity-BCA-Data-Engineering-HCLTech-Brochure.pdf" },
    { course: "BCA Data Science", file: "Amity-BCA-Data-Science-Brochure.pdf" },
    { course: "BCA FinTech AI", file: "Amity-BCA-FinTech-AI-Brochure-copy-non-official-host.pdf", needsVerification: true },
    { course: "BCA General", file: "Amity-BCA-General-Brochure.pdf" },
    { course: "BCA MCA Combo", file: "Amity-BCA-MCA-Combo-Brochure.pdf" },
    { course: "BCA PMI", file: "Amity-BCA-PMI-Brochure.pdf" },
    { course: "BCA Software Engineering HCLTech", file: "Amity-BCA-Software-Engineering-HCLTech-Brochure.pdf" },
    { course: "BCom General", file: "Amity-BCom-General-Brochure.pdf" },
    { course: "BCom Honours", file: "Amity-BCom-Honours-Brochure.pdf" },
    { course: "BCom International Finance Accounting ACCA", file: "Amity-BCom-International-Finance-Accounting-ACCA-Brochure.pdf" },
    { course: "BCom MBA Combo", file: "Amity-BCom-MBA-Combo-Brochure.pdf" },
    { course: "Combo UG PG", file: "Amity-Combo-UG-PG-Brochure.pdf" },
    { course: "MA Journalism Mass Communication", file: "Amity-MA-Journalism-Mass-Communication-Brochure.pdf" },
    { course: "MA Public Policy Governance", file: "Amity-MA-Public-Policy-Governance-Brochure.pdf" },
    { course: "MBA Business Analytics", file: "Amity-MBA-Business-Analytics-Brochure.pdf" },
    { course: "MBA Career Restart Pathway", file: "Amity-MBA-Career-Restart-Pathway-Brochure.pdf" },
    { course: "MBA Construction Project Management", file: "Amity-MBA-Construction-Project-Management-Brochure.pdf" },
    { course: "MBA Data Science", file: "Amity-MBA-Data-Science-Brochure.pdf" },
    { course: "MBA Digital Marketing", file: "Amity-MBA-Digital-Marketing-Brochure.pdf" },
    { course: "MBA Dual Specialization", file: "Amity-MBA-Dual-Specialization-Brochure.pdf" },
    { course: "MBA Entrepreneurship Leadership Management", file: "Amity-MBA-Entrepreneurship-Leadership-Management-Brochure.pdf" },
    { course: "MBA Finance Accounting Management", file: "Amity-MBA-Finance-Accounting-Management-Brochure.pdf" },
    { course: "MBA General", file: "Amity-MBA-General-Brochure.pdf" },
    { course: "MBA General Management", file: "Amity-MBA-General-Management-Brochure.pdf" },
    { course: "MBA HR Analytics", file: "Amity-MBA-HR-Analytics-Brochure.pdf" },
    { course: "MBA Human Resource Management", file: "Amity-MBA-Human-Resource-Management-Brochure.pdf" },
    { course: "MBA Information Technology Management", file: "Amity-MBA-Information-Technology-Management-Brochure.pdf" },
    { course: "MBA International Business Management", file: "Amity-MBA-International-Business-Management-Brochure.pdf" },
    { course: "MBA International Finance ACCA", file: "Amity-MBA-International-Finance-ACCA-Brochure.pdf" },
    { course: "MBA Logistics Supply Chain CII", file: "Amity-MBA-Logistics-Supply-Chain-CII-Brochure.pdf" },
    { course: "MBA Marketing Sales Management", file: "Amity-MBA-Marketing-Sales-Management-Brochure.pdf" },
    { course: "MBA PMI", file: "Amity-MBA-PMI-Brochure.pdf" },
    { course: "MBA Production Operations Management", file: "Amity-MBA-Production-Operations-Management-Brochure.pdf" },
    { course: "MBA Retail Management", file: "Amity-MBA-Retail-Management-Brochure.pdf" },
    { course: "MCA Blockchain", file: "Amity-MCA-Blockchain-Brochure.pdf" },
    { course: "MCA Cyber Security HCLTech", file: "Amity-MCA-Cyber-Security-HCLTech-Brochure.pdf" },
    { course: "MCA FinTech AI", file: "Amity-MCA-FinTech-AI-Brochure-copy-non-official-host.pdf", needsVerification: true },
    { course: "MCA General", file: "Amity-MCA-General-Brochure-OLD.pdf", needsVerification: true },
    { course: "MCA ML AI", file: "Amity-MCA-ML-AI-Brochure.pdf" },
    { course: "MCA ML AI TCSiON", file: "Amity-MCA-ML-AI-TCSiON-Brochure.pdf" },
    { course: "MCA PMI", file: "Amity-MCA-PMI-Brochure.pdf" },
    { course: "MCA Software Engineering HCLTech", file: "Amity-MCA-Software-Engineering-HCLTech-Brochure.pdf" },
    { course: "MCom Financial Management", file: "Amity-MCom-Financial-Management-Brochure.pdf" },
    { course: "MCom Fintech", file: "Amity-MCom-Fintech-Brochure.pdf" },
    { course: "MSc Data Science", file: "Amity-MSc-Data-Science-Brochure.pdf" },
  ],
} as const satisfies Record<string, readonly BrochureEntry[]>;

/** "B.Com (Hons)" and "BCom Hons" are the same course. */
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * The brochure PDF for exactly this university and course, or null, which means
 * hand over to a person. Never guesses a near match, and never returns an entry
 * marked `needsVerification`.
 */
export function findBrochure(university: string, course: string): string | null {
  const entries: readonly BrochureEntry[] | undefined = Object.entries(BROCHURE_CATALOG).find(
    ([name]) => normalize(name) === normalize(university),
  )?.[1];
  const entry = entries?.find((e) => normalize(e.course) === normalize(course));
  return entry && !entry.needsVerification ? entry.file : null;
}
